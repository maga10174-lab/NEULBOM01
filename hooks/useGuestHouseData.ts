
import { useState, useEffect, useRef, useMemo } from 'react';
import type { House, Booking, Guest, GalleryMediaItem, GalleryCategory, GalleryImage, GalleryVideo, Car, RecommendationItem, RecommendationCategoryConfig, RecommendationCategory, StayRecord } from '../types';
import { db, storage, auth } from '../services/firebase'; // Import central auth instance
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  addDoc,
  deleteDoc,
  writeBatch,
  query,
  orderBy,
  serverTimestamp,
  getDocs,
  runTransaction,
  setDoc,
  increment,
  where
} from 'firebase/firestore';
import { ref, uploadBytes, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { registerHouseStreets, isHouseHidden, compareHouses, houseKey } from '../services/streets';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, signInAnonymously, User } from 'firebase/auth';
import { showToast } from '../services/toast';
import { notifyNewBooking } from '../services/bookingNotify';
import { rememberMyBooking } from '../services/myBookings';

// 자동 퇴실 확인 주기 (1분)
const AUTO_CHECKOUT_INTERVAL_MS = 60 * 1000;

// 항공권 업로드 제한 (Storage 규칙과 동일: 이미지 또는 PDF, 10MB 미만)
export const FLIGHT_TICKET_MAX_BYTES = 10 * 1024 * 1024;
export const validateFlightTicket = (file: File): string | null => {
    const isAllowedType = file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!isAllowedType) {
        return '항공권은 이미지 또는 PDF 파일만 올릴 수 있습니다.\n(Solo se permiten imágenes o PDF.)';
    }
    if (file.size >= FLIGHT_TICKET_MAX_BYTES) {
        return '항공권 파일은 10MB보다 작아야 합니다.\n(El archivo debe ser menor de 10MB.)';
    }
    return null;
};

// 갤러리 동영상 파일: 무료 저장 용량을 지키기 위해 100MB 이하만 허용
export const GALLERY_VIDEO_MAX_BYTES = 100 * 1024 * 1024;
export const validateGalleryVideo = (file: File): string | null => {
    if (!file.type.startsWith('video/')) {
        return '동영상 파일만 올릴 수 있습니다. (MP4 권장)\n(Solo se permiten archivos de video.)';
    }
    if (file.size > GALLERY_VIDEO_MAX_BYTES) {
        const mb = Math.round(file.size / 1024 / 1024);
        return `동영상은 100MB 이하만 올릴 수 있습니다. (현재 ${mb}MB)\n휴대폰에서 화질을 낮추거나 짧게 잘라서 올려주세요.\n(El video debe ser menor de 100MB.)`;
    }
    return null;
};

const getFileExtension = (file: File): string => {
    const fromName = file.name.includes('.') ? file.name.split('.').pop() : '';
    const cleaned = (fromName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleaned && cleaned.length <= 5) return cleaned;
    if (file.type === 'application/pdf') return 'pdf';
    const subtype = file.type.split('/')[1] || 'bin';
    return subtype.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
};

// 게스트 배열 병합: 화면에서 계산한 변경분(base → local)만 서버의 최신 배열(server)에 적용합니다.
// 다른 관리자가 그 사이에 추가/수정/삭제한 게스트는 그대로 유지됩니다.
const mergeGuestChanges = (base: Guest[], local: Guest[], server: Guest[]): Guest[] => {
    const baseById = new Map(base.map(g => [g.id, g]));
    const localIds = new Set(local.map(g => g.id));
    const serverIds = new Set(server.map(g => g.id));

    const removedIds = new Set(base.filter(g => !localIds.has(g.id)).map(g => g.id));
    const changedById = new Map(
        local
            .filter(g => {
                const before = baseById.get(g.id);
                return !before || JSON.stringify(before) !== JSON.stringify(g);
            })
            .map(g => [g.id, g])
    );

    const merged = server
        .filter(g => !removedIds.has(g.id))
        .map(g => changedById.get(g.id) ?? g);

    // 새로 추가된 게스트 (이전 화면에도 서버에도 없던 것)
    changedById.forEach((g, id) => {
        if (!baseById.has(id) && !serverIds.has(id)) merged.push(g);
    });
    // 이전 화면에는 있었지만 서버에서 이미 삭제된 게스트는 되살리지 않습니다.
    return merged;
};

export const useGuestHouseData = (onNewBooking?: (booking: Booking) => void) => {
  // allHouses: 숨긴 주택 포함 전체 (주택 관리 화면용) / houses: 화면에 보이는 주택만
  const [allHouses, setAllHouses] = useState<House[]>([]);
  const houses = useMemo(() => allHouses.filter(h => !isHouseHidden(h)), [allHouses]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [stayHistory, setStayHistory] = useState<StayRecord[]>([]); // New State
  const [galleryMedia, setGalleryMedia] = useState<GalleryMediaItem[]>([]);
  const [cars, setCars] = useState<Car[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [categoryConfigs, setCategoryConfigs] = useState<RecommendationCategoryConfig[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);
  const [visitorCount, setVisitorCount] = useState<number>(0);
  const bookingsInitialLoad = useRef(true);
  // 자동 퇴실 타이머가 최신 주택 목록을 보도록 (타이머를 매번 재시작하지 않기 위해 ref 사용)
  const housesRef = useRef<House[]>([]);
  useEffect(() => {
    housesRef.current = allHouses;
  }, [allHouses]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthenticated(!!currentUser && !currentUser.isAnonymous);
      setIsLoading(false);
      
      // Auto-sign in anonymously if not logged in
      if (!currentUser) {
          // Check if we are already in the process of signing in to avoid loops
          // (Firebase usually handles this but good to be safe)
          signInAnonymously(auth).catch(err => {
              if (err.code !== 'auth/operation-not-allowed') {
                  console.error("Auto-anonymous sign-in failed:", err);
              }
          });
      }
    });

    return () => unsubscribeAuth();
  }, []);
  
  useEffect(() => {
    if (!user) return; 

    const visitorDocRef = doc(db, 'stats', 'visitors');

    const hasVisited = sessionStorage.getItem('neulbom_visited');
    if (!hasVisited) {
        setDoc(visitorDocRef, { count: increment(1) }, { merge: true })
            .then(() => {
                sessionStorage.setItem('neulbom_visited', 'true');
            })
            .catch(err => {
                // Ignore permission errors for read-only access/initial setup
                if (err.code !== 'permission-denied') {
                    console.error("Error incrementing visitor count:", err);
                }
            });
    }

    const unsubscribeVisitor = onSnapshot(visitorDocRef, (docSnap) => {
        if (docSnap.exists()) {
            setVisitorCount(docSnap.data().count || 0);
        }
    }, (error) => {
         // Silently fail on permission denied for stats if not admin
         if (error.code !== 'permission-denied') {
             console.error("Error subscribing to visitor stats:", error);
         }
    });

    return () => unsubscribeVisitor();
  }, [user]);

  useEffect(() => {
    if (!user) return; 

    const galleryQuery = query(collection(db, 'gallery'), orderBy('order'));
    const unsubGallery = onSnapshot(galleryQuery, (snapshot) => {
      const galleryData = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as GalleryMediaItem));
      setGalleryMedia(galleryData);
    }, (error) => {
      console.error("Error fetching public gallery:", error);
    });
    
    const recQuery = query(collection(db, 'recommendations'));
    const unsubRec = onSnapshot(recQuery, async (snapshot) => {
        const recData = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as RecommendationItem));
        setRecommendations(recData);
    }, (error) => {
        console.error("Error fetching recommendations:", error);
    });
    
    const catConfigQuery = query(collection(db, 'recommendation_categories'));
    const unsubCatConfig = onSnapshot(catConfigQuery, (snapshot) => {
        const configs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as RecommendationCategoryConfig));
        setCategoryConfigs(configs);
    }, (error) => {
        console.error("Error fetching category configs:", error);
    });
    
    return () => {
        unsubGallery();
        unsubRec();
        unsubCatConfig();
    }
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) {
        setAllHouses([]);
        setBookings([]);
        setCars([]);
        setStayHistory([]);
        bookingsInitialLoad.current = true;
        return;
    }
    
    const housesQuery = query(collection(db, 'houses'));
    const bookingsQuery = query(collection(db, 'bookings'), orderBy('arrivalDate', 'desc'));
    const carsQuery = query(collection(db, 'cars'), orderBy('model'));
    const historyQuery = query(collection(db, 'stay_history'), orderBy('checkOutDate', 'desc'));

    // 주택 목록은 Firestore에 저장된 그대로 사용합니다.
    // (예전에는 로그인할 때마다 기본 주택을 다시 만들고 수용 인원을 최소값 이상으로 강제했으나,
    //  삭제한 주택이 되살아나고 수용 인원을 줄일 수 없는 문제가 있어 제거했습니다.)
    const unsubHouses = onSnapshot(housesQuery, (snapshot) => {
        const rawData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as Partial<House> }));

        const uniqueHousesMap = new Map<string, House>();

        for (const house of rawData) {
            if (house.street && typeof house.number !== 'undefined') {
                const key = `${house.street}-${house.number}`;
                if (!uniqueHousesMap.has(key)) {
                    const effectiveType = house.houseType || 'guesthouse';
                    const defaultCapacity = effectiveType === 'airbnb' ? 10 : 5;

                    uniqueHousesMap.set(key, {
                        guests: [],
                        rooms: 3,
                        houseType: effectiveType,
                        ...house,
                        // 값이 없을 때만 기본값을 보여 주고, 저장된 값은 그대로 존중합니다.
                        capacity: house.capacity || defaultCapacity,
                    } as House);
                }
            }
        }

        const houseList = Array.from(uniqueHousesMap.values()).sort(compareHouses);
        registerHouseStreets(houseList);
        setAllHouses(houseList);

    }, (error) => {
        console.error("Error fetching houses:", error);
    });

    const unsubBookings = onSnapshot(bookingsQuery, (snapshot) => {
      const bookingsData = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Booking));
      setBookings(bookingsData);

      if (bookingsInitialLoad.current) {
        bookingsInitialLoad.current = false;
        return; 
      }

      if (onNewBooking) {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const newBooking = { id: change.doc.id, ...change.doc.data() } as Booking;
            if (newBooking.status === 'pending') {
              onNewBooking(newBooking);
            }
          }
        });
      }
    }, (error) => {
      console.error("Error fetching bookings:", error);
    });
    
    const unsubCars = onSnapshot(carsQuery, (snapshot) => {
        const carsData = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Car));
        setCars(carsData);
    }, (error) => {
        console.error("Error fetching cars:", error);
    });

    const unsubHistory = onSnapshot(historyQuery, (snapshot) => {
        const historyData = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as StayRecord));
        setStayHistory(historyData);
    }, (error) => {
        console.error("Error fetching stay history:", error);
    });

    return () => {
      unsubHouses();
      unsubBookings();
      unsubCars();
      unsubHistory();
    };
  }, [isAuthenticated, onNewBooking]);

  useEffect(() => {
    if (!isAuthenticated) return;

    // 자동 퇴실: 관리자 기기마다 동시에 실행되므로, 서버의 최신 주택 문서를 트랜잭션으로 읽어
    // 실제로 아직 남아 있는 퇴실 대상만 처리합니다. (중복 이력 생성, 다른 관리자 변경 덮어쓰기 방지)
    let isRunning = false;

    const runAutoCheckout = async () => {
        if (isRunning) return;
        isRunning = true;
        try {
            const now = new Date();
            const isExpired = (guest: Guest) =>
                !!guest.scheduledCheckoutTime && now >= new Date(guest.scheduledCheckoutTime);

            // 로컬 상태는 "확인해 볼 주택"을 고르는 용도로만 사용합니다.
            const candidateHouseIds = housesRef.current
                .filter(house => (house.guests || []).some(isExpired))
                .map(house => house.id);

            for (const houseId of candidateHouseIds) {
                try {
                    const removedCount = await runTransaction(db, async (transaction) => {
                        const houseRef = doc(db, 'houses', houseId);
                        const houseSnap = await transaction.get(houseRef);
                        if (!houseSnap.exists()) return 0;

                        const houseData = houseSnap.data() as House;
                        const serverGuests = houseData.guests || [];
                        const guestsToRemove = serverGuests.filter(isExpired);
                        if (guestsToRemove.length === 0) return 0;

                        const todayStr = new Date().toISOString().split('T')[0];
                        guestsToRemove.forEach(guest => {
                            const historyRef = doc(collection(db, 'stay_history'));
                            const historyData: Omit<StayRecord, 'id'> = {
                                guestName: guest.guestName || 'Unknown',
                                numberOfGuests: guest.numberOfGuests || 1,
                                checkInDate: guest.checkInDate || '',
                                checkOutDate: guest.checkOutDate || todayStr,
                                houseStreet: houseData.street,
                                houseNumber: houseData.number,
                                checkoutTimestamp: serverTimestamp(),
                                ...(guest.partyId ? { partyId: guest.partyId } : {}),
                                ...(guest.guestCompany ? { guestCompany: guest.guestCompany } : {})
                            };
                            transaction.set(historyRef, historyData);
                        });

                        transaction.update(houseRef, {
                            guests: serverGuests.filter(g => !isExpired(g)),
                            hasUnreadChanges: true,
                            lastUpdated: serverTimestamp()
                        });
                        return guestsToRemove.length;
                    });
                    if (removedCount > 0) {
                        console.log(`Auto-checked out ${removedCount} guests from ${houseId}`);
                    }
                } catch (err) {
                    console.error("Error in auto-checkout:", err);
                }
            }
        } finally {
            isRunning = false;
        }
    };

    const interval = setInterval(runAutoCheckout, AUTO_CHECKOUT_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // ===== 주택 관리 (호수·거리 추가/수정/숨김) =====
  type HouseInfoInput = {
    street: string;
    streetKo?: string;
    number: string;
    rooms: number;
    capacity: number;
    houseType: 'guesthouse' | 'airbnb';
  };

  const normalizeHouseInfo = (info: HouseInfoInput): HouseInfoInput => ({
    ...info,
    street: info.street.trim(),
    streetKo: (info.streetKo || '').trim(),
    number: String(info.number).trim(),
  });

  const assertNoDuplicateHouse = (info: HouseInfoInput, exceptId?: string) => {
    const key = houseKey(info);
    const duplicate = housesRef.current.find(h => h.id !== exceptId && houseKey(h) === key);
    if (duplicate) {
      throw new Error(`이미 같은 거리·호수의 주택이 있습니다: ${info.street} ${info.number}` +
        (isHouseHidden(duplicate) ? ' (숨김 상태 — 목록에서 복원할 수 있습니다)' : ''));
    }
  };

  // 같은 거리의 다른 주택들도 같은 한글 이름을 쓰도록 맞춥니다.
  const syncStreetLabel = (batch: ReturnType<typeof writeBatch>, street: string, streetKo: string, exceptId?: string) => {
    if (!streetKo) return;
    housesRef.current
      .filter(h => h.street === street && h.id !== exceptId && (h.streetKo || '') !== streetKo)
      .forEach(h => batch.update(doc(db, 'houses', h.id), { streetKo }));
  };

  const addHouse = async (input: HouseInfoInput) => {
    const info = normalizeHouseInfo(input);
    if (!info.street || !info.number) throw new Error('거리와 호수를 입력해 주세요.');
    assertNoDuplicateHouse(info);

    const batch = writeBatch(db);
    const newRef = doc(collection(db, 'houses'));
    const data: { [key: string]: any } = {
      street: info.street,
      number: info.number,
      rooms: info.rooms,
      capacity: info.capacity,
      houseType: info.houseType,
      guests: [],
      isHidden: false,
      lastUpdated: serverTimestamp(),
    };
    if (info.streetKo) data.streetKo = info.streetKo;
    batch.set(newRef, data);
    syncStreetLabel(batch, info.street, info.streetKo || '', newRef.id);
    await batch.commit();
  };

  const updateHouseInfo = async (houseId: string, input: HouseInfoInput) => {
    const info = normalizeHouseInfo(input);
    if (!info.street || !info.number) throw new Error('거리와 호수를 입력해 주세요.');
    assertNoDuplicateHouse(info, houseId);

    const before = housesRef.current.find(h => h.id === houseId);
    const batch = writeBatch(db);
    const data: { [key: string]: any } = {
      street: info.street,
      number: info.number,
      rooms: info.rooms,
      capacity: info.capacity,
      houseType: info.houseType,
      lastUpdated: serverTimestamp(),
    };
    if (info.streetKo) data.streetKo = info.streetKo;
    batch.update(doc(db, 'houses', houseId), data);
    syncStreetLabel(batch, info.street, info.streetKo || '', houseId);

    // 거리·호수가 바뀌면 이 주택에 배정된 예약의 표시 정보도 함께 변경
    if (before && (before.street !== info.street || before.number !== info.number)) {
      const linked = await getDocs(query(collection(db, 'bookings'), where('houseId', '==', houseId)));
      linked.docs.forEach(d => {
        batch.update(d.ref, { houseInfo: { street: info.street, number: info.number } });
      });
    }
    await batch.commit();
  };

  const setHouseHidden = async (houseId: string, hidden: boolean) => {
    await updateDoc(doc(db, 'houses', houseId), { isHidden: hidden, lastUpdated: serverTimestamp() });
  };

  const markHouseAsRead = async (houseId: string) => {
      const houseDocRef = doc(db, 'houses', houseId);
      await updateDoc(houseDocRef, { hasUnreadChanges: false });
  };

  const updateHouse = async (houseId: string, updatedData: Partial<Omit<House, 'id'>>) => {
    const houseDocRef = doc(db, 'houses', houseId);

    // guests가 없는 일반 수정(메모, 공과금 등)은 기존처럼 바로 저장
    if (!('guests' in updatedData) || !updatedData.guests) {
        await updateDoc(houseDocRef, {
            ...updatedData,
            hasUnreadChanges: true,
            lastUpdated: serverTimestamp()
        });
        return;
    }

    // guests 배열을 바꾸는 경우: 화면 기준 변경분만 서버 최신 배열에 병합 (동시 수정 시 데이터 손실 방지)
    const { guests: localGuests, ...rest } = updatedData;
    const baseGuests = housesRef.current.find(h => h.id === houseId)?.guests || [];

    await runTransaction(db, async (transaction) => {
        const houseSnap = await transaction.get(houseDocRef);
        if (!houseSnap.exists()) throw new Error(`House ${houseId} not found`);
        const serverGuests = (houseSnap.data() as House).guests || [];

        transaction.update(houseDocRef, {
            ...rest,
            guests: mergeGuestChanges(baseGuests, localGuests, serverGuests),
            hasUnreadChanges: true,
            lastUpdated: serverTimestamp()
        });
    });
  };

  const addBooking = async (newBooking: Omit<Booking, 'id' | 'status' | 'flightTicketUrl'>, flightTicket?: File): Promise<string> => {
    if (!auth.currentUser) {
        try {
            await signInAnonymously(auth);
        } catch (error: any) {
            console.error("Anonymous auth failed:", error);
            if (error.code === 'auth/admin-restricted-operation') {
                const msg = "⚠️ 시스템 설정 오류: Firebase Console에서 'Anonymous(익명)' 로그인이 활성화되지 않았습니다.\n\n관리자 페이지 > Authentication > Sign-in method 에서 'Anonymous'를 활성화해주세요.";
                showToast(msg);
                throw new Error(msg);
            } else if (error.code === 'auth/operation-not-allowed') {
                 const msg = "⚠️ 시스템 설정 오류: 이메일/익명 로그인이 허용되지 않았습니다. Firebase 설정을 확인해주세요.";
                 showToast(msg);
                 throw new Error(msg);
            }
        }
    }

    if (flightTicket) {
        const validationError = validateFlightTicket(flightTicket);
        if (validationError) {
            showToast(validationError);
            throw new Error(validationError);
        }
    }

    try {
        let flightTicketUrl: string | undefined = undefined;
        if (flightTicket) {
            // 원래 파일명(개인정보·특수문자 포함 가능)은 저장 경로에 쓰지 않고 무작위 이름 사용
            const fileName = `${Date.now()}-${crypto.randomUUID()}.${getFileExtension(flightTicket)}`;
            const ticketRef = ref(storage, `flight-tickets/${fileName}`);
            const snapshot = await uploadBytes(ticketRef, flightTicket, {
                contentType: flightTicket.type || undefined,
            });
            flightTicketUrl = await getDownloadURL(snapshot.ref);
        }
        
        const bookingData: { [key: string]: any } = {
          ...newBooking,
          flightTicketUrl,
          status: 'pending',
          createdAt: serverTimestamp(),
        };

        const cleanedBookingData: { [key: string]: any } = {};
        Object.keys(bookingData).forEach(key => {
          if (bookingData[key] !== undefined) {
            cleanedBookingData[key] = bookingData[key];
          }
        });

        // 예약 문서 + 손님이 상태를 확인할 공개 문서(booking_status: 상태·날짜만)를 한 번에 저장
        const bookingRef = doc(collection(db, 'bookings'));
        const batch = writeBatch(db);
        batch.set(bookingRef, cleanedBookingData);
        batch.set(doc(db, 'booking_status', bookingRef.id), {
            status: 'pending',
            arrivalDate: newBooking.arrivalDate || '',
            departureDate: newBooking.departureDate || '',
            createdAt: serverTimestamp(),
        });
        await batch.commit();

        rememberMyBooking({ id: bookingRef.id, guestName: newBooking.guestName, arrivalDate: newBooking.arrivalDate, departureDate: newBooking.departureDate });
        // 관리자 텔레그램 알림 (실패해도 예약에는 영향 없음)
        notifyNewBooking({ ...newBooking, hasTicket: !!flightTicketUrl });
        return bookingRef.id;
    } catch (error: any) {
        console.error("Error adding booking:", error);
        if (error.code === 'permission-denied') {
            showToast("🚫 권한 오류: 데이터베이스 쓰기 권한이 없습니다.\n익명 인증이 실패했거나 데이터베이스 규칙(Rules)이 차단 중입니다.\n관리자에게 '익명 인증' 활성화 여부를 확인해주세요.");
        } else {
             showToast("예약 신청 저장 중 오류가 발생했습니다: " + error.message);
        }
        throw error;
    }
  };

  const confirmBooking = async (bookingId: string, houseId: string) => {
    const bookingDocRef = doc(db, 'bookings', bookingId);
    const houseDocRef = doc(db, 'houses', houseId);

    // 서버의 최신 예약·주택 문서를 읽어 게스트를 추가 (다른 관리자의 변경을 덮어쓰지 않음)
    await runTransaction(db, async (transaction) => {
    const bookingSnap = await transaction.get(bookingDocRef);
    if (!bookingSnap.exists()) {
      throw new Error(`Booking with ID ${bookingId} not found.`);
    }
    const bookingToConfirm = { id: bookingSnap.id, ...bookingSnap.data() } as Booking;
    if (bookingToConfirm.status === 'confirmed') {
      throw new Error('이미 다른 관리자가 확정한 예약입니다. (Reserva ya confirmada)');
    }

    const houseSnap = await transaction.get(houseDocRef);
    if (!houseSnap.exists()) {
      throw new Error(`House with ID ${houseId} not found.`);
    }
    const houseToUpdate = houseSnap.data() as House;

    const departureDate = bookingToConfirm.departureDate;
    let scheduledCheckoutTime: string | undefined;
    if (departureDate) {
         const dateObj = new Date(`${departureDate}T20:00:00`);
         if (!isNaN(dateObj.getTime())) {
             scheduledCheckoutTime = dateObj.toISOString();
         }
    }

    const newGuest: Guest = {
      id: `guest_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      bookingId: bookingToConfirm.id,
      guestName: bookingToConfirm.guestName,
      guestCompany: '', 
      rentalCar: '', 
      numberOfGuests: bookingToConfirm.numberOfGuests || 1,
      checkInDate: bookingToConfirm.arrivalDate,
      checkOutDate: bookingToConfirm.departureDate,
      isCheckedIn: false,
      flightNumber: bookingToConfirm.flightNumber, // Always copy flight info
    };
    
    // Only add if defined to avoid "Unsupported field value: undefined" error
    if (scheduledCheckoutTime) {
        newGuest.scheduledCheckoutTime = scheduledCheckoutTime;
    }
    
    const updatedGuests = [...(houseToUpdate.guests || []), newGuest];

    transaction.update(bookingDocRef, {
      status: 'confirmed',
      houseId: houseId,
      houseInfo: {
        street: houseToUpdate.street,
        number: houseToUpdate.number,
      }
    });
    transaction.set(doc(db, 'booking_status', bookingId), {
      status: 'confirmed',
      arrivalDate: bookingToConfirm.arrivalDate || '',
      departureDate: bookingToConfirm.departureDate || '',
      house: `${houseToUpdate.street} ${houseToUpdate.number}`,
      updatedAt: serverTimestamp(),
    }, { merge: true });
    transaction.update(houseDocRef, {
        guests: updatedGuests,
        hasUnreadChanges: true,
        lastUpdated: serverTimestamp()
    });
    });
  };
  
  const reassignBooking = async (bookingId: string, newHouseId: string) => {
      try {
          await runTransaction(db, async (transaction) => {
              const bookingRef = doc(db, 'bookings', bookingId);
              const bookingSnap = await transaction.get(bookingRef);
              if (!bookingSnap.exists()) throw new Error("Booking not found");
              const bookingData = bookingSnap.data() as Booking;
              const oldHouseId = bookingData.houseId;

              if (oldHouseId === newHouseId) return; 

              const newHouseRef = doc(db, 'houses', newHouseId);
              const newHouseSnap = await transaction.get(newHouseRef);
              if (!newHouseSnap.exists()) throw new Error("New house not found");
              const newHouseData = newHouseSnap.data() as House;

              let guestToMove: Guest | undefined;

              if (oldHouseId) {
                  const oldHouseRef = doc(db, 'houses', oldHouseId);
                  const oldHouseSnap = await transaction.get(oldHouseRef);

                  if (oldHouseSnap.exists()) {
                      const oldHouseData = oldHouseSnap.data() as House;
                      let guestIndex = oldHouseData.guests.findIndex(g => g.bookingId === bookingId);
                      
                      if (guestIndex === -1) {
                          guestIndex = oldHouseData.guests.findIndex(g => 
                              (g.guestName?.trim() === bookingData.guestName?.trim()) && 
                              (g.checkInDate === bookingData.arrivalDate)
                          );
                      }

                      if (guestIndex !== -1) {
                          guestToMove = oldHouseData.guests[guestIndex];
                          const updatedOldGuests = [...oldHouseData.guests];
                          updatedOldGuests.splice(guestIndex, 1);

                          transaction.update(oldHouseRef, {
                              guests: updatedOldGuests,
                              hasUnreadChanges: true,
                              lastUpdated: serverTimestamp()
                          });
                      }
                  }
              }

              if (!guestToMove) {
                  console.warn("Guest not found in old house during reassign. Creating new guest entry based on booking.");
                  
                  let scheduledCheckoutTime: string | undefined;
                  if (bookingData.departureDate) {
                       const dateObj = new Date(`${bookingData.departureDate}T20:00:00`);
                       if (!isNaN(dateObj.getTime())) {
                           scheduledCheckoutTime = dateObj.toISOString();
                       }
                  }

                  guestToMove = {
                      id: `guest_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                      bookingId: bookingId, // Use bookingId directly
                      guestName: bookingData.guestName || '',
                      guestCompany: '', 
                      rentalCar: '', 
                      numberOfGuests: bookingData.numberOfGuests || 1,
                      checkInDate: bookingData.arrivalDate || '',
                      checkOutDate: bookingData.departureDate || '',
                      isCheckedIn: false, 
                      flightNumber: bookingData.flightNumber, // Always copy
                  };
                  
                  if (scheduledCheckoutTime) {
                      guestToMove.scheduledCheckoutTime = scheduledCheckoutTime;
                  }
              }

              const updatedNewGuests = [...newHouseData.guests, guestToMove];

              transaction.update(bookingRef, {
                  houseId: newHouseId,
                  houseInfo: {
                      street: newHouseData.street,
                      number: newHouseData.number
                  }
              });
              transaction.set(doc(db, 'booking_status', bookingId), {
                  house: `${newHouseData.street} ${newHouseData.number}`,
                  updatedAt: serverTimestamp(),
              }, { merge: true });

              transaction.update(newHouseRef, {
                  guests: updatedNewGuests,
                  hasUnreadChanges: true,
                  lastUpdated: serverTimestamp()
              });
          });
      } catch (error) {
          console.error("Reassign failed:", error);
          showToast("주택 변경 중 오류가 발생했습니다. (Error al cambiar de casa)");
          throw error;
      }
  };

  const syncBookingToHouse = async (bookingId: string) => {
      try {
          await runTransaction(db, async (transaction) => {
              const bookingRef = doc(db, 'bookings', bookingId);
              const bookingSnap = await transaction.get(bookingRef);
              if (!bookingSnap.exists()) throw new Error("Booking not found");
              const bookingData = bookingSnap.data() as Booking;

              if (!bookingData.houseId) throw new Error("No house assigned to this booking");

              const houseRef = doc(db, 'houses', bookingData.houseId);
              const houseSnap = await transaction.get(houseRef);
              if (!houseSnap.exists()) throw new Error("Assigned house not found");
              const houseData = houseSnap.data() as House;

              const existingGuestIndex = houseData.guests.findIndex(g => 
                  g.bookingId === bookingId || 
                  (g.guestName?.trim() === bookingData.guestName?.trim() && g.checkInDate === bookingData.arrivalDate)
              );

              let scheduledCheckoutTime: string | undefined;
              if (bookingData.departureDate) {
                   const dateObj = new Date(`${bookingData.departureDate}T20:00:00`);
                   if (!isNaN(dateObj.getTime())) {
                       scheduledCheckoutTime = dateObj.toISOString();
                   }
              }

              let updatedGuests = [...(houseData.guests || [])];

              if (existingGuestIndex !== -1) {
                  // Update existing guest
                  const existingGuest = updatedGuests[existingGuestIndex];
                  updatedGuests[existingGuestIndex] = {
                      ...existingGuest,
                      bookingId: bookingId, // Ensure linked
                      guestName: bookingData.guestName || '',
                      // 일부 먼저 출국으로 나눈 일행이면 나눈 인원을 유지
                      numberOfGuests: existingGuest.partyId ? existingGuest.numberOfGuests : (bookingData.numberOfGuests || 1),
                      checkInDate: bookingData.arrivalDate || '',
                      checkOutDate: bookingData.departureDate || '',
                      flightNumber: bookingData.flightNumber, // Sync flight info
                      // Preserve existing status and car
                      rentalCar: existingGuest.rentalCar,
                      isCheckedIn: existingGuest.isCheckedIn,
                      id: existingGuest.id,
                      scheduledCheckoutTime: scheduledCheckoutTime || existingGuest.scheduledCheckoutTime
                  };
              } else {
                  // Create new guest
                  const newGuest: Guest = {
                      id: `guest_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                      bookingId: bookingId, // Use bookingId directly
                      guestName: bookingData.guestName || '',
                      guestCompany: '',
                      rentalCar: '',
                      numberOfGuests: bookingData.numberOfGuests || 1,
                      checkInDate: bookingData.arrivalDate || '',
                      checkOutDate: bookingData.departureDate || '',
                      isCheckedIn: false, 
                      flightNumber: bookingData.flightNumber, // Always copy
                  };

                  if (scheduledCheckoutTime) {
                      newGuest.scheduledCheckoutTime = scheduledCheckoutTime;
                  }
                  updatedGuests.push(newGuest);
              }

              transaction.update(houseRef, {
                  guests: updatedGuests,
                  hasUnreadChanges: true,
                  lastUpdated: serverTimestamp()
              });
          });
          showToast("주택 정보가 동기화되었습니다.");
      } catch (error) {
          console.error("Sync failed:", error);
          showToast("동기화 중 오류가 발생했습니다.");
      }
  };

  const moveGuest = async (guestId: string, currentHouseId: string, targetHouseId: string) => {
        try {
            await runTransaction(db, async (transaction) => {
                const currentHouseRef = doc(db, 'houses', currentHouseId);
                const targetHouseRef = doc(db, 'houses', targetHouseId);

                const currentHouseSnap = await transaction.get(currentHouseRef);
                const targetHouseSnap = await transaction.get(targetHouseRef);

                if (!currentHouseSnap.exists()) throw new Error("Current house not found");
                if (!targetHouseSnap.exists()) throw new Error("Target house not found");

                const currentHouseData = currentHouseSnap.data() as House;
                const targetHouseData = targetHouseSnap.data() as House;

                const guestIndex = currentHouseData.guests.findIndex(g => g.id === guestId);
                if (guestIndex === -1) throw new Error("Guest not found in current house");

                const guestToMove = currentHouseData.guests[guestIndex];
                const updatedCurrentGuests = [...currentHouseData.guests];
                updatedCurrentGuests.splice(guestIndex, 1);

                const updatedTargetGuests = [...targetHouseData.guests, guestToMove];

                transaction.update(currentHouseRef, {
                    guests: updatedCurrentGuests,
                    hasUnreadChanges: true,
                    lastUpdated: serverTimestamp()
                });

                transaction.update(targetHouseRef, {
                    guests: updatedTargetGuests,
                    hasUnreadChanges: true,
                    lastUpdated: serverTimestamp()
                });
                
                // If the guest is linked to a booking, update the booking record as well
                if (guestToMove.bookingId) {
                    const bookingRef = doc(db, 'bookings', guestToMove.bookingId);
                    // We check if it exists just in case
                    const bookingSnap = await transaction.get(bookingRef);
                    if (bookingSnap.exists()) {
                        transaction.update(bookingRef, {
                            houseId: targetHouseId,
                            houseInfo: {
                                street: targetHouseData.street,
                                number: targetHouseData.number
                            }
                        });
                    }
                }
            });
            showToast("게스트 이동이 완료되었습니다.");
        } catch (error: any) {
            console.error("Error moving guest:", error);
            showToast(`게스트 이동 중 오류가 발생했습니다: ${error.message}`);
            throw error;
        }
    };

  const checkInGuest = async (houseId: string, guestId: string) => {
    try {
        await runTransaction(db, async (transaction) => {
            // 서버의 최신 주택 문서를 읽고 해당 게스트만 입실 처리
            const houseDocRef = doc(db, 'houses', houseId);
            const houseSnap = await transaction.get(houseDocRef);
            if (!houseSnap.exists()) return;

            const serverGuests = (houseSnap.data() as House).guests || [];
            const targetGuest = serverGuests.find(g => g.id === guestId);
            if (!targetGuest) return; // 다른 관리자가 이미 퇴실/이동 처리함

            const updatedGuests = serverGuests.map(guest =>
                guest.id === guestId ? { ...guest, isCheckedIn: true } : guest
            );

            transaction.update(houseDocRef, {
                guests: updatedGuests,
                hasUnreadChanges: true,
                lastUpdated: serverTimestamp()
            });

            // 배정된 차량이 있으면 차량 상태도 함께 변경
            if (targetGuest.rentalCar) {
                const carToUpdate = cars.find(c => c.model === targetGuest.rentalCar);
                if (carToUpdate) {
                    const carDocRef = doc(db, 'cars', carToUpdate.id);
                    const today = new Date().toISOString().split('T')[0];
                    transaction.update(carDocRef, {
                        status: 'rented',
                        currentGuest: targetGuest.guestName,
                        rentalDate: today
                    });
                } else {
                    console.warn(`Car model '${targetGuest.rentalCar}' not found in database.`);
                }
            }
        });
    } catch (error) {
        console.error("Error checking in guest:", error);
        showToast("입실 처리 중 오류가 발생했습니다.");
    }
  };

  const checkOutGuest = async (houseId: string, guestId: string) => {
      const todayStr = new Date().toISOString().split('T')[0];

      try {
          await runTransaction(db, async (transaction) => {
              // 서버의 최신 주택 문서를 기준으로 퇴실 처리
              const houseRef = doc(db, 'houses', houseId);
              const houseSnap = await transaction.get(houseRef);
              if (!houseSnap.exists()) return;

              const house = houseSnap.data() as House;
              const serverGuests = house.guests || [];
              const guestToRemove = serverGuests.find(g => g.id === guestId);
              if (!guestToRemove) return; // 이미 퇴실 처리됨 → 이력 중복 생성 방지

              const historyRef = doc(collection(db, 'stay_history'));
              const historyData: Omit<StayRecord, 'id'> = {
                  guestName: guestToRemove.guestName || 'Unknown',
                  numberOfGuests: guestToRemove.numberOfGuests || 1,
                  checkInDate: guestToRemove.checkInDate || '',
                  checkOutDate: guestToRemove.checkOutDate || todayStr,
                  houseStreet: house.street,
                  houseNumber: house.number,
                  checkoutTimestamp: serverTimestamp(),
                  ...(guestToRemove.partyId ? { partyId: guestToRemove.partyId } : {}),
                  ...(guestToRemove.guestCompany ? { guestCompany: guestToRemove.guestCompany } : {})
              };
              transaction.set(historyRef, historyData);

              transaction.update(houseRef, {
                  guests: serverGuests.filter(g => g.id !== guestId),
                  memo: { text: '', color: house.memo?.color || 'gray', fontSize: house.memo?.fontSize || 'medium' }, // Clear memo content on checkout
                  hasUnreadChanges: true,
                  lastUpdated: serverTimestamp()
              });
          });
      } catch (error) {
          console.error("Error checking out guest:", error);
          showToast("퇴실 처리 중 오류가 발생했습니다.");
      }
  };

  const deleteBooking = async (bookingId: string) => {
    try {
      let flightTicketUrlToDelete: string | undefined;
  
      await runTransaction(db, async (transaction) => {
        const bookingDocRef = doc(db, 'bookings', bookingId);
        const bookingDoc = await transaction.get(bookingDocRef);
  
        if (!bookingDoc.exists()) return;
  
        const bookingData = bookingDoc.data() as Booking;
        flightTicketUrlToDelete = bookingData.flightTicketUrl;
  
        if (bookingData.status === 'confirmed' && bookingData.houseId) {
          const houseDocRef = doc(db, 'houses', bookingData.houseId);
          const houseDoc = await transaction.get(houseDocRef);
  
          if (houseDoc.exists()) {
            const houseData = houseDoc.data() as House;
            
            const updatedGuests = (houseData.guests || []).filter(guest => {
                if (guest.bookingId) {
                    return guest.bookingId !== bookingId;
                }
                const isLegacyMatch = guest.guestName === bookingData.guestName &&
                                      guest.checkInDate === bookingData.arrivalDate &&
                                      guest.checkOutDate === bookingData.departureDate;
                return !isLegacyMatch;
            });
  
            if (updatedGuests.length < (houseData.guests || []).length) {
                transaction.update(houseDocRef, { 
                    guests: updatedGuests, 
                    hasUnreadChanges: true,
                    lastUpdated: serverTimestamp()
                });
            }
          }
        }
        
        transaction.delete(bookingDocRef);
        transaction.delete(doc(db, 'booking_status', bookingId));
      });
  
      if (flightTicketUrlToDelete) {
          try {
              const ticketRef = ref(storage, flightTicketUrlToDelete);
              await deleteObject(ticketRef);
          } catch (storageError: any) {
              if (storageError.code !== 'storage/object-not-found') {
                  console.warn(`Error deleting flight ticket:`, storageError);
              }
          }
      }
    } catch (error) {
      console.error(`Failed to delete booking ${bookingId}:`, error);
      showToast("예약 삭제 중 오류가 발생했습니다.");
    }
  };
  
  // ... (rest of the file for addCar, updateCar, deleteCar, etc. remains unchanged)
  const addCar = async (newCar: Omit<Car, 'id' | 'imageUrl' | 'imagePath'>, imageFile?: File) => {
    let imageUrl: string | null = null;
    let imagePath: string | null = null;
    if (imageFile) {
        try {
            const filePath = `cars/${Date.now()}-${imageFile.name}`;
            const storageRef = ref(storage, filePath);
            const snapshot = await uploadBytes(storageRef, imageFile);
            imageUrl = await getDownloadURL(snapshot.ref);
            imagePath = snapshot.ref.fullPath;
        } catch (error: any) {
            if (error.code === 'storage/unauthorized') {
                showToast("이미지 업로드 권한이 없습니다. Firebase Storage Rules를 확인해주세요.");
            } else {
                throw error;
            }
        }
    }
    await addDoc(collection(db, 'cars'), { ...newCar, imageUrl, imagePath });
  };

  const updateCar = async (carId: string, updatedData: Partial<Omit<Car, 'id'>>, imageFile?: File) => {
    const carDocRef = doc(db, 'cars', carId);
    
    if (imageFile) {
        const carToUpdate = cars.find(c => c.id === carId);
        if (carToUpdate?.imagePath) {
            const oldImageRef = ref(storage, carToUpdate.imagePath);
            await deleteObject(oldImageRef).catch(e => console.warn("Failed to delete old car image.", e));
        }
        
        try {
            const filePath = `cars/${Date.now()}-${imageFile.name}`;
            const newImageRef = ref(storage, filePath);
            const snapshot = await uploadBytes(newImageRef, imageFile);
            updatedData.imageUrl = await getDownloadURL(snapshot.ref);
            updatedData.imagePath = snapshot.ref.fullPath;
        } catch (error: any) {
             if (error.code === 'storage/unauthorized') {
                showToast("이미지 업로드 권한이 없습니다. Firebase Storage Rules를 확인해주세요.");
                return; 
            } else {
                throw error;
            }
        }
    }
    
    const cleanData: any = { ...updatedData };
    Object.keys(cleanData).forEach(key => cleanData[key] === undefined && delete cleanData[key]);

    await updateDoc(carDocRef, cleanData);
  };

  const deleteCar = async (carId: string) => {
    const carToDelete = cars.find(c => c.id === carId);
    if (carToDelete?.imagePath) {
        const imageRef = ref(storage, carToDelete.imagePath);
        await deleteObject(imageRef).catch(error => {
            if (error.code !== 'storage/object-not-found') {
                console.warn("Error deleting car image:", error);
            }
        });
    }
    await deleteDoc(doc(db, 'cars', carId));
  };
  
  const addRecommendation = async (item: Omit<RecommendationItem, 'id' | 'imageUrl' | 'imagePath'>, imageFile?: File, imageUrlStr?: string) => {
      let imageUrl: string | null = imageUrlStr || null;
      let imagePath: string | null = null;

      if (imageFile) {
          try {
            const filePath = `recommendations/${Date.now()}-${imageFile.name}`;
            const storageRef = ref(storage, filePath);
            const snapshot = await uploadBytes(storageRef, imageFile);
            imageUrl = await getDownloadURL(snapshot.ref);
            imagePath = snapshot.ref.fullPath;
          } catch (error: any) {
             if (error.code === 'storage/unauthorized') {
                showToast("이미지 업로드 권한이 없습니다. Firebase Storage Rules를 확인해주세요.");
             }
             throw error;
          }
      }

      await addDoc(collection(db, 'recommendations'), { 
          ...item, 
          imageUrl, 
          imagePath,
          imagePosition: item.imagePosition || null 
      });
  };

  const updateRecommendation = async (id: string, data: Partial<Omit<RecommendationItem, 'id'>>, imageFile?: File) => {
      const recDocRef = doc(db, 'recommendations', id);
      const oldRec = recommendations.find(r => r.id === id);
      
      const updates: any = { ...data };

      if (imageFile) {
          if (oldRec?.imagePath) {
              const oldRef = ref(storage, oldRec.imagePath);
              await deleteObject(oldRef).catch(e => console.warn("Failed to delete old recommendation image", e));
          }
          
          try {
            const filePath = `recommendations/${Date.now()}-${imageFile.name}`;
            const newRef = ref(storage, filePath);
            const snapshot = await uploadBytes(newRef, imageFile);
            updates.imageUrl = await getDownloadURL(snapshot.ref);
            updates.imagePath = snapshot.ref.fullPath;
          } catch (error: any) {
             if (error.code === 'storage/unauthorized') {
                showToast("이미지 업로드 권한이 없습니다. Firebase Storage Rules를 확인해주세요.");
                return;
             }
             throw error;
          }
      } else if (data.imageUrl && data.imageUrl !== oldRec?.imageUrl) {
          if (oldRec?.imagePath) {
              const oldRef = ref(storage, oldRec.imagePath);
              await deleteObject(oldRef).catch(e => console.warn("Failed to delete old recommendation image", e));
          }
          updates.imagePath = null;
      }
      
      Object.keys(updates).forEach(key => updates[key] === undefined && delete updates[key]);
      if (updates.imagePosition === undefined && data.hasOwnProperty('imagePosition')) {
          updates.imagePosition = null;
      }

      await updateDoc(recDocRef, updates);
  };
  
  const updateCategoryConfig = async (id: RecommendationCategory, data: Partial<RecommendationCategoryConfig>, imageFile?: File) => {
      const docRef = doc(db, 'recommendation_categories', id);
      const updates: any = { ...data };
      
      const oldConfig = categoryConfigs.find(c => c.id === id);

      if (imageFile) {
          if (oldConfig?.imagePath) {
               const oldRef = ref(storage, oldConfig.imagePath);
               await deleteObject(oldRef).catch(e => console.warn("Failed to delete old category image", e));
          }

          try {
            const filePath = `recommendation_categories/${id}-${Date.now()}-${imageFile.name}`;
            const newRef = ref(storage, filePath);
            const snapshot = await uploadBytes(newRef, imageFile);
            updates.imageUrl = await getDownloadURL(snapshot.ref);
            updates.imagePath = snapshot.ref.fullPath;
          } catch (error: any) {
             if (error.code === 'storage/unauthorized') {
                showToast("이미지 업로드 권한이 없습니다. Firebase Storage Rules를 확인해주세요.");
                return;
             }
             throw error;
          }
      } else if (updates.imageUrl && updates.imageUrl !== oldConfig?.imageUrl) {
          if (oldConfig?.imagePath) {
               const oldRef = ref(storage, oldConfig.imagePath);
               await deleteObject(oldRef).catch(e => console.warn("Failed to delete old category image", e));
          }
          updates.imagePath = null;
      }
      
      await setDoc(docRef, updates, { merge: true });
  };

  const deleteRecommendation = async (id: string) => {
      const recToDelete = recommendations.find(r => r.id === id);
      if (recToDelete?.imagePath) {
          const imageRef = ref(storage, recToDelete.imagePath);
          await deleteObject(imageRef).catch(e => {
              if (e.code !== 'storage/object-not-found') console.warn("Error deleting recommendation image:", e);
          });
      }
      await deleteDoc(doc(db, 'recommendations', id));
  };
  
  const removeDuplicates = async () => {
      setIsLoading(true);
      try {
          const snapshot = await getDocs(collection(db, 'recommendations'));
          const seenNames = new Set();
          const batch = writeBatch(db);
          let deleteCount = 0;

          snapshot.docs.forEach((doc) => {
              const data = doc.data();
              const name = data.name ? data.name.trim() : '';

              if (!name) return;

              if (seenNames.has(name)) {
                  batch.delete(doc.ref);
                  deleteCount++;
              } else {
                  seenNames.add(name);
              }
          });

          if (deleteCount > 0) {
              await batch.commit();
              showToast(`${deleteCount}개의 중복 항목이 삭제되었습니다.`);
          } else {
              showToast("중복된 항목이 없습니다.");
          }
      } catch (error) {
          console.error("Error removing duplicates:", error);
          showToast("중복 제거 중 오류가 발생했습니다.");
      } finally {
          setIsLoading(false);
      }
  };

  const addGalleryMediaItems = async (files: File[], category: GalleryCategory) => {
      const batch = writeBatch(db);
      const currentMaxOrder = galleryMedia.length > 0 ? Math.max(...galleryMedia.map(item => item.order)) : -1;

      for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const filePath = `gallery/${Date.now()}-${file.name}`;
          const storageRef = ref(storage, filePath);
          const snapshot = await uploadBytes(storageRef, file);
          const downloadURL = await getDownloadURL(snapshot.ref);

          const newMediaDocRef = doc(collection(db, 'gallery'));
          const newMediaItem: Omit<GalleryImage, 'id'> = {
              type: 'image',
              url: downloadURL,
              filePath: filePath,
              alt: file.name,
              category,
              order: currentMaxOrder + 1 + i,
              isVisible: true,
          };
          batch.set(newMediaDocRef, newMediaItem);
      }
      await batch.commit();
  };
  
  const addGalleryVideoItem = async (videoData: Omit<GalleryVideo, 'id' | 'order' | 'type'>) => {
     const currentMaxOrder = galleryMedia.length > 0 ? Math.max(...galleryMedia.map(item => item.order)) : -1;
     const newVideoItem: Omit<GalleryVideo, 'id'> = {
         ...videoData,
         type: 'video',
         order: currentMaxOrder + 1,
         isVisible: true,
     };
     await addDoc(collection(db, 'gallery'), newVideoItem);
  };

  /** 동영상 파일을 저장소에 직접 올리고 갤러리에 등록합니다. onProgress: 0~100 */
  const addGalleryVideoFile = async (
      file: File,
      info: { title: string; category: GalleryCategory },
      onProgress?: (percent: number) => void
  ) => {
      const error = validateGalleryVideo(file);
      if (error) throw new Error(error);

      const ext = getFileExtension(file) || 'mp4';
      const filePath = `gallery/videos/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const storageRef = ref(storage, filePath);
      const task = uploadBytesResumable(storageRef, file, { contentType: file.type || 'video/mp4' });

      await new Promise<void>((resolve, reject) => {
          task.on(
              'state_changed',
              snap => onProgress?.(snap.totalBytes ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0),
              reject,
              () => resolve()
          );
      });
      const downloadURL = await getDownloadURL(task.snapshot.ref);

      const currentMaxOrder = galleryMedia.length > 0 ? Math.max(...galleryMedia.map(item => item.order)) : -1;
      const newVideoItem: Omit<GalleryVideo, 'id'> = {
          type: 'video',
          videoUrl: downloadURL,
          filePath,
          title: info.title,
          category: info.category,
          order: currentMaxOrder + 1,
          isVisible: true,
      };
      try {
          await addDoc(collection(db, 'gallery'), newVideoItem);
      } catch (e) {
          // 등록 실패 시 올린 파일은 지워서 저장소에 남지 않게 합니다.
          await deleteObject(storageRef).catch(() => {});
          throw e;
      }
  };
  
  const updateGalleryMediaItem = async (itemId: string, data: Partial<GalleryMediaItem>) => {
      await updateDoc(doc(db, 'gallery', itemId), data);
  };

  const deleteGalleryMediaItems = async (itemIds: string[]) => {
      const batch = writeBatch(db);
      const deletePromises: Promise<void>[] = [];

      for (const id of itemIds) {
          const itemToDelete = galleryMedia.find(item => item.id === id);
          if (itemToDelete) {
              if (itemToDelete.type === 'image') {
                  const imageItem = itemToDelete as GalleryImage;
                  if (imageItem.filePath) {
                    const imageRef = ref(storage, imageItem.filePath);
                    deletePromises.push(deleteObject(imageRef).catch(e => console.warn(`Could not delete file by path: ${imageItem.filePath}`, e)));
                  } else if (imageItem.url) {
                    try {
                      const imageRef = ref(storage, imageItem.url);
                      deletePromises.push(deleteObject(imageRef).catch(e => console.warn("Could not delete file by URL.", e)));
                    } catch (e) {
                      console.error("Invalid URL for deletion:", imageItem.url);
                    }
                  }
              } else if (itemToDelete.type === 'video' && itemToDelete.filePath) {
                  // 직접 올린 동영상 파일도 저장소에서 삭제
                  const videoPath = itemToDelete.filePath;
                  deletePromises.push(deleteObject(ref(storage, videoPath)).catch(e => console.warn(`Could not delete video file: ${videoPath}`, e)));
              }
              batch.delete(doc(db, 'gallery', id));
          }
      }
      
      await Promise.all(deletePromises);
      await batch.commit();
  };
  
  const reorderGalleryMedia = async (orderedMedia: GalleryMediaItem[]) => {
      const batch = writeBatch(db);
      orderedMedia.forEach((item, index) => {
          const docRef = doc(db, 'gallery', item.id);
          batch.update(docRef, { order: index });
      });
      await batch.commit();
  };

  const login = async (email: string, password: string):Promise<void> => {
    await signInWithEmailAndPassword(auth, email, password);
  };
  
  const logout = async ():Promise<void> => {
    await signOut(auth);
  };

  return {
    houses,
    allHouses,
    addHouse,
    updateHouseInfo,
    setHouseHidden,
    bookings,
    stayHistory,
    galleryMedia,
    cars,
    recommendations,
    categoryConfigs,
    addCar,
    updateCar,
    deleteCar,
    updateHouse,
    addBooking,
    confirmBooking,
    reassignBooking,
    syncBookingToHouse,
    moveGuest, // Exported new function
    checkInGuest,
    checkOutGuest,
    deleteBooking,
    addGalleryMediaItems,
    addGalleryVideoItem,
    addGalleryVideoFile,
    updateGalleryMediaItem,
    deleteGalleryMediaItems,
    reorderGalleryMedia,
    addRecommendation,
    updateRecommendation,
    deleteRecommendation,
    removeDuplicates,
    updateCategoryConfig,
    markHouseAsRead, 
    isAuthenticated,
    isLoading,
    user,
    login,
    logout,
    visitorCount,
  };
};
