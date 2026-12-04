import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';

// 손님이 이 기기에서 신청한 예약 번호를 기억 (예약 상태 확인용)
const KEY = 'neulbom_my_bookings_v1';

export interface MyBooking { id: string; guestName?: string; arrivalDate?: string; departureDate?: string; savedAt?: number }
export interface BookingStatus { status: 'pending' | 'confirmed' | 'missing'; arrivalDate?: string; departureDate?: string; house?: string }

export const getMyBookings = (): MyBooking[] => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
};

export const rememberMyBooking = (b: MyBooking) => {
    try {
        const list = getMyBookings().filter(x => x.id !== b.id);
        list.unshift({ ...b, savedAt: Date.now() });
        localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)));
        window.dispatchEvent(new Event('neulbom:my-bookings'));
    } catch { /* 저장 공간 없음 */ }
};

export const forgetMyBooking = (id: string) => {
    try {
        localStorage.setItem(KEY, JSON.stringify(getMyBookings().filter(x => x.id !== id)));
        window.dispatchEvent(new Event('neulbom:my-bookings'));
    } catch { /* noop */ }
};

export const fetchBookingStatus = async (id: string): Promise<BookingStatus> => {
    const clean = id.trim();
    if (!/^[A-Za-z0-9]{10,40}$/.test(clean)) return { status: 'missing' };
    const snap = await getDoc(doc(db, 'booking_status', clean));
    if (!snap.exists()) return { status: 'missing' };
    const d = snap.data() as any;
    return { status: d.status === 'confirmed' ? 'confirmed' : 'pending', arrivalDate: d.arrivalDate, departureDate: d.departureDate, house: d.house };
};
