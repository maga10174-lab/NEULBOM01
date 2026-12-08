
import React, { useState, useCallback, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { useGuestHouseData } from './hooks/useGuestHouseData';
import { BottomNav } from './components/BottomNav';
import { Introduction } from './components/Dashboard';
import { Booking } from './components/BookingList';
import { LoginIcon, LogoutIcon, BellIcon, UserIcon, CalendarIcon, PaperAirplaneIcon } from './components/icons';
import { Modal } from './components/Modal';
import { NotificationContainer } from './components/Notification';
import { ToastHost } from './components/ToastHost';
import { LangSwitch } from './components/LangSwitch';
import { useLang } from './services/lang';
import type { AdminView, PublicView, Notification as NotificationType, Booking as BookingType, House, Guest } from './types';
import { streetLabelWithEn } from './services/streets';
import { showToast } from './services/toast';
import { isCheckedInNow } from './services/checkin';
import { useReservations } from './services/reservations';
import { isViewerEmail, startViewerMode, stopViewerMode } from './services/viewerMode';

// 관리자 화면은 로그인한 관리자만 쓰므로 필요할 때 따로 불러옴 (손님 첫 화면이 빨리 뜨도록)
const named = <T extends Record<string, any>, K extends keyof T>(loader: () => Promise<T>, key: K) =>
  lazy(() => loader().then(m => ({ default: m[key] as React.ComponentType<any> })));
const Management = named(() => import('./components/RoomList'), 'Management');
const ManageHouseModal = named(() => import('./components/RoomList'), 'ManageHouseModal');
const Admin = named(() => import('./components/TaskList'), 'Admin');
const IntegratedManagement = named(() => import('./components/TaskList'), 'IntegratedManagement');
const GalleryManagement = named(() => import('./components/GalleryManagement'), 'GalleryManagement');
const ConfirmedBookingList = named(() => import('./components/ConfirmedBookingList'), 'ConfirmedBookingList');
const PendingBookingList = named(() => import('./components/PendingBookingList'), 'PendingBookingList');
const CarManagement = named(() => import('./components/CarManagement'), 'CarManagement');
const UtilityList = named(() => import('./components/UtilityList'), 'UtilityList');
const RecommendationManagement = named(() => import('./components/RecommendationManagement'), 'RecommendationManagement');
const HomeContentManagement = named(() => import('./components/HomeContentManagement'), 'HomeContentManagement');
const InvoiceGenerator = lazy(() => import('./components/InvoiceGenerator'));
const ReservationCertGenerator = named(() => import('./components/ReservationCertGenerator'), 'ReservationCertGenerator');
const RecycleBin = named(() => import('./components/RecycleBin'), 'RecycleBin');
const HouseSettings = named(() => import('./components/HouseSettings'), 'HouseSettings');
const GuestHistory = named(() => import('./components/GuestHistory'), 'GuestHistory');
const StatsReport = named(() => import('./components/StatsReport'), 'StatsReport');
const ReservationRequests = named(() => import('./components/ReservationRequests'), 'ReservationRequests');

const AdminLoading = () => (
  <div className="flex items-center justify-center py-24 text-gray-400 text-sm gap-2">
    <span className="w-4 h-4 rounded-full border-2 border-gray-300 border-t-primary-500 animate-spin" /> 불러오는 중...
  </div>
);



const AssignModal: React.FC<{
    booking: BookingType;
    houses: House[];
    onClose: () => void;
    onAssign: (houseId: string) => void;
}> = ({ booking, houses, onClose, onAssign }) => {
    const assignableHouses = useMemo(() => {
        return houses.filter(h => {
            const totalGuestsInHouse = h.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
            return totalGuestsInHouse <= 2;
        }).sort((a,b) => {
            const guestsA = a.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
            const guestsB = b.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
            return guestsA - guestsB;
        });
    }, [houses]);

    return (
      <Modal
        isOpen={true}
        onClose={onClose}
        title={`주택 배정 (Asignar Casa): ${booking.guestName}`}
        size="md"
      >
        <div className="space-y-3">
            <h4 className="font-semibold text-gray-700">배정 가능한 주택 (Disponibles)</h4>
            <div className="max-h-80 overflow-y-auto space-y-2 pr-2 -mr-2">
                {assignableHouses.length > 0 ? (
                    assignableHouses.map(house => {
                        const totalGuestsInHouse = house.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
                        return (
                            <button
                                key={house.id}
                                onClick={() => onAssign(house.id)}
                                className="w-full text-left p-3 bg-gray-50 hover:bg-primary-100 rounded-lg transition-colors flex justify-between items-center"
                            >
                                <div>
                                    <span className="font-bold text-gray-800">{streetLabelWithEn(house.street)} {house.number}</span>
                                </div>
                                <span className={`text-sm font-medium px-2 py-0.5 rounded-full ${totalGuestsInHouse === 0 ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                    {totalGuestsInHouse > 0 ? `${totalGuestsInHouse}명 입실 중` : '공실 (Vacío)'}
                                </span>
                            </button>
                        )
                    })
                ) : (
                    <p className="text-gray-500 text-center py-4">배정 가능한 주택이 없습니다. (No hay casas disponibles)</p>
                )}
            </div>
        </div>
      </Modal>
    );
};

const App: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationType[]>([]);
  const [newBookingForPopup, setNewBookingForPopup] = useState<BookingType | null>(null);

  // Remote Modal State (Triggered from New Window)
  const [remoteManageHouse, setRemoteManageHouse] = useState<{ house: House, date?: string } | null>(null);

  // Invoice Pre-fill state
  const [invoiceTargetGuest, setInvoiceTargetGuest] = useState<Guest | null>(null);

  const addNotification = useCallback((title: string, message: string, type: 'info' | 'success') => {
    const id = Date.now().toString();
    setNotifications(prev => [...prev, { id, title, message, type }]);
  }, []);

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  const onNewBookingCallbackRef = useRef<((booking: BookingType) => Promise<void>) | null>(null);

  const { bi: langBi } = useLang();
  const data = useGuestHouseData(
    useCallback((booking: BookingType) => {
      onNewBookingCallbackRef.current?.(booking);
    }, [])
  );
  // 보기 전용 관리자(스페인어, 수정 불가) 계정이면 화면 전체를 그 모드로
  const isViewer = data.isAuthenticated && isViewerEmail(data.user?.email);
  useEffect(() => { if (isViewer) startViewerMode(); else stopViewerMode(); }, [isViewer]);
  // 식사 · 단체 예약 신청 (관리자 로그인 때만 불러옴)
  const reservations = useReservations(data.isAuthenticated);
  const reservationPendingCount = reservations.filter(r => r.status === 'pending').length;

  // Global listener for messages from pop-up windows
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
        if (event.data?.type === 'OPEN_HOUSE_MANAGE') {
            const { houseId, date } = event.data;
            const house = data.houses.find(h => h.id === houseId);
            if (house) {
                setRemoteManageHouse({ house, date });
            }
        }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [data.houses]);

  useEffect(() => {
    onNewBookingCallbackRef.current = async (booking: BookingType) => {
      addNotification(
          '신규 예약 요청 (Nueva Reserva)',
          `${booking.guestName}님으로부터 새로운 예약 요청이 도착했습니다.`,
          'info'
      );

      if (data.isAuthenticated) {
          setNewBookingForPopup(booking);
      }
    };
  }, [addNotification, data.isAuthenticated]);

  const [publicView, setPublicView] = useState<PublicView>('intro');
  const [adminView, setAdminView] = useState<AdminView>('dashboard');

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const [activeModal, setActiveModal] = useState<string | null>(null);

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [bookingToAssign, setBookingToAssign] = useState<BookingType | null>(null);

  // Dynamic Title Update based on View State
  useEffect(() => {
      let title = "늘봄 게스트하우스 | 멕시코 몬테레이 한인 민박 · 한식 조식 · 공항 픽업";
      if (data.isAuthenticated) {
          title = `관리자 모드 - ${adminView === 'home' ? '홈' : '대시보드'} | 늘봄`;
      } else {
          if (publicView === 'booking') {
              title = "예약하기 | 늘봄 게스트하우스";
          } else if (activeModal === 'recommendations') {
              title = "주변 추천 | 늘봄 게스트하우스";
          } else if (activeModal) {
              title = "안내 | 늘봄 게스트하우스";
          }
      }
      document.title = title;
  }, [publicView, adminView, activeModal, data.isAuthenticated]);

  const handleOpenAssignModal = (booking: BookingType) => {
    setBookingToAssign(booking);
    setIsAssignModalOpen(true);
  };

  const handleCloseAssignModal = () => {
    setIsAssignModalOpen(false);
    setBookingToAssign(null);
  };

  const handleAssignHouse = async (houseId: string) => {
      if (bookingToAssign) {
          try {
              await data.confirmBooking(bookingToAssign.id, houseId);
          } catch (error) {
              console.error("Failed to confirm booking and assign house:", error);
              showToast("주택 배정 중 오류가 발생했습니다.");
          } finally {
              handleCloseAssignModal();
          }
      }
  };

  const handleGenerateInvoice = (guest: Guest) => {
      setInvoiceTargetGuest(guest);
      setAdminView('invoice');
  };

  const handleShare = async () => {
      const shareUrl = 'https://neulbom-monterrey.com/';

      const shareData = {
          title: '늘봄 게스트하우스',
          url: shareUrl,
      };

      try {
          if (navigator.share) {
              await navigator.share(shareData);
          } else {
              throw new Error("Web Share API not supported");
          }
      } catch (error) {
          console.warn("Share failed or not supported, falling back to clipboard:", error);

          const copyViaFallback = (text: string) => {
              const textArea = document.createElement("textarea");
              textArea.value = text;
              textArea.style.position = "fixed";
              textArea.style.left = "-9999px";
              textArea.style.top = "0";
              document.body.appendChild(textArea);
              textArea.focus();
              textArea.select();
              try {
                  const successful = document.execCommand('copy');
                  document.body.removeChild(textArea);
                  return successful;
              } catch (err) {
                  document.body.removeChild(textArea);
                  return false;
              }
          };

          try {
            await navigator.clipboard.writeText(shareUrl);
            showToast('주소가 복사되었습니다. (URL Copiada)');
          } catch (clipError) {
             console.warn("Clipboard API failed, trying fallback:", clipError);
             if (copyViaFallback(shareUrl)) {
                 showToast('주소가 복사되었습니다. (URL Copiada)');
             } else {
                 prompt("주소를 복사해주세요 (Copiar URL):", shareUrl);
             }
          }
      }
  };

  const handleLogoClick = () => {
    const isMainScreen =
        !activeModal &&
        !isLoginModalOpen &&
        !newBookingForPopup &&
        !isAssignModalOpen &&
        ((data.isAuthenticated && adminView === 'home') || (!data.isAuthenticated && publicView === 'intro'));

    if (isMainScreen) {
        window.location.reload();
    } else {
        setActiveModal(null);
        setIsLoginModalOpen(false);
        setNewBookingForPopup(null);
        setIsAssignModalOpen(false);
        setBookingToAssign(null);

        if (data.isAuthenticated) {
            setAdminView('home');
        } else {
            setPublicView('intro');
        }
    }
  };

  const backHandlerRef = useRef<(() => boolean) | null>(null);

  const stateRef = useRef({
      publicView,
      adminView,
      isLoginModalOpen,
      isAssignModalOpen,
      activeModal,
      isAuthenticated: data.isAuthenticated,
      newBookingForPopup,
      remoteManageHouse
  });

  useEffect(() => {
      stateRef.current = {
          publicView,
          adminView,
          isLoginModalOpen,
          isAssignModalOpen,
          activeModal,
          isAuthenticated: data.isAuthenticated,
          newBookingForPopup,
          remoteManageHouse
      };
  }, [publicView, adminView, isLoginModalOpen, isAssignModalOpen, activeModal, data.isAuthenticated, newBookingForPopup, remoteManageHouse]);

  const registerBackHandler = useCallback((handler: () => boolean) => {
      backHandlerRef.current = handler;
  }, []);

  const unregisterBackHandler = useCallback(() => {
      backHandlerRef.current = null;
  }, []);

  useEffect(() => {
      window.history.pushState(null, '', window.location.href);

      const handlePopState = () => {
          const { publicView, adminView, isLoginModalOpen, isAssignModalOpen, activeModal, isAuthenticated, newBookingForPopup, remoteManageHouse } = stateRef.current;
          let handled = false;

          if (backHandlerRef.current) {
              handled = backHandlerRef.current();
          }

          if (!handled) {
            if (remoteManageHouse) {
                setRemoteManageHouse(null);
                handled = true;
            } else if (newBookingForPopup) {
                setNewBookingForPopup(null);
                handled = true;
            } else if (isAssignModalOpen) {
                handleCloseAssignModal();
                handled = true;
            } else if (isLoginModalOpen) {
                setIsLoginModalOpen(false);
                handled = true;
            } else if (activeModal) {
                setActiveModal(null);
                handled = true;
            } else {
                if (!isAuthenticated) {
                    if (publicView !== 'intro') {
                        setPublicView('intro');
                        handled = true;
                    }
                } else {
                    const integratedSubViews: AdminView[] = [
                        'vacantList', 'occupiedList', 'reservedList',
                        'allHousesStatus', 'confirmedList', 'pendingList',
                        'carManagement', 'airbnbList', 'utilities', 'recommendationManagement', 'invoice', 'reservationCert', 'recycleBin', 'houseSettings', 'guestHistory', 'homeContent'
                    ];

                    if (integratedSubViews.includes(adminView)) {
                        setAdminView('integratedManagement');
                        handled = true;
                    }
                    else if (adminView === 'integratedManagement') {
                        setAdminView('dashboard');
                        handled = true;
                    }
                    else if (['dashboard', 'management', 'gallery'].includes(adminView)) {
                        setAdminView('home');
                        handled = true;
                    }
                    else if (adminView !== 'home') {
                        setAdminView('home');
                        handled = true;
                    }
                }
            }
          }

          if (handled) {
              window.history.pushState(null, '', window.location.href);
          } else {
              const shouldExit = window.confirm("앱을 종료하시겠습니까? (¿Salir de la aplicación?)");
              if (!shouldExit) {
                  window.history.pushState(null, '', window.location.href);
              }
          }
      };

      window.addEventListener('popstate', handlePopState);

      return () => {
          window.removeEventListener('popstate', handlePopState);
      };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await data.login(email, password);
      setIsLoginModalOpen(false);
      setAdminView('dashboard');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError('이메일 또는 비밀번호가 올바르지 않습니다.');
    }
  };

  const handleLogout = () => {
    data.logout();
    setPublicView('intro');
  };

  const renderPublicView = () => {
    switch (publicView) {
      case 'intro': return <Introduction
        galleryMedia={data.galleryMedia}
        recommendations={data.recommendations}
        categoryConfigs={data.categoryConfigs}
        activeModal={activeModal}
        setActiveModal={setActiveModal}
        visitorCount={data.visitorCount}
        registerBackHandler={registerBackHandler}
        unregisterBackHandler={unregisterBackHandler}
        onBook={() => setPublicView('booking')}
      />;
      case 'booking': return <Booking addBooking={data.addBooking} onBack={() => setPublicView('intro')} />;
      default: return <Introduction
        onBook={() => setPublicView('booking')}
        galleryMedia={data.galleryMedia}
        recommendations={data.recommendations}
        categoryConfigs={data.categoryConfigs}
        activeModal={activeModal}
        setActiveModal={setActiveModal}
        visitorCount={data.visitorCount}
        registerBackHandler={registerBackHandler}
        unregisterBackHandler={unregisterBackHandler}
      />;
    }
  };

  const renderAdminView = () => {
    const isOccupied = (house: House) => {
        return house.guests.some(g => isCheckedInNow(g));
    };

    const hasFutureReservation = (house: House) => {
        // Updated Logic: Count as "Reserved" if there is ANY guest not checked in.
        return house.guests.some(g => !isCheckedInNow(g));
    };

    const pendingCount = data.bookings.filter(b => b.status === 'pending').length;
    const confirmedCount = data.bookings.filter(b => b.status === 'confirmed').length;
    const occupiedCount = data.houses.filter(h => isOccupied(h) && h.houseType !== 'airbnb').length;
    const vacantCount = data.houses.filter(h => !isOccupied(h) && h.houseType !== 'airbnb').length;
    const airbnbCount = data.houses.filter(h => h.houseType === 'airbnb').length;

    // Updated Logic for count
    const reservedHouseCount = data.houses.filter(h =>
        h.guests.some(g => !isCheckedInNow(g))
    ).length;

    switch (adminView) {
      case 'home': return <Introduction
        galleryMedia={data.galleryMedia}
        recommendations={data.recommendations}
        categoryConfigs={data.categoryConfigs}
        activeModal={activeModal}
        setActiveModal={setActiveModal}
        visitorCount={data.visitorCount}
        registerBackHandler={registerBackHandler}
        unregisterBackHandler={unregisterBackHandler}
      />;
      case 'dashboard': return <Admin
        user={data.user}
        bookings={data.bookings}
        houses={data.houses}
        cars={data.cars}
        stayHistory={data.stayHistory}
        deleteBooking={data.deleteBooking}
        setAdminView={setAdminView}
        updateHouse={data.updateHouse}
        onAssign={handleOpenAssignModal}
        registerBackHandler={registerBackHandler}
        unregisterBackHandler={unregisterBackHandler}
        checkInGuest={data.checkInGuest}
        updateCar={data.updateCar}
        onGenerateInvoice={handleGenerateInvoice}
        moveGuest={data.moveGuest}
      />;
      case 'integratedManagement': return <IntegratedManagement
          setAdminView={setAdminView}
          onBack={() => setAdminView('dashboard')}
          pendingCount={pendingCount}
          houseCount={data.houses.length}
          occupiedCount={occupiedCount}
          vacantCount={vacantCount}
          confirmedCount={confirmedCount}
          airbnbCount={airbnbCount}
          carCount={data.cars.length}
          reservedHouseCount={reservedHouseCount}
          reservationPendingCount={reservationPendingCount}
      />;
      case 'reservationRequests':
        return <ReservationRequests reservations={reservations} onBack={() => setAdminView('integratedManagement')} />;
      case 'management': return <Management
        houses={data.houses}
        cars={data.cars}
        updateHouse={data.updateHouse}
        updateCar={data.updateCar}
        checkInGuest={data.checkInGuest}
        moveGuest={data.moveGuest}
        markHouseAsRead={data.markHouseAsRead}
        title="전체 주택 관리 (Gestión Total)"
        registerBackHandler={registerBackHandler}
        unregisterBackHandler={unregisterBackHandler}
      />;
      case 'gallery': return <GalleryManagement
          galleryMedia={data.galleryMedia}
          addGalleryMediaItems={data.addGalleryMediaItems}
          addGalleryVideoItem={data.addGalleryVideoItem}
          addGalleryVideoFile={data.addGalleryVideoFile}
          updateGalleryMediaItem={data.updateGalleryMediaItem}
          deleteGalleryMediaItems={data.deleteGalleryMediaItems}
          reorderGalleryMedia={data.reorderGalleryMedia}
          registerBackHandler={registerBackHandler}
          unregisterBackHandler={unregisterBackHandler}
      />;
      case 'vacantList': {
        const vacantHouses = data.houses.filter(h => !isOccupied(h) && h.houseType !== 'airbnb');
        return <Management
            houses={vacantHouses}
            cars={data.cars}
            updateHouse={data.updateHouse}
            updateCar={data.updateCar}
            checkInGuest={data.checkInGuest}
            moveGuest={data.moveGuest}
            markHouseAsRead={data.markHouseAsRead}
            title="공실 목록 (게스트하우스)"
            onBack={() => setAdminView('integratedManagement')}
            compact
            registerBackHandler={registerBackHandler}
            unregisterBackHandler={unregisterBackHandler}
        />;
      }
      case 'occupiedList': {
        const occupiedHouses = data.houses.filter(h => isOccupied(h) && h.houseType !== 'airbnb');
        return <Management
            houses={occupiedHouses}
            cars={data.cars}
            updateHouse={data.updateHouse}
            updateCar={data.updateCar}
            checkInGuest={data.checkInGuest}
            moveGuest={data.moveGuest}
            markHouseAsRead={data.markHouseAsRead}
            title="점유 중인 주택 (게스트하우스)"
            onBack={() => setAdminView('integratedManagement')}
            compact
            registerBackHandler={registerBackHandler}
            unregisterBackHandler={unregisterBackHandler}
        />;
      }
      case 'reservedList': {
        const reservedHouses = data.houses.filter(h => hasFutureReservation(h));
        return <Management
            houses={reservedHouses}
            cars={data.cars}
            updateHouse={data.updateHouse}
            updateCar={data.updateCar}
            checkInGuest={data.checkInGuest}
            moveGuest={data.moveGuest}
            markHouseAsRead={data.markHouseAsRead}
            title="예약 대기 주택 (Reservado)"
            onBack={() => setAdminView('integratedManagement')}
            compact
            registerBackHandler={registerBackHandler}
            unregisterBackHandler={unregisterBackHandler}
        />;
      }
      case 'allHousesStatus':
        return <Management
            houses={data.houses}
            cars={data.cars}
            updateHouse={data.updateHouse}
            updateCar={data.updateCar}
            checkInGuest={data.checkInGuest}
            moveGuest={data.moveGuest}
            markHouseAsRead={data.markHouseAsRead}
            title="전체 주택 현황 (Estado Total)"
            onBack={() => setAdminView('integratedManagement')}
            compact
            registerBackHandler={registerBackHandler}
            unregisterBackHandler={unregisterBackHandler}
        />;
      case 'pendingList':
        return <PendingBookingList
          bookings={data.bookings.filter(b => b.status === 'pending')}
          onAssign={handleOpenAssignModal}
          onDelete={data.deleteBooking}
          onBack={() => setAdminView('integratedManagement')}
        />;
      case 'confirmedList':
        return <ConfirmedBookingList
            bookings={data.bookings}
            houses={data.houses}
            reassignBooking={data.reassignBooking}
            deleteBooking={data.deleteBooking}
            syncBookingToHouse={data.syncBookingToHouse}
            onBack={() => setAdminView('integratedManagement')}
        />;
      case 'airbnbList': {
        const airbnbHouses = data.houses.filter(h => h.houseType === 'airbnb');
        return <Management
            houses={airbnbHouses}
            cars={data.cars}
            updateHouse={data.updateHouse}
            updateCar={data.updateCar}
            checkInGuest={data.checkInGuest}
            moveGuest={data.moveGuest}
            markHouseAsRead={data.markHouseAsRead}
            title="에어비앤비 관리 (Airbnb)"
            onBack={() => setAdminView('integratedManagement')}
            compact
            registerBackHandler={registerBackHandler}
            unregisterBackHandler={unregisterBackHandler}
        />;
      }
      case 'carManagement':
        return <CarManagement
          cars={data.cars}
          houses={data.houses}
          addCar={data.addCar}
          updateCar={data.updateCar}
          deleteCar={data.deleteCar}
          updateHouse={data.updateHouse}
          onBack={() => setAdminView('integratedManagement')}
          registerBackHandler={registerBackHandler}
          unregisterBackHandler={unregisterBackHandler}
        />;
      case 'utilities':
        return <UtilityList houses={data.houses} updateHouse={data.updateHouse} onBack={() => setAdminView('integratedManagement')} />;
      case 'homeContent':
        return <HomeContentManagement onBack={() => setAdminView('integratedManagement')} />;
      case 'recommendationManagement':
        return <RecommendationManagement
            recommendations={data.recommendations}
            addRecommendation={data.addRecommendation}
            updateRecommendation={data.updateRecommendation}
            deleteRecommendation={data.deleteRecommendation}
            removeDuplicates={data.removeDuplicates}
            updateCategoryConfig={data.updateCategoryConfig}
            categoryConfigs={data.categoryConfigs}
            onBack={() => setAdminView('integratedManagement')}
            registerBackHandler={registerBackHandler}
            unregisterBackHandler={unregisterBackHandler}
        />;
      case 'invoice':
        return <InvoiceGenerator onBack={() => setAdminView('integratedManagement')} houses={data.houses} cars={data.cars} initialGuest={invoiceTargetGuest} />;
      case 'reservationCert':
        return <ReservationCertGenerator onBack={() => setAdminView('integratedManagement')} houses={data.houses} bookings={data.bookings} />;
      case 'guestHistory':
        return <GuestHistory
          stayHistory={data.stayHistory}
          houses={data.allHouses}
          onBack={() => setAdminView('integratedManagement')}
        />;
      case 'stats':
        return <StatsReport
          houses={data.houses}
          stayHistory={data.stayHistory}
          bookings={data.bookings}
          onBack={() => setAdminView('dashboard')}
        />;
      case 'recycleBin':
        return <RecycleBin onBack={() => setAdminView('integratedManagement')} />;
      case 'houseSettings':
        return <HouseSettings
          allHouses={data.allHouses}
          addHouse={data.addHouse}
          updateHouseInfo={data.updateHouseInfo}
          setHouseHidden={data.setHouseHidden}
          onBack={() => setAdminView('integratedManagement')}
        />;
      default: return <Admin
        user={data.user}
        bookings={data.bookings}
        houses={data.houses}
        cars={data.cars}
        deleteBooking={data.deleteBooking}
        setAdminView={setAdminView}
        updateHouse={data.updateHouse}
        onAssign={handleOpenAssignModal}
        registerBackHandler={registerBackHandler}
        unregisterBackHandler={unregisterBackHandler}
        checkInGuest={data.checkInGuest}
        updateCar={data.updateCar}
        onGenerateInvoice={handleGenerateInvoice}
        moveGuest={data.moveGuest}
      />;
    }
  };

  const rootClass = `flex flex-col min-h-[100dvh] w-full bg-gray-50`;

  const mainContentClass = `flex-1 ${
    data.isAuthenticated
      ? (adminView === 'home' || adminView === 'management' || adminView === 'allHousesStatus' || adminView === 'vacantList' || adminView === 'occupiedList' || adminView === 'confirmedList' || adminView === 'carManagement' || adminView === 'airbnbList' || adminView === 'reservedList' || adminView === 'utilities' || adminView === 'recommendationManagement' || adminView === 'pendingList' || adminView === 'integratedManagement' || adminView === 'invoice' || adminView === 'reservationCert' || adminView === 'recycleBin' || adminView === 'houseSettings' || adminView === 'guestHistory' || adminView === 'homeContent')
        ? 'pb-32'
        : 'px-2 pt-2 sm:px-3 sm:pt-3 lg:px-4 lg:pt-4 pb-32'
      : publicView === 'intro'
      ? 'h-full'
      : 'px-2 pt-2 sm:px-3 sm:pt-3 lg:px-4 lg:pt-4 pb-8'
  }`;

  return (
    <div className={rootClass}>
      <NotificationContainer notifications={notifications} onClose={removeNotification} />
      <ToastHost />

      <header className="sticky top-0 bg-white/90 backdrop-blur-md shadow-sm z-30 px-3 sm:px-4 py-1 sm:py-1.5 flex justify-between items-center shrink-0 transition-all duration-200 print:hidden">
        <h1
            className="text-[26px] sm:text-3xl leading-none font-pen font-bold text-primary-700 cursor-pointer hover:text-primary-800 transition-colors"
            onClick={handleLogoClick}
            title="홈으로 이동 (Ir a Inicio)"
        >
            늘봄
        </h1>
        <div className="flex items-center gap-2">
            {!data.isAuthenticated && <LangSwitch />}
            <button
                onClick={handleShare}
                className="p-1.5 text-gray-600 hover:text-primary-700 rounded-full hover:bg-gray-100"
                title="공유하기 (Compartir)"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186 9.566-5.314m-9.566 7.5 9.566 5.314m0 0a2.25 2.25 0 1 0 3.935 2.186 2.25 2.25 0 0 0-3.935-2.186Zm0-12.814a2.25 2.25 0 1 0 3.933-2.185 2.25 2.25 0 0 0-3.933 2.185Z" />
                </svg>
            </button>
            {isViewer && <span className="rounded-full bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-1 whitespace-nowrap">👁 Solo lectura</span>}
            {data.isAuthenticated ? (
            <button onClick={handleLogout} className="flex items-center gap-2 text-gray-600 hover:text-red-600 font-semibold px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition-colors">
                <LogoutIcon className="w-5 h-5" />
                <span className="hidden sm:inline">로그아웃 (Salir)</span>
            </button>
            ) : (
            <button onClick={() => setIsLoginModalOpen(true)} className="flex items-center gap-2 text-gray-600 hover:text-primary-700 font-semibold px-2.5 py-1.5 rounded-lg hover:bg-primary-50 transition-colors">
                <LoginIcon className="w-5 h-5" />
                <span className="hidden sm:inline">{langBi('관리자 로그인 (Admin)')}</span>
            </button>
            )}
        </div>
      </header>

      <main className={mainContentClass}>
        {data.isAuthenticated ? <Suspense fallback={<AdminLoading />}>{renderAdminView()}</Suspense> : renderPublicView()}
      </main>

      <div className="print:hidden">
          <BottomNav
            isAuthenticated={data.isAuthenticated}
            publicView={publicView}
            setPublicView={setPublicView}
            adminView={adminView}
            setAdminView={setAdminView}
            setActiveModal={setActiveModal}
          />
      </div>

      <Modal isOpen={isLoginModalOpen} onClose={() => setIsLoginModalOpen(false)} title="관리자 로그인 (Acceso Admin)">
        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label htmlFor="email-input" className="block mb-2 text-base font-medium text-gray-900">이메일 (Email)</label>
            <input
              type="email"
              id="email-input"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-gray-900 text-base rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-3"
              required
            />
          </div>
          <div>
            <label htmlFor="password-input" className="block mb-2 text-base font-medium text-gray-900">비밀번호 (Contraseña)</label>
            <input
              type="password"
              id="password-input"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-gray-900 text-base rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full p-3"
              required
            />
          </div>
          {error && (
            <div className="p-3 text-sm text-red-800 bg-red-100 rounded-lg" role="alert">
              <span className="font-medium">오류!</span> {error}
            </div>
          )}
          <button type="submit" className="w-full text-white bg-primary-600 hover:bg-primary-700 focus:ring-4 focus:outline-none focus:ring-primary-300 font-medium rounded-lg text-base px-5 py-3 text-center">
            로그인 (Entrar)
          </button>
        </form>
      </Modal>

        <Modal
            isOpen={!!newBookingForPopup}
            onClose={() => setNewBookingForPopup(null)}
            title="신규 예약 알림 (Nueva Reserva)"
            size="md"
        >
            {newBookingForPopup && (
                <div className="text-center">
                    <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-blue-100 animate-pulse">
                        <BellIcon className="h-10 w-10 text-blue-600" />
                    </div>
                    <h3 className="mt-4 text-xl font-bold text-gray-900">{newBookingForPopup.guestName}님의 예약</h3>
                    <p className="mt-1 text-base text-gray-500">새로운 예약 신청이 접수되었습니다.</p>
                    <div className="mt-4 text-left bg-gray-50 p-4 rounded-lg space-y-2 text-base text-gray-700">
                        <p className="flex items-center gap-2"><UserIcon className="w-5 h-5 text-gray-400" /> <strong>인원:</strong> {newBookingForPopup.numberOfGuests}명</p>
                        <p className="flex items-center gap-2"><CalendarIcon className="w-5 h-5 text-gray-400" /> <strong>기간:</strong> {newBookingForPopup.arrivalDate} ~ {newBookingForPopup.departureDate}</p>
                        <p className="flex items-center gap-2"><PaperAirplaneIcon className="w-5 h-5 text-gray-400" /> <strong>항공편:</strong> {newBookingForPopup.flightNumber}</p>
                    </div>
                    <div className="mt-6 grid grid-cols-2 gap-3">
                        <button type="button" onClick={() => setNewBookingForPopup(null)} className="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-3 bg-white text-base font-medium text-gray-700 hover:bg-gray-50">
                            나중에 확인
                        </button>
                        <button type="button" onClick={() => {
                            handleOpenAssignModal(newBookingForPopup);
                            setNewBookingForPopup(null);
                        }} className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-3 bg-primary-600 text-base font-medium text-white hover:bg-primary-700">
                            확인 및 배정
                        </button>
                    </div>
                </div>
            )}
        </Modal>

      {bookingToAssign && (
          <AssignModal
              booking={bookingToAssign}
              houses={data.houses}
              onClose={handleCloseAssignModal}
              onAssign={handleAssignHouse}
          />
      )}

      {remoteManageHouse && (
          <Suspense fallback={null}><ManageHouseModal
              house={remoteManageHouse.house}
              cars={data.cars}
              onClose={() => setRemoteManageHouse(null)}
              onSave={data.updateHouse}
              updateCar={data.updateCar}
              checkInGuest={data.checkInGuest}
              initialDate={remoteManageHouse.date}
              allHouses={data.houses} // Pass for Move
              moveGuest={data.moveGuest} // Pass for Move
          /></Suspense>
      )}
    </div>
  );
};

export default App;
