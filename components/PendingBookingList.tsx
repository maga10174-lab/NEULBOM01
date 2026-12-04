
import React, { useState, useMemo } from 'react';
import type { Booking } from '../types';
import { ArrowLeftIcon, CheckCircleIcon, PaperAirplaneIcon, TrashIcon, CalendarIcon, UserIcon } from './icons';
import { Modal } from './Modal';
import { showToast } from '../services/toast';

const PendingBookingCard: React.FC<{
    booking: Booking;
    onAssign: (booking: Booking) => void;
    onDelete: (booking: Booking) => void;
}> = ({ booking, onAssign, onDelete }) => {
    const [idCopied, setIdCopied] = useState(false);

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
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-col h-full hover:shadow-md transition-shadow relative group">
            <div className="absolute top-3 right-3 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                 <button 
                    onClick={() => onAssign(booking)} 
                    className="text-green-600 hover:bg-green-100 p-1.5 rounded-full transition-colors bg-green-50 sm:bg-transparent" 
                    title="배정 (Asignar)"
                >
                    <CheckCircleIcon className="w-5 h-5"/>
                </button>
                 <button 
                    onClick={() => onDelete(booking)} 
                    className="text-red-500 hover:bg-red-100 p-1.5 rounded-full transition-colors bg-red-50 sm:bg-transparent" 
                    title="삭제 (Eliminar)"
                >
                    <TrashIcon className="w-5 h-5"/>
                </button>
            </div>

            <div className="mb-3 pr-14">
                <h3 className="font-bold text-lg text-gray-800 leading-tight truncate" title={booking.guestName}>{booking.guestName}</h3>
                <div className="flex items-center gap-1 text-sm text-gray-500 mt-0.5">
                    <UserIcon className="w-3.5 h-3.5"/>
                    <span>{booking.numberOfGuests}명 (Personas)</span>
                </div>
            </div>

            <div className="space-y-2 text-sm flex-1">
                <div className="flex items-start gap-2 bg-gray-50 p-2 rounded-lg border border-gray-100">
                    <CalendarIcon className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                        <span className="block font-semibold text-gray-700 truncate">{booking.arrivalDate} (IN)</span>
                        <span className="block text-gray-500 text-xs truncate">{booking.departureDate} (OUT)</span>
                    </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                    <span className="text-gray-400 text-xs font-bold w-10 shrink-0">Kakao</span>
                    <button 
                        onClick={handleCopyKakaoId} 
                        className="text-primary-600 font-medium hover:underline truncate text-left flex-1 bg-yellow-50 px-1.5 py-0.5 rounded border border-yellow-100"
                        title="클릭하여 복사"
                    >
                        {booking.kakaoId}
                    </button>
                    {idCopied && <span className="text-[10px] text-green-600 font-bold shrink-0 animate-fade-in-up">V</span>}
                </div>
                
                {booking.phoneNumber && (
                    <div className="flex items-center gap-2">
                        <span className="text-gray-400 text-xs font-bold w-10 shrink-0">Tel</span>
                        <span className="text-gray-600 truncate text-xs">{booking.phoneNumber}</span>
                    </div>
                )}

                {booking.flightNumber && (
                    <div className="flex items-center gap-2">
                        <span className="text-gray-400 text-xs font-bold w-10 shrink-0">Flight</span>
                        <a 
                            href={`https://www.google.com/search?q=${encodeURIComponent(booking.flightNumber + ' flight status')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-1 truncate bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100"
                        >
                            {booking.flightNumber}
                            <PaperAirplaneIcon className="w-3 h-3 transform -rotate-45" />
                        </a>
                    </div>
                )}
            </div>
            
            {booking.flightTicketName && (
                <div className="mt-3 pt-2 border-t border-gray-100 text-xs text-gray-400 flex items-center gap-1">
                    <span className="bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200">티켓</span>
                    <span className="truncate flex-1">{booking.flightTicketName}</span>
                </div>
            )}
        </div>
    );
};

export const PendingBookingList: React.FC<{
    bookings: Booking[];
    onAssign: (booking: Booking) => void;
    onDelete: (id: string) => void | Promise<void>;
    onBack: () => void;
}> = ({ bookings, onAssign, onDelete, onBack }) => {
    // 삭제 전 확인용: 삭제할 예약을 담아 두고 모달에서 한 번 더 확인
    const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const handleConfirmDelete = async () => {
        if (!bookingToDelete) return;
        setIsDeleting(true);
        try {
            await onDelete(bookingToDelete.id);
        } finally {
            setIsDeleting(false);
            setBookingToDelete(null);
        }
    };

    // Grouping Logic by Arrival Date
    const groupedBookings = useMemo(() => {
        const groups: Record<string, Booking[]> = {};
        bookings.forEach(booking => {
            // Default group if date is missing
            const date = booking.arrivalDate || '날짜 미상 (Fecha Desconocida)';
            if (!groups[date]) {
                groups[date] = [];
            }
            groups[date].push(booking);
        });
        return groups;
    }, [bookings]);

    // Sort dates (Ascending)
    const sortedDates = Object.keys(groupedBookings).sort();

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <header className="flex items-center gap-4 mb-4 px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 bg-white border-b border-gray-200 sticky top-0 z-20 pb-4 shadow-sm shrink-0">
                <button
                    onClick={onBack}
                    className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100 transition-colors"
                    aria-label="뒤로가기"
                >
                    <ArrowLeftIcon className="w-6 h-6" />
                </button>
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">신규 예약 요청 (Solicitudes)</h2>
                    <p className="text-sm text-gray-500">날짜별 예약 대기 목록입니다. ({bookings.length}건)</p>
                </div>
            </header>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-10 custom-scrollbar">
                {sortedDates.length > 0 ? (
                    <div className="space-y-8 py-4">
                        {sortedDates.map(date => (
                            <div key={date} className="animate-fade-in-up">
                                <div className="flex items-center gap-3 mb-3 sticky top-0 z-10">
                                    <span className="bg-gray-800 text-white px-4 py-1.5 rounded-full text-sm font-bold shadow-sm border border-gray-700 flex items-center gap-2">
                                        <CalendarIcon className="w-4 h-4"/>
                                        입국: {date}
                                    </span>
                                    <div className="h-px bg-gray-300 flex-1"></div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                                    {groupedBookings[date].map(booking => (
                                        <PendingBookingCard 
                                            key={booking.id} 
                                            booking={booking} 
                                            onAssign={onAssign} 
                                            onDelete={setBookingToDelete} 
                                        />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400 pb-20">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                            <CheckCircleIcon className="w-8 h-8 text-gray-300" />
                        </div>
                        <p className="text-lg font-medium text-gray-500">새로운 예약 요청이 없습니다.</p>
                        <p className="text-sm text-gray-400">(No hay nuevas solicitudes)</p>
                    </div>
                )}
            </div>
            <Modal
                isOpen={!!bookingToDelete}
                onClose={() => { if (!isDeleting) setBookingToDelete(null); }}
                title="예약 삭제 (Eliminar reserva)"
                size="sm"
            >
                {bookingToDelete && (
                    <div className="space-y-4">
                        <p className="text-gray-700">
                            <span className="font-bold">{bookingToDelete.guestName}</span>님의 예약 요청을 삭제하시겠습니까?
                        </p>
                        <p className="text-sm text-gray-500">
                            {bookingToDelete.arrivalDate} ~ {bookingToDelete.departureDate}
                            <br />
                            삭제하면 되돌릴 수 없으며, 첨부된 항공권 파일도 함께 삭제됩니다.
                        </p>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setBookingToDelete(null)}
                                disabled={isDeleting}
                                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                            >
                                취소 (Cancelar)
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmDelete}
                                disabled={isDeleting}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 disabled:bg-gray-400"
                            >
                                {isDeleting ? '삭제 중...' : '삭제 (Eliminar)'}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};
