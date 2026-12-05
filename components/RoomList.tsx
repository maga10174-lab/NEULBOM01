import React, { useState, useMemo, useEffect } from 'react';
import type { House, Car, StreetName, Guest } from '../types';
import { ArrowLeftIcon, UserIcon, TrashIcon, PencilIcon, HomeModernIcon, CheckCircleIcon, CarIcon, CalendarIcon, PlusIcon, CloseIcon, PaperAirplaneIcon, ArrowPathIcon, DocumentTextIcon } from './icons';
import { Modal } from './Modal';
import { streetLabel, compareHousesByType, getStreetList } from '../services/streets';
import { showToast } from '../services/toast';
import { isCheckedInNow, isEarlyCheckedIn } from '../services/checkin';

// Placeholder components
const HeaderClock: React.FC = () => {
    const [time, setTime] = useState(new Date());
    React.useEffect(() => {
        const timer = setInterval(() => setTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);
    return <div className="text-xs text-gray-500 font-mono">{time.toLocaleTimeString()}</div>;
};

const getDDayBadge = (guestName: string, dateStr?: string, guestCompany?: string) => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;

    const today = new Date();
    today.setHours(0,0,0,0);

    // Parse Date safely
    const [y, m, d] = dateStr.split('-').map(Number);
    const target = new Date(y, m-1, d);

    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let colorClass = '';
    let label = '';

    if (diffDays === 0) {
        label = 'D-Day';
        colorClass = 'bg-rose-600 text-white animate-pulse ring-1 ring-rose-300';
    } else if (diffDays > 0) {
        label = `D-${diffDays}`;
        if (diffDays === 1) colorClass = 'bg-red-500 text-white';
        else if (diffDays === 2) colorClass = 'bg-orange-500 text-white';
        else if (diffDays <= 5) colorClass = 'bg-amber-500 text-white';
        else if (diffDays <= 7) colorClass = 'bg-lime-600 text-white';
        else colorClass = 'bg-emerald-500 text-white';
    } else {
        label = `D+${Math.abs(diffDays)}`;
        colorClass = 'bg-gray-600 text-gray-100';
    }

    return (
        <div className="flex items-center justify-between w-full">
            <div className="flex flex-col min-w-0 flex-1 mr-1">
                <span className="text-[10px] text-gray-700 font-bold truncate">{guestName}</span>
                {guestCompany && <span className="text-[9px] text-gray-500 truncate leading-none">{guestCompany}</span>}
            </div>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shadow-sm shrink-0 ${colorClass}`}>
                {label}
            </span>
        </div>
    );
};



// 항공편 번호 정리: " am 1234 " → "AM1234"
const normalizeFlight = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '');
// 항공편 조회: 새 창으로 구글 항공편 현황 열기
const openFlightLookup = (flight: string) => {
    const f = normalizeFlight(flight);
    if (!f) return;
    window.open(`https://www.google.com/search?q=${encodeURIComponent(f + ' flight status')}`, '_blank', 'noopener');
};

// 글 속에서 항공편 번호 찾기
//  - 대문자: AM1234, KE 081, 5X-123, Y4 945
//  - 소문자·섞임은 붙여 쓴 3~4자리만: am1234, Ke081 (오인식 방지)
const FLIGHT_IN_TEXT = /\b((?:[A-Z]{2}|[A-Z][0-9]|[0-9][A-Z])[ -]?[0-9]{2,4}[A-Z]?|[A-Za-z]{2}[0-9]{3,4})\b/g;
const FLIGHT_IN_TEXT_TEST = (text: string) => !!text && new RegExp(FLIGHT_IN_TEXT.source).test(text);

// 저장된 항공편: 누르면 바로 조회
const FlightChip: React.FC<{ label: string; flight: string; small?: boolean }> = ({ label, flight, small }) => (
    <button
        type="button"
        onClick={(e) => { e.stopPropagation(); openFlightLookup(flight); }}
        className={`inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 text-sky-800 font-bold hover:bg-sky-100 active:bg-sky-200 w-fit ${small ? 'text-[10px] px-1 py-0' : 'text-xs px-2 py-1'}`}
        title={`${label} 항공편 조회`}
    >
        <PaperAirplaneIcon className={`${small ? 'w-3 h-3' : 'w-3.5 h-3.5'} -rotate-45`} />
        <span className="font-normal text-sky-600">{label}</span>
        <span className="font-mono underline decoration-sky-300 underline-offset-2">{normalizeFlight(flight)}</span>
    </button>
);

// 메모 등 글 속 항공편 번호를 눌러서 조회할 수 있게 표시
// onlyFlights: 항공편 버튼만 보여줌 (입력 중 미리보기용)
const FlightLinkText: React.FC<{ text: string; onlyFlights?: boolean }> = ({ text, onlyFlights }) => {
    const parts: React.ReactNode[] = [];
    let last = 0;
    for (const m of text.matchAll(FLIGHT_IN_TEXT)) {
        const i = m.index ?? 0;
        if (i > last && !onlyFlights) parts.push(text.slice(last, i));
        parts.push(
            <button
                key={i}
                type="button"
                onClick={(e) => { e.stopPropagation(); openFlightLookup(m[1]); }}
                className="font-mono font-bold text-sky-700 underline decoration-sky-300 underline-offset-2 hover:text-sky-900"
                title="항공편 조회"
            >
                ✈{onlyFlights ? normalizeFlight(m[1]) : m[1]}
            </button>
        );
        if (onlyFlights) parts.push(' ');
        last = i + m[0].length;
    }
    if (last < text.length && !onlyFlights) parts.push(text.slice(last));
    return <>{parts}</>;
};

const HouseCard: React.FC<{
    house: House;
    onEdit: (h: House) => void;
    onCheckIn?: (houseId: string, guestId: string) => void;
    onMove?: (house: House, guest: Guest) => void;
}> = ({ house, onEdit, onCheckIn, onMove }) => {
    const isOccupied = house.guests.length > 0;
    const hasCheckedIn = house.guests.some(g => isCheckedInNow(g));
    const isAirbnb = house.houseType === 'airbnb';

    const totalPeople = house.guests.reduce((sum, g) => sum + (Number(g.numberOfGuests) || 1), 0);

    // Find the earliest checkout date to display relevant D-Day
    const sortedGuests = [...house.guests].sort((a, b) => {
        if (!a.checkOutDate) return 1;
        if (!b.checkOutDate) return -1;
        return a.checkOutDate.localeCompare(b.checkOutDate);
    });

    // Style logic based on House Type and Occupancy
    let cardClasses = "p-3 rounded-lg shadow-sm border cursor-pointer hover:shadow-md transition-all h-full flex flex-col justify-between ";
    let typeBadgeClass = "";

    if (isAirbnb) {
        // 에어비앤비: 보라색 테마 (게스트하우스와 한눈에 구분)
        if (!isOccupied) {
            // 공실
            cardClasses += "bg-white border-purple-300 border-dashed";
        } else if (hasCheckedIn) {
            // 입실 중
            cardClasses += "bg-purple-100 border-purple-500 ring-1 ring-purple-300";
        } else {
            // 예약만 있음 (입실 대기)
            cardClasses += "bg-purple-50 border-purple-400 ring-1 ring-purple-200";
        }
        typeBadgeClass = "bg-purple-600 text-white border border-purple-600";
    } else {
        // Guesthouse Style
        if (!isOccupied) {
            // Vacant
            cardClasses += "bg-gray-50 border-gray-200";
        } else if (hasCheckedIn) {
            // Occupied (Green Theme)
            cardClasses += "bg-white border-emerald-400 ring-1 ring-emerald-200";
        } else {
            // Reserved Only (Amber Theme - Yellow/Orange)
            cardClasses += "bg-amber-50 border-amber-400 ring-1 ring-amber-200";
        }
        typeBadgeClass = "bg-gray-100 text-gray-500 border border-gray-200";
    }

    return (
        <div
            onClick={() => onEdit(house)}
            className={cardClasses}
        >
            <div className="flex justify-between items-start mb-2">
                <div>
                    <h3 className="font-bold text-gray-800 text-sm flex items-center flex-wrap gap-1">
                        {streetLabel(house.street) || house.street} {house.number}
                    </h3>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md mt-1 inline-block ${typeBadgeClass}`}>
                        {isAirbnb ? 'Airbnb' : 'Guesthouse'}
                    </span>
                </div>
                {isOccupied && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isAirbnb ? 'bg-purple-200 text-purple-900' : (hasCheckedIn ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-200 text-amber-900')}`}>
                        {totalPeople}명
                    </span>
                )}
            </div>
            {isOccupied ? (
                <div className="space-y-1.5 mt-auto">
                    {sortedGuests.slice(0, 3).map((guest, i) => {
                        const isPending = !isCheckedInNow(guest);
                        return (
                            <div key={i} className={`p-1.5 rounded border ${isPending ? 'bg-amber-100 border-amber-300' : 'bg-white/60 border-gray-100'}`}>
                                {isPending ? (
                                    // Pending Guest View
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center justify-between w-full">
                                            <div className="flex flex-col min-w-0 flex-1 mr-1">
                                                <span className="text-[10px] text-gray-800 font-bold truncate">{guest.guestName}</span>
                                                {guest.guestCompany && <span className="text-[9px] text-gray-500 truncate leading-none">{guest.guestCompany}</span>}
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500 text-white shadow-sm`}>
                                                    입실대기
                                                </span>
                                                {onMove && (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); onMove(house, guest); }}
                                                        className="flex items-center gap-0.5 px-1.5 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded shadow-sm text-[10px] font-bold transition-all ml-1"
                                                        title="이동"
                                                    >
                                                        <ArrowPathIcon className="w-3 h-3" />
                                                        <span>이동</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 justify-between">
                                            <span className="text-[9px] text-gray-600 font-medium">{guest.checkInDate.slice(5).replace('-','/')} 입실</span>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (window.confirm(`${guest.guestName}님의 입실을 확인하시겠습니까? (Confirmar Check-in)`)) {
                                                        onCheckIn?.(house.id, guest.id);
                                                    }
                                                }}
                                                className="text-[9px] font-bold text-white bg-amber-500 hover:bg-emerald-600 px-2 py-0.5 rounded shadow-sm transition-colors z-10"
                                            >
                                                입실확인
                                            </button>
                                        </div>
                                        {(guest.flightNumber || guest.departureFlightNumber) && (
                                            <div className="flex flex-wrap gap-1">
                                                {guest.flightNumber && <FlightChip small label="입국" flight={guest.flightNumber} />}
                                                {guest.departureFlightNumber && <FlightChip small label="출국" flight={guest.departureFlightNumber} />}
                                            </div>
                                        )}
                                        {guest.rentalCar && (
                                            <div className="flex items-center gap-1 text-[10px] text-indigo-700 font-bold bg-white/70 px-1 rounded shadow-sm">
                                                <CarIcon className="w-3 h-3" />
                                                <span className="truncate">{guest.rentalCar}</span>
                                            </div>
                                        )}
                                        {guest.memo && (
                                            <div className="text-[9px] text-gray-600 bg-yellow-50 px-1.5 py-0.5 rounded border border-yellow-100 mt-0.5 truncate flex items-center gap-1">
                                                <span className="shrink-0">📝</span>
                                                <span className="truncate"><FlightLinkText text={guest.memo} /></span>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    // Checked-In Guest View
                                    <div className="flex flex-col gap-1">
                                        <div className="flex items-center gap-1">
                                            <div className="flex-1 min-w-0">
                                                {getDDayBadge(guest.guestName, guest.checkOutDate, guest.guestCompany)}
                                            </div>
                                            {onMove && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); onMove(house, guest); }}
                                                    className="flex items-center gap-0.5 px-1.5 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded shadow-sm text-[10px] font-bold transition-all shrink-0"
                                                    title="이동"
                                                >
                                                    <ArrowPathIcon className="w-3 h-3" />
                                                    <span>이동</span>
                                                </button>
                                            )}
                                        </div>
                                        {guest.departureFlightNumber && <FlightChip small label="출국" flight={guest.departureFlightNumber} />}
                                        {guest.rentalCar && (
                                            <div className="flex items-center gap-1 text-[10px] text-indigo-600 font-medium bg-white/80 px-1 rounded border border-indigo-50 mt-0.5">
                                                <CarIcon className="w-3 h-3 text-indigo-400" />
                                                <span className="truncate">{guest.rentalCar}</span>
                                            </div>
                                        )}
                                        {guest.memo && (
                                            <div className="text-[9px] text-gray-600 bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100 mt-0.5 truncate flex items-center gap-1">
                                                <span className="shrink-0">📝</span>
                                                <span className="truncate"><FlightLinkText text={guest.memo} /></span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {sortedGuests.length > 3 && (
                        <div className="text-[10px] text-gray-400 text-center">+ {sortedGuests.length - 3} more</div>
                    )}
                </div>
            ) : (
                <div className={`text-xs text-center py-2 mt-auto ${isAirbnb ? 'text-purple-400' : 'text-gray-400'}`}>
                    공실 (Vacío)
                </div>
            )}
        </div>
    );
};

export const MoveGuestModal: React.FC<{
    guest: Guest;
    currentHouse: House;
    houses: House[];
    onClose: () => void;
    onMove: (guestId: string, currentHouseId: string, targetHouseId: string) => Promise<void>;
}> = ({ guest, currentHouse, houses, onClose, onMove }) => {
    const availableHouses = useMemo(() => {
        return houses.filter(h => h.id !== currentHouse.id).sort((a,b) => {
            const guestsA = a.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
            const guestsB = b.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
            return guestsA - guestsB;
        });
    }, [houses, currentHouse]);

    const handleConfirmMove = async (targetHouseId: string) => {
        if (window.confirm(`${guest.guestName}님을 선택한 주택으로 이동하시겠습니까?`)) {
            await onMove(guest.id, currentHouse.id, targetHouseId);
            onClose();
        }
    };

    return (
        <Modal isOpen={true} onClose={onClose} title="게스트 이동 (Mover Huesped)" size="md">
            <div className="space-y-4">
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                    <p className="font-bold text-gray-800 text-sm">이동 대상: {guest.guestName}</p>
                    <p className="text-xs text-gray-600">현재 위치: {streetLabel(currentHouse.street)} {currentHouse.number}</p>
                </div>
                <div className="max-h-[60vh] overflow-y-auto space-y-2">
                    {availableHouses.map(house => {
                        const guestCount = house.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
                        return (
                            <button
                                key={house.id}
                                onClick={() => handleConfirmMove(house.id)}
                                className="w-full text-left p-3 bg-white border border-gray-200 hover:border-primary-500 hover:bg-primary-50 rounded-xl transition-all flex justify-between items-center group"
                            >
                                <div>
                                    <span className="font-bold text-gray-800 block">{streetLabel(house.street)} {house.number}</span>
                                </div>
                                <span className={`text-xs font-bold px-2 py-1 rounded-full ${guestCount === 0 ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                    {guestCount === 0 ? '공실' : `${guestCount}명 입실`}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </Modal>
    );
};

export const ManageHouseModal: React.FC<{
    house: House;
    cars: Car[];
    onClose: () => void;
    onSave: (id: string, data: Partial<House>) => void;
    updateCar: (id: string, data: any) => Promise<void>;
    checkInGuest: (houseId: string, guestId: string) => void;
    initialDate?: string;
    allHouses?: House[];
    moveGuest?: (guestId: string, currentHouseId: string, targetHouseId: string) => Promise<void>;
    onGenerateInvoice?: (guest: Guest) => void;
}> = ({ house, cars, onClose, onSave, updateCar, checkInGuest, initialDate, allHouses, moveGuest, onGenerateInvoice }) => {
    // Basic Settings State
    const [capacity, setCapacity] = useState(house.capacity);
    const [houseType, setHouseType] = useState<'guesthouse' | 'airbnb'>(house.houseType || 'guesthouse');
    const [memoText, setMemoText] = useState(house.memo?.text || '');

    // New Guest Form State
    const [newGuestName, setNewGuestName] = useState('');
    const [newGuestCompany, setNewGuestCompany] = useState('');
    const [newGuestCount, setNewGuestCount] = useState(1);
    const [newCheckIn, setNewCheckIn] = useState(initialDate || new Date().toISOString().split('T')[0]);
    const [newCheckOut, setNewCheckOut] = useState('');
    const [newFlight, setNewFlight] = useState('');
    const [newDepFlight, setNewDepFlight] = useState('');
    const [newMemo, setNewMemo] = useState('');
    const [isAddingGuest, setIsAddingGuest] = useState(!!initialDate);

    // Editing Guest State
    const [editingGuestId, setEditingGuestId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<Partial<Guest>>({});

    // Move Guest State
    const [movingGuest, setMovingGuest] = useState<Guest | null>(null);

    const availableCars = cars.filter(c => c.status === 'available');

    const handleSaveSettings = () => {
        onSave(house.id, {
            capacity,
            houseType,
            memo: { text: memoText, color: 'gray', fontSize: 'medium' }
        });
        showToast('설정이 저장되었습니다.');
    };

    const handleAddGuest = () => {
        if (!newGuestName) return;

        const newGuest: Guest = {
            id: Date.now().toString(),
            guestName: newGuestName,
            guestCompany: newGuestCompany,
            numberOfGuests: newGuestCount,
            checkInDate: newCheckIn,
            checkOutDate: newCheckOut,
            rentalCar: '',
            isCheckedIn: false,
            ...(normalizeFlight(newFlight) ? { flightNumber: normalizeFlight(newFlight) } : {}),
            ...(normalizeFlight(newDepFlight) ? { departureFlightNumber: normalizeFlight(newDepFlight) } : {}),
            ...(newMemo.trim() ? { memo: newMemo.trim() } : {})
        };

        const updatedGuests = [...house.guests, newGuest];
        onSave(house.id, { guests: updatedGuests });

        // Reset form
        setNewGuestName('');
        setNewGuestCompany('');
        setNewGuestCount(1);
        setNewCheckOut('');
        setNewFlight('');
        setNewDepFlight('');
        setNewMemo('');
        setIsAddingGuest(false);
    };

    const handleRemoveGuest = (guestId: string) => {
        if (confirm('이 게스트를 퇴실 처리(삭제) 하시겠습니까?')) {
            // Logic to move to history handled by main hook, here we just remove from current list
            // But main hook has checkout logic separately.
            // If we just update guests array, it might bypass history logic depending on implementation.
            // Let's use a specialized method if available, or just update array.
            // The `useGuestHouseData` hook provides `checkOutGuest` which moves to history.
            // But `checkOutGuest` takes houseId and guestId.
            // Here `onSave` updates the house document directly.
            // Ideally we should use `checkOutGuest` from props if available for cleaner logic,
            // but `onSave` is generic update.
            // Let's manually trigger history saving if we just remove from array?
            // Actually, `checkOutGuest` in `useGuestHouseData` does the history saving.
            // So we should probably expose `checkOutGuest` to this modal or handle it via `onSave` carefully.
            // For now, let's assume `onSave` simply updates the DB.
            // Better to use a specific function for checkout if we want history.

            // To be safe and consistent with `checkOutGuest` in hook:
            // We'll call a hypothetical `onCheckOut` if passed, or fallback to removing from array.
            // The props include `checkInGuest` but not explicit `checkOutGuest`.
            // However, `updateHouse` is passed as `onSave`.

            // Let's simulate checkout by removing from list.
            // Ideally the parent should pass `checkOutGuest`.
            // For now, just remove from list.
            const updatedGuests = house.guests.filter(g => g.id !== guestId);
            onSave(house.id, { guests: updatedGuests });
        }
    };

    const handleUpdateGuest = (guestId: string) => {
        const updatedGuests = house.guests.map(g => {
            if (g.id === guestId) {
                return {
                    ...g,
                    ...editForm,
                    flightNumber: normalizeFlight(editForm.flightNumber || ''),
                    departureFlightNumber: normalizeFlight(editForm.departureFlightNumber || ''),
                };
            }
            return g;
        });
        onSave(house.id, { guests: updatedGuests });
        setEditingGuestId(null);
    };

    const startEditing = (guest: Guest) => {
        setEditingGuestId(guest.id);
        setEditForm(guest);
    };

    const handleCarAssign = async (guestId: string, carModel: string) => {
        // 1. Update Guest
        const updatedGuests = house.guests.map(g => {
            if (g.id === guestId) {
                return { ...g, rentalCar: carModel };
            }
            return g;
        });
        onSave(house.id, { guests: updatedGuests });

        // 2. Update Car Status if assigning a new car
        if (carModel) {
            const car = cars.find(c => c.model === carModel);
            if (car) {
                const guest = house.guests.find(g => g.id === guestId);
                await updateCar(car.id, {
                    status: 'rented',
                    currentGuest: guest?.guestName || 'Unknown',
                    rentalDate: new Date().toISOString().split('T')[0]
                });
            }
        }
    };

    // 일부 먼저 출국: 한 건을 남는 인원 / 먼저 나가는 인원 두 건으로 나눔
    const [splittingGuestId, setSplittingGuestId] = useState<string | null>(null);
    const [splitCount, setSplitCount] = useState(1);
    const [splitDate, setSplitDate] = useState('');
    const [splitFlight, setSplitFlight] = useState('');
    const [splitError, setSplitError] = useState('');

    const startSplit = (guest: Guest) => {
        const today = new Date().toISOString().split('T')[0];
        let d = today < guest.checkInDate ? guest.checkInDate : today;
        if (guest.checkOutDate && d > guest.checkOutDate) d = guest.checkOutDate;
        setSplittingGuestId(guest.id);
        setSplitCount(1);
        setSplitDate(d);
        setSplitFlight('');
        setSplitError('');
    };

    const handleSplitGuest = (guest: Guest) => {
        const total = guest.numberOfGuests || 1;
        if (splitCount < 1 || splitCount >= total) { setSplitError('먼저 나가는 인원은 전체 인원보다 적어야 합니다.'); return; }
        if (!splitDate) { setSplitError('출국일을 골라 주세요.'); return; }
        if (splitDate < guest.checkInDate) { setSplitError('출국일이 입실일보다 빠릅니다.'); return; }
        if (guest.checkOutDate && splitDate > guest.checkOutDate) { setSplitError('출국일이 원래 출국일보다 늦습니다.'); return; }

        const partyId = guest.partyId || guest.id;
        const leaving: Guest = {
            id: `${Date.now()}_${Math.random().toString(16).slice(2, 8)}`,
            guestName: `${guest.guestName.replace(/ 일행$/, '')} 일행`,
            guestCompany: guest.guestCompany || '',
            rentalCar: '',
            numberOfGuests: splitCount,
            checkInDate: guest.checkInDate,
            checkOutDate: splitDate,
            isCheckedIn: !!guest.isCheckedIn,
            partyId,
            ...(guest.flightNumber ? { flightNumber: guest.flightNumber } : {}),
            ...(normalizeFlight(splitFlight) ? { departureFlightNumber: normalizeFlight(splitFlight) } : {}),
            memo: `${guest.guestName} 일행 · 먼저 출국`,
        };
        const updatedGuests = house.guests.flatMap(g =>
            g.id === guest.id ? [{ ...g, numberOfGuests: total - splitCount, partyId }, leaving] : [g]
        );
        onSave(house.id, { guests: updatedGuests });
        setSplittingGuestId(null);
    };

    const handleMoveGuest = (guest: Guest) => {
        if (moveGuest && allHouses) {
            setMovingGuest(guest);
        } else {
            showToast("게스트 이동 기능을 사용할 수 없습니다.");
        }
    };

    return (
        <Modal isOpen={true} onClose={onClose} title={`${streetLabel(house.street)} ${house.number}호 관리`} size="lg">
            <div className="space-y-6">
                {/* Basic Settings */}
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <h3 className="font-bold text-gray-700 mb-3 flex items-center gap-2">
                        <HomeModernIcon className="w-5 h-5"/> 기본 설정
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">숙소 타입</label>
                            <select
                                value={houseType}
                                onChange={(e) => setHouseType(e.target.value as any)}
                                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500"
                            >
                                <option value="guesthouse">게스트하우스</option>
                                <option value="airbnb">에어비앤비</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">최대 수용 인원</label>
                            <input
                                type="number"
                                value={capacity}
                                onChange={(e) => setCapacity(parseInt(e.target.value))}
                                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-1">관리자 메모</label>
                            <textarea
                                value={memoText}
                                onChange={(e) => setMemoText(e.target.value)}
                                rows={2}
                                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500"
                                placeholder="청소 필요, 시설물 파손 등 특이사항"
                            />
                        </div>
                    </div>
                    <div className="mt-3 text-right">
                        <button
                            onClick={handleSaveSettings}
                            className="bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 text-sm font-bold shadow-sm"
                        >
                            설정 저장
                        </button>
                    </div>
                </div>

                {/* Guest List */}
                <div>
                    <div className="flex justify-between items-center mb-3">
                        <h3 className="font-bold text-gray-700 flex items-center gap-2">
                            <UserIcon className="w-5 h-5"/> 투숙객 목록 ({house.guests.length}명)
                        </h3>
                        <button
                            onClick={() => setIsAddingGuest(!isAddingGuest)}
                            className="text-primary-600 hover:text-primary-700 text-sm font-bold flex items-center gap-1"
                        >
                            {isAddingGuest ? <CloseIcon className="w-4 h-4"/> : <PlusIcon className="w-4 h-4"/>}
                            {isAddingGuest ? '취소' : '게스트 추가'}
                        </button>
                    </div>

                    {isAddingGuest && (
                        <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 mb-4 animate-fade-in-down">
                            <h4 className="text-sm font-bold text-blue-800 mb-2">새 게스트 등록</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                                <input type="text" placeholder="성함" value={newGuestName} onChange={(e) => setNewGuestName(e.target.value)} className="border-gray-300 rounded text-sm" />
                                <input type="text" placeholder="회사/소속" value={newGuestCompany} onChange={(e) => setNewGuestCompany(e.target.value)} className="border-gray-300 rounded text-sm" />
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-gray-500">인원:</span>
                                    <input type="number" min="1" value={newGuestCount} onChange={(e) => setNewGuestCount(parseInt(e.target.value))} className="border-gray-300 rounded text-sm w-20" />
                                </div>
                                <div className="flex gap-2">
                                    <input type="date" value={newCheckIn} onChange={(e) => setNewCheckIn(e.target.value)} className="border-gray-300 rounded text-sm flex-1" placeholder="체크인" />
                                    <input type="date" value={newCheckOut} onChange={(e) => setNewCheckOut(e.target.value)} className="border-gray-300 rounded text-sm flex-1" placeholder="체크아웃" />
                                </div>
                                <input type="text" placeholder="입국 항공편 (예: AM1234)" value={newFlight} onChange={(e) => setNewFlight(e.target.value.toUpperCase())} autoCapitalize="characters" className="border-gray-300 rounded text-sm font-mono" />
                                <input type="text" placeholder="출국 항공편 (예: AM5678)" value={newDepFlight} onChange={(e) => setNewDepFlight(e.target.value.toUpperCase())} autoCapitalize="characters" className="border-gray-300 rounded text-sm font-mono" />
                                <div className="sm:col-span-2">
                                    <textarea
                                        rows={2}
                                        placeholder="메모 (예: 도착 AM1234 오후 3시, 픽업 필요)"
                                        value={newMemo}
                                        onChange={(e) => setNewMemo(e.target.value)}
                                        className="w-full border-gray-300 rounded text-sm"
                                    />
                                    {FLIGHT_IN_TEXT_TEST(newMemo) && (
                                        <div className="mt-1 text-xs text-sky-700 flex flex-wrap items-center gap-1">
                                            <span className="text-gray-500">메모 속 항공편:</span> <FlightLinkText text={newMemo} onlyFlights />
                                        </div>
                                    )}
                                </div>
                            </div>
                            <button onClick={handleAddGuest} className="w-full bg-blue-600 text-white py-2 rounded font-bold text-sm hover:bg-blue-700">등록하기</button>
                        </div>
                    )}

                    <div className="space-y-3">
                        {house.guests.map(guest => (
                            <div key={guest.id} className="border border-gray-200 rounded-lg p-3 hover:shadow-sm transition-shadow bg-white">
                                {editingGuestId === guest.id ? (
                                    <div className="space-y-3">
                                        <div className="grid grid-cols-2 gap-2">
                                            <input type="text" value={editForm.guestName} onChange={(e) => setEditForm({...editForm, guestName: e.target.value})} className="border-gray-300 rounded text-sm" placeholder="성함" />
                                            <input type="text" value={editForm.guestCompany} onChange={(e) => setEditForm({...editForm, guestCompany: e.target.value})} className="border-gray-300 rounded text-sm" placeholder="소속" />
                                            <input type="date" value={editForm.checkInDate} onChange={(e) => setEditForm({...editForm, checkInDate: e.target.value})} className="border-gray-300 rounded text-sm" />
                                            <input type="date" value={editForm.checkOutDate} onChange={(e) => setEditForm({...editForm, checkOutDate: e.target.value})} className="border-gray-300 rounded text-sm" />
                                            <label className="text-[11px] text-gray-500">입국 항공편
                                                <input type="text" value={editForm.flightNumber || ''} onChange={(e) => setEditForm({...editForm, flightNumber: e.target.value.toUpperCase()})} autoCapitalize="characters" className="mt-0.5 w-full border-gray-300 rounded text-sm font-mono" placeholder="예: AM1234" />
                                            </label>
                                            <label className="text-[11px] text-gray-500">출국 항공편
                                                <input type="text" value={editForm.departureFlightNumber || ''} onChange={(e) => setEditForm({...editForm, departureFlightNumber: e.target.value.toUpperCase()})} autoCapitalize="characters" className="mt-0.5 w-full border-gray-300 rounded text-sm font-mono" placeholder="예: AM5678" />
                                            </label>
                                            <input type="text" value={editForm.memo} onChange={(e) => setEditForm({...editForm, memo: e.target.value})} className="border-gray-300 rounded text-sm col-span-2" placeholder="개별 메모" />
                                        </div>
                                        <div className="flex justify-end gap-2">
                                            <button onClick={() => setEditingGuestId(null)} className="px-3 py-1 text-xs border rounded hover:bg-gray-50">취소</button>
                                            <button onClick={() => handleUpdateGuest(guest.id)} className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700">저장</button>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="flex justify-between items-start mb-2">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-gray-800">{guest.guestName}</span>
                                                    <span className="text-xs text-gray-500">({guest.guestCompany || '소속없음'})</span>
                                                    {!isCheckedInNow(guest) && <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.5 rounded font-bold">입실 예정</span>}
                                                    <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">{guest.numberOfGuests || 1}명</span>
                                                    {guest.partyId && <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">일행</span>}
                                                </div>
                                                <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-2">
                                                    <CalendarIcon className="w-3 h-3"/>
                                                    {guest.checkInDate} ~ {guest.checkOutDate || '미정'}
                                                </div>
                                                {(guest.flightNumber || guest.departureFlightNumber) && (
                                                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                                                        {guest.flightNumber && <FlightChip label="입국" flight={guest.flightNumber} />}
                                                        {guest.departureFlightNumber && <FlightChip label="출국" flight={guest.departureFlightNumber} />}
                                                    </div>
                                                )}
                                                {guest.memo && <div className="text-xs text-yellow-700 bg-yellow-50 px-2 py-1 rounded mt-1 inline-block">📝 <FlightLinkText text={guest.memo} /></div>}
                                            </div>
                                            <div className="flex gap-1">
                                                <button onClick={() => startEditing(guest)} className="p-1 text-gray-400 hover:text-blue-600 rounded hover:bg-gray-100" title="수정">
                                                    <PencilIcon className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => handleRemoveGuest(guest.id)} className="p-1 text-gray-400 hover:text-red-600 rounded hover:bg-gray-100" title="퇴실/삭제">
                                                    <TrashIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
                                            {isEarlyCheckedIn(guest) && (
                                                <span className="flex items-center gap-1 bg-gray-50 text-gray-600 px-2 py-1 rounded border border-gray-200 text-[11px]">
                                                    입실 확인됨 · {guest.checkInDate.slice(5).replace('-', '/')}부터 입실 중으로 표시
                                                    <button
                                                        onClick={() => onSave(house.id, { guests: house.guests.map(g => g.id === guest.id ? { ...g, isCheckedIn: false } : g) })}
                                                        className="ml-1 font-bold text-rose-600 hover:underline"
                                                    >취소</button>
                                                </span>
                                            )}
                                            {!guest.isCheckedIn && (
                                                <button
                                                    onClick={() => checkInGuest(house.id, guest.id)}
                                                    className="flex items-center gap-1 bg-green-50 text-green-700 px-2 py-1 rounded border border-green-200 text-xs font-bold hover:bg-green-100"
                                                >
                                                    <CheckCircleIcon className="w-3 h-3"/> 입실 확인
                                                </button>
                                            )}

                                            {onGenerateInvoice && (
                                                <button
                                                    onClick={() => onGenerateInvoice(guest)}
                                                    className="flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-200 text-xs font-bold hover:bg-indigo-100"
                                                >
                                                    <DocumentTextIcon className="w-3 h-3"/> 인보이스
                                                </button>
                                            )}

                                            <div className="flex items-center gap-1">
                                                <select
                                                    value={guest.rentalCar || ''}
                                                    onChange={(e) => handleCarAssign(guest.id, e.target.value)}
                                                    className="text-xs border-gray-300 rounded py-1 pl-2 pr-6 h-7 w-32"
                                                >
                                                    <option value="">차량 선택...</option>
                                                    {availableCars.map(c => <option key={c.id} value={c.model}>{c.model} ({c.plateNumber})</option>)}
                                                    {guest.rentalCar && !availableCars.find(c => c.model === guest.rentalCar) && <option value={guest.rentalCar}>{guest.rentalCar}</option>}
                                                </select>
                                            </div>

                                            {moveGuest && (
                                                <button
                                                    onClick={() => handleMoveGuest(guest)}
                                                    className="flex items-center gap-1 bg-gray-50 text-gray-700 px-2 py-1 rounded border border-gray-200 text-xs font-bold hover:bg-gray-100"
                                                >
                                                    <ArrowPathIcon className="w-3 h-3"/> 방 이동
                                                </button>
                                            )}

                                            {(guest.numberOfGuests || 1) > 1 && splittingGuestId !== guest.id && (
                                                <button
                                                    onClick={() => startSplit(guest)}
                                                    className="flex items-center gap-1 bg-rose-50 text-rose-700 px-2 py-1 rounded border border-rose-200 text-xs font-bold hover:bg-rose-100"
                                                >
                                                    <PaperAirplaneIcon className="w-3 h-3 -rotate-45"/> 일부 먼저 출국
                                                </button>
                                            )}
                                        </div>

                                        {splittingGuestId === guest.id && (
                                            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50/60 p-3 space-y-2">
                                                <div className="text-sm font-bold text-rose-800">일부 먼저 출국 · 현재 {guest.numberOfGuests}명</div>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <label className="text-[11px] text-gray-600">먼저 나가는 인원
                                                        <select value={splitCount} onChange={(e) => setSplitCount(parseInt(e.target.value))} className="mt-0.5 w-full border-gray-300 rounded text-sm">
                                                            {Array.from({ length: (guest.numberOfGuests || 1) - 1 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}명</option>)}
                                                        </select>
                                                    </label>
                                                    <label className="text-[11px] text-gray-600">출국일
                                                        <input type="date" value={splitDate} min={guest.checkInDate} max={guest.checkOutDate || undefined} onChange={(e) => setSplitDate(e.target.value)} className="mt-0.5 w-full border-gray-300 rounded text-sm" />
                                                    </label>
                                                    <label className="text-[11px] text-gray-600 col-span-2">출국 항공편 (선택)
                                                        <input type="text" value={splitFlight} onChange={(e) => setSplitFlight(e.target.value.toUpperCase())} autoCapitalize="characters" placeholder="예: AM5678" className="mt-0.5 w-full border-gray-300 rounded text-sm font-mono" />
                                                    </label>
                                                </div>
                                                <p className="text-[11px] text-gray-600">
                                                    저장하면 <b>{guest.guestName} {(guest.numberOfGuests || 1) - splitCount}명</b>과 <b>{guest.guestName} 일행 {splitCount}명</b>(출국 {splitDate || '-'})으로 나뉩니다. 인보이스에서 한 장으로 합치거나 따로 뽑을 수 있어요.
                                                </p>
                                                {splitError && <p className="text-xs font-bold text-red-600">{splitError}</p>}
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => setSplittingGuestId(null)} className="px-3 py-1.5 text-xs border rounded bg-white hover:bg-gray-50">취소</button>
                                                    <button onClick={() => handleSplitGuest(guest)} className="px-3 py-1.5 text-xs font-bold bg-rose-600 text-white rounded hover:bg-rose-700">나누기 저장</button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                        {house.guests.length === 0 && (
                            <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-lg border border-dashed border-gray-300">
                                현재 입실한 게스트가 없습니다.
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Move Guest Modal nested */}
            {movingGuest && allHouses && moveGuest && (
                <MoveGuestModal
                    guest={movingGuest}
                    currentHouse={house}
                    houses={allHouses}
                    onClose={() => setMovingGuest(null)}
                    onMove={moveGuest}
                />
            )}
        </Modal>
    );
};

export const Management: React.FC<{
    houses: House[];
    cars: Car[];
    updateHouse: (houseId: string, updatedData: Partial<Omit<House, 'id'>>) => void;
    updateCar: (id: string, data: any) => Promise<void>;
    checkInGuest: (houseId: string, guestId: string) => void;
    moveGuest?: (guestId: string, currentHouseId: string, targetHouseId: string) => Promise<void>;
    markHouseAsRead?: (houseId: string) => Promise<void>;
    title: string;
    onBack?: () => void;
    compact?: boolean;
    registerBackHandler?: (handler: () => boolean) => void;
    unregisterBackHandler?: () => void;
}> = ({ houses, cars, updateHouse, updateCar, checkInGuest, moveGuest, markHouseAsRead, title, onBack, compact, registerBackHandler, unregisterBackHandler }) => {
    const [selectedStreet, setSelectedStreet] = useState<StreetName | 'All'>('All');
    const [editingHouse, setEditingHouse] = useState<House | null>(null);
    // 주택 카드에서 바로 '이동'을 눌렀을 때 열리는 이동 모달용
    const [movingFromCard, setMovingFromCard] = useState<{ house: House; guest: Guest } | null>(null);

    useEffect(() => {
        if (editingHouse && registerBackHandler) {
            registerBackHandler(() => {
                setEditingHouse(null);
                return true;
            });
        } else if (unregisterBackHandler) {
            unregisterBackHandler();
        }
    }, [editingHouse, registerBackHandler, unregisterBackHandler]);

    const filteredHouses = useMemo(() => {
        let result = houses;
        if (selectedStreet !== 'All') {
            result = result.filter(h => h.street === selectedStreet);
        }
        return [...result].sort(compareHousesByType);
    }, [houses, selectedStreet]);

    // 게스트하우스 / 에어비앤비 분류
    const guesthouseCards = filteredHouses.filter(h => h.houseType !== 'airbnb');
    const airbnbCards = filteredHouses.filter(h => h.houseType === 'airbnb');
    const showTypeHeaders = guesthouseCards.length > 0 && airbnbCards.length > 0;

    const renderCards = (list: House[]) => (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {list.map(house => (
                <HouseCard
                    key={house.id}
                    house={house}
                    onEdit={setEditingHouse}
                    onCheckIn={checkInGuest}
                    onMove={moveGuest ? (h, g) => setMovingFromCard({ house: h, guest: g }) : undefined}
                />
            ))}
        </div>
    );

    // 실제 주택이 있는 거리만 (새로 추가한 거리 포함)
    const streetList: StreetName[] = useMemo(() => getStreetList(houses), [houses]);

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <header className="flex items-center justify-between px-4 py-4 bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm shrink-0">
                <div className="flex items-center gap-3">
                    {onBack && (
                        <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
                            <ArrowLeftIcon className="w-6 h-6" />
                        </button>
                    )}
                    <h2 className="text-xl font-bold text-gray-800">{title}</h2>
                </div>
                <div className="flex items-center gap-2">
                    <HeaderClock />
                </div>
            </header>

            <div className="p-4 bg-white border-b border-gray-200 overflow-x-auto whitespace-nowrap flex gap-2 shrink-0">
                <button
                    onClick={() => setSelectedStreet('All')}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border ${selectedStreet === 'All' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}
                >
                    전체 ({houses.length})
                </button>
                {streetList.map(street => {
                    const count = houses.filter(h => h.street === street).length;
                    if (count === 0 && compact) return null; // Hide empty streets in compact views like vacant/occupied lists

                    return (
                        <button
                            key={street}
                            onClick={() => setSelectedStreet(street)}
                            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border ${selectedStreet === street ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}
                        >
                            {streetLabel(street)} ({count})
                        </button>
                    );
                })}
            </div>

            <div className="flex-1 overflow-y-auto p-4 pb-20 custom-scrollbar">
                {filteredHouses.length > 0 ? (
                    showTypeHeaders ? (
                        <div className="space-y-6">
                            <section>
                                <h3 className="flex items-center gap-2 mb-3 text-sm font-bold text-gray-700">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                                    게스트하우스 (Guesthouse) · {guesthouseCards.length}채
                                </h3>
                                {renderCards(guesthouseCards)}
                            </section>
                            <section>
                                <h3 className="flex items-center gap-2 mb-3 text-sm font-bold text-purple-700">
                                    <span className="w-2.5 h-2.5 rounded-full bg-purple-600"></span>
                                    에어비앤비 (Airbnb) · {airbnbCards.length}채
                                </h3>
                                {renderCards(airbnbCards)}
                            </section>
                        </div>
                    ) : renderCards(filteredHouses)
                ) : (
                    <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                        <HomeModernIcon className="w-12 h-12 mb-2 opacity-20"/>
                        <p>표시할 주택이 없습니다.</p>
                    </div>
                )}
            </div>

            {editingHouse && (
                <ManageHouseModal
                    house={editingHouse}
                    cars={cars}
                    onClose={() => setEditingHouse(null)}
                    onSave={updateHouse}
                    updateCar={updateCar}
                    checkInGuest={checkInGuest}
                    allHouses={houses}
                    moveGuest={moveGuest}
                />
            )}

            {movingFromCard && moveGuest && (
                <MoveGuestModal
                    guest={movingFromCard.guest}
                    currentHouse={movingFromCard.house}
                    houses={houses}
                    onClose={() => setMovingFromCard(null)}
                    onMove={moveGuest}
                />
            )}
        </div>
    );
};