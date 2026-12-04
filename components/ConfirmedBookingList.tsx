
import React, { useState, useMemo } from 'react';
import type { Booking, House } from '../types';
import { ArrowLeftIcon, CalendarIcon, HomeModernIcon, PaperAirplaneIcon, LinkIcon, TrashIcon, PencilIcon } from './icons';
import { Modal } from './Modal';
import { streetLabel } from '../services/streets';
import { showToast } from '../services/toast';


const ReassignModal: React.FC<{
    booking: Booking;
    houses: House[];
    onClose: () => void;
    onConfirm: (newHouseId: string) => void;
}> = ({ booking, houses, onClose, onConfirm }) => {
    const sortedHouses = useMemo(() => {
        return [...houses].sort((a, b) => {
            const guestsA = a.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
            const guestsB = b.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
            return guestsA - guestsB;
        });
    }, [houses]);

    return (
        <Modal isOpen={true} onClose={onClose} title="주택 변경 (Cambiar Casa)" size="md">
            <div className="space-y-4">
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 mb-2">
                    <p className="text-sm font-bold text-blue-900">{booking.guestName}님</p>
                    <p className="text-xs text-blue-700">현재 배정: {booking.houseInfo ? `${streetLabel(booking.houseInfo.street)} ${booking.houseInfo.number}` : '미상'}</p>
                </div>
                <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-1">
                    {sortedHouses.map(house => {
                        const currentGuestsCount = house.guests.reduce((sum, g) => sum + Number(g.numberOfGuests), 0);
                        const isCurrentHouse = house.id === booking.houseId;
                        
                        if (isCurrentHouse) return null;

                        return (
                            <button
                                key={house.id}
                                onClick={() => onConfirm(house.id)}
                                className="w-full text-left p-3 bg-white border border-gray-200 hover:border-primary-500 hover:bg-primary-50 rounded-xl transition-all flex justify-between items-center group"
                            >
                                <div>
                                    <span className="font-bold text-gray-800 block">{streetLabel(house.street)} {house.number}</span>
                                </div>
                                <span className={`text-xs font-bold px-2 py-1 rounded-full ${currentGuestsCount === 0 ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                    {currentGuestsCount === 0 ? '공실 (Vacío)' : `${currentGuestsCount}명 입실`}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </Modal>
    );
};

const BookingCard: React.FC<{ 
    booking: Booking; 
    deleteBooking: (id: string) => void;
    onReassign: (booking: Booking) => void;
    onClick: () => void;
}> = ({ booking, deleteBooking, onReassign, onClick }) => {
    const [idCopied, setIdCopied] = useState(false);

    const handleFlightSearch = (flightNumber: string) => {
        const url = `https://www.google.com/search?q=${encodeURIComponent(flightNumber + ' flight status')}`;
        const windowFeatures = 'width=800,height=600,scrollbars=yes,resizable=yes';
        window.open(url, 'flight-status-popup', windowFeatures);
    };
    
    const handleDelete = () => {
        if (window.confirm(`'${booking.guestName}'님의 예약 정보를 삭제하시겠습니까? (Eliminar reserva?)`)) {
            deleteBooking(booking.id);
        }
    };

    const handleCopyKakaoId = () => {
        if (!booking.kakaoId) return;
        const text = booking.kakaoId;

        const fallbackCopy = () => {
            const textArea = document.createElement("textarea");
            textArea.value = text;
            textArea.style.position = "fixed";
            textArea.style.left = "-9999px";
            textArea.style.top = "0";
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            try {
                document.execCommand('copy');
                setIdCopied(true);
                setTimeout(() => setIdCopied(false), 2000);
            } catch (err) {
                showToast('카카오톡 ID 복사에 실패했습니다.');
            }
            document.body.removeChild(textArea);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
             navigator.clipboard.writeText(text).then(() => {
                setIdCopied(true);
                setTimeout(() => setIdCopied(false), 2000);
            }).catch(err => {
                console.warn('Clipboard API failed, trying fallback', err);
                fallbackCopy();
            });
        } else {
            fallbackCopy();
        }
    };

    return (
        <div 
            onClick={onClick}
            className="bg-white p-3 rounded-lg shadow-sm border border-gray-200 flex flex-col justify-between h-full hover:shadow-md transition-shadow group relative cursor-pointer"
            title="클릭하여 주택 입실 명단으로 동기화"
        >
            <button 
                onClick={(e) => { e.stopPropagation(); handleDelete(); }}
                className="absolute top-2 right-2 text-gray-300 hover:text-red-500 p-1 rounded-full hover:bg-red-50 transition-colors z-10"
                title="삭제"
            >
                <TrashIcon className="w-3.5 h-3.5" />
            </button>

            <div className="mt-1 pr-6">
                <div className="flex justify-between items-start mb-2">
                    <div>
                        <p className="font-bold text-gray-800 text-sm leading-tight truncate">{booking.guestName}</p>
                        <p className="text-[10px] text-gray-500 mt-0.5">{booking.numberOfGuests}명</p>
                    </div>
                </div>
                
                <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-gray-600 bg-gray-50 p-1.5 rounded">
                        <CalendarIcon className="w-3 h-3 text-gray-400 shrink-0" />
                        <span className="font-medium tracking-tight whitespace-nowrap overflow-hidden text-ellipsis">
                            {booking.arrivalDate.slice(5).replace('-', '.')} ~ {booking.departureDate.slice(5).replace('-', '.')}
                        </span>
                    </div>

                    {booking.houseInfo ? (
                        <div className="flex items-center gap-1.5 text-xs text-gray-700 font-medium pl-0.5 bg-gray-50 p-1 rounded border border-gray-100 justify-between">
                            <div className="flex items-center gap-1.5 truncate">
                                <HomeModernIcon className="w-3 h-3 text-green-600 shrink-0" />
                                <span className="truncate">{streetLabel(booking.houseInfo.street)} {booking.houseInfo.number}호</span>
                            </div>
                            <button 
                                onClick={(e) => { e.stopPropagation(); onReassign(booking); }}
                                className="text-gray-400 hover:text-blue-600 p-0.5 rounded hover:bg-white transition-colors"
                                title="주택 변경"
                            >
                                <PencilIcon className="w-3 h-3" />
                            </button>
                        </div>
                    ) : (
                        <div className="text-xs text-red-400 pl-0.5">미배정</div>
                    )}
                </div>
            </div>
            
            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    {booking.flightNumber && (
                        <button 
                            onClick={(e) => { e.stopPropagation(); handleFlightSearch(booking.flightNumber!); }}
                            className="flex items-center gap-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 px-3 py-1.5 rounded-full text-[11px] font-bold transition-colors active:scale-95 border border-blue-100"
                            title="항공편 조회"
                        >
                            <PaperAirplaneIcon className="w-3 h-3 transform -rotate-45" />
                            <span>{booking.flightNumber}</span>
                        </button>
                    )}
                     {booking.flightTicketUrl && (
                        <a 
                            href={booking.flightTicketUrl} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            onClick={(e) => e.stopPropagation()} 
                            className="flex items-center gap-1.5 bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-800 px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors border border-gray-200"
                            title="항공권 보기"
                        >
                            <LinkIcon className="w-3 h-3" />
                            <span>티켓</span>
                        </a>
                    )}
                </div>

                <div className="flex items-center justify-between">
                    <button 
                        onClick={(e) => { e.stopPropagation(); handleCopyKakaoId(); }}
                        className={`text-[10px] font-bold px-2 py-1.5 rounded transition-colors w-full text-center border ${idCopied ? 'bg-green-100 text-green-700 border-green-200' : 'bg-yellow-50 text-yellow-800 hover:bg-yellow-100 border-yellow-100'}`}
                        title={booking.kakaoId}
                    >
                        {idCopied ? '복사됨 (Copiado)' : `KaTalk: ${booking.kakaoId}`}
                    </button>
                </div>
            </div>
        </div>
    );
};

export const ConfirmedBookingList: React.FC<{
    bookings: Booking[];
    houses: House[];
    reassignBooking: (bookingId: string, newHouseId: string) => Promise<void>;
    syncBookingToHouse: (bookingId: string) => void;
    deleteBooking: (id: string) => void;
    onBack: () => void;
}> = ({ bookings, houses, reassignBooking, syncBookingToHouse, onBack, deleteBooking }) => {
    const [bookingToReassign, setBookingToReassign] = useState<Booking | null>(null);

    const handleReassign = async (newHouseId: string) => {
        if (!bookingToReassign) return;
        try {
            await reassignBooking(bookingToReassign.id, newHouseId);
            setBookingToReassign(null);
        } catch (e) {
            console.error(e);
        }
    };
    
    // Group bookings by CreatedAt Date
    const groupedBookings = useMemo(() => {
        const confirmed = bookings.filter(b => b.status === 'confirmed');
        const groups: Record<string, Booking[]> = {};

        confirmed.forEach(booking => {
            let dateKey = '날짜 미상';
            if (booking.createdAt) {
                try {
                    const date = booking.createdAt.seconds 
                        ? new Date(booking.createdAt.seconds * 1000) 
                        : new Date(booking.createdAt);
                    
                    const year = date.getFullYear();
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const day = String(date.getDate()).padStart(2, '0');
                    dateKey = `${year}-${month}-${day}`;
                } catch {
                    // fallback
                }
            }
            if (!groups[dateKey]) {
                groups[dateKey] = [];
            }
            groups[dateKey].push(booking);
        });

        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate));
        });

        return groups;
    }, [bookings]);

    const sortedDates = Object.keys(groupedBookings).sort((a, b) => b.localeCompare(a));
    const totalConfirmed = bookings.filter(b => b.status === 'confirmed').length;

    const formatDateHeader = (dateStr: string) => {
        if (dateStr === '날짜 미상') return dateStr;
        const [year, month, day] = dateStr.split('-');
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        const weekDay = date.toLocaleDateString('ko-KR', { weekday: 'short' });
        return `${month}.${day} (${weekDay})`;
    };

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <header className="flex items-center gap-4 mb-4 px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 shrink-0 bg-gray-50 sticky top-0 z-20 pb-2">
                <button
                    onClick={onBack}
                    className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100"
                    aria-label="뒤로가기"
                >
                    <ArrowLeftIcon className="w-6 h-6" />
                </button>
                <div className="flex flex-col">
                    <h2 className="text-2xl font-bold text-gray-800">예약 확정 목록</h2>
                    <p className="text-xs text-gray-500">총 {totalConfirmed}건의 예약이 있습니다.</p>
                </div>
            </header>
            
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-6">
                {sortedDates.length > 0 ? (
                    <div className="space-y-8">
                        {sortedDates.map(dateKey => (
                            <div key={dateKey}>
                                <div className="flex items-center gap-2 mb-3 sticky top-0 bg-gray-50 z-10 py-1">
                                    <span className="text-sm font-extrabold text-gray-800 bg-gray-200 px-3 py-1 rounded-full shadow-sm">
                                        승인: {formatDateHeader(dateKey)}
                                    </span>
                                    <div className="h-px bg-gray-200 flex-1"></div>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                                    {groupedBookings[dateKey].map(booking => (
                                        <BookingCard 
                                            key={booking.id} 
                                            booking={booking} 
                                            deleteBooking={deleteBooking} 
                                            onReassign={setBookingToReassign}
                                            onClick={() => syncBookingToHouse(booking.id)}
                                        />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-20 bg-white rounded-xl shadow-sm border border-gray-200 border-dashed">
                        <p className="text-gray-400 mb-2">확정된 예약이 없습니다.</p>
                        <p className="text-xs text-gray-300">(Sin reservas confirmadas)</p>
                    </div>
                )}
            </div>

            {bookingToReassign && (
                <ReassignModal 
                    booking={bookingToReassign} 
                    houses={houses} 
                    onClose={() => setBookingToReassign(null)} 
                    onConfirm={handleReassign}
                />
            )}
        </div>
    );
};
