import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from './firebase';

// 식사 예약 · 단체 예약 (손님 신청 → 관리자 확인)
// 저장 위치: Firestore 'reservations' (손님은 새 신청 '만들기'만 가능, 읽기·수정은 관리자만 — firestore.rules)

export type ReservationKind = 'meal' | 'group';
export type MealType = 'breakfast' | 'dinner' | 'special';
export type GroupType = 'stay' | 'meal' | 'both';
export type ReservationStatus = 'pending' | 'confirmed' | 'cancelled';

export interface ReservationInput {
    kind: ReservationKind;
    name: string;
    phone: string;
    kakaoId?: string;
    people: number;
    date: string;            // YYYY-MM-DD (식사 날짜 · 단체 시작일)
    endDate?: string;        // 단체 숙박 마지막 날
    meal?: MealType;         // 식사 예약
    staying?: boolean;       // 식사 예약: 늘봄 숙박 손님인지
    groupType?: GroupType;   // 단체 예약
    company?: string;
    email?: string;
    meals?: MealType[];      // 단체 숙박 때 함께 원하는 식사
    invoice?: boolean;       // 인보이스(CFDI) 필요
    note?: string;
    lang?: string;
}

export interface Reservation extends ReservationInput {
    id: string;
    status: ReservationStatus;
    createdAt?: { toDate?: () => Date } | null;
}

export const MEAL_INFO: Record<MealType, { ko: string; es: string; time: string; price: number }> = {
    breakfast: { ko: '조식', es: 'Desayuno', time: '06:00–08:00', price: 150 },
    dinner: { ko: '석식', es: 'Cena', time: '18:00–20:30', price: 250 },
    special: { ko: '토요일 특식', es: 'Especial sábado', time: '18:00–20:30', price: 350 },
};

export const GROUP_INFO: Record<GroupType, { ko: string; es: string; icon: string }> = {
    stay: { ko: '단체 숙박', es: 'Hospedaje grupal', icon: '🏠' },
    meal: { ko: '단체 식사·회식', es: 'Comida grupal', icon: '🍽' },
    both: { ko: '숙박 + 식사', es: 'Hospedaje + comida', icon: '✨' },
};

/** 몬테레이 기준 오늘 (YYYY-MM-DD) */
export const mtyToday = () =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export const isSaturday = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map(Number);
    return !!y && new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 6;
};

/** 손님에게 보여 줄 짧은 접수 번호 */
export const shortCode = (id: string) => id.slice(0, 6).toUpperCase();

const NOTIFY_URL = 'https://neulbom-news.neulbom001.workers.dev/notify';

export const submitReservation = async (input: ReservationInput): Promise<string> => {
    if (!auth.currentUser) await signInAnonymously(auth);
    // 빈 값은 저장하지 않음 (보안 규칙이 허용한 칸만)
    const data: Record<string, unknown> = {};
    Object.entries(input).forEach(([k, v]) => {
        if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) return;
        data[k] = typeof v === 'string' ? v.trim() : v;
    });
    const ref = await addDoc(collection(db, 'reservations'), { ...data, status: 'pending', createdAt: serverTimestamp() });
    // 관리자 텔레그램 알림 (실패해도 신청에는 영향 없음)
    try {
        fetch(NOTIFY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...data, kind: input.kind, code: shortCode(ref.id) }),
            keepalive: true,
        }).catch(() => { /* noop */ });
    } catch { /* noop */ }
    return ref.id;
};

// ───────── 관리자 ─────────

/** 관리자만: 식사·단체 예약 목록 (최신순, 실시간) */
export const useReservations = (enabled: boolean) => {
    const [list, setList] = useState<Reservation[]>([]);
    useEffect(() => {
        if (!enabled) { setList([]); return; }
        const q = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'));
        return onSnapshot(q, snap => setList(snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Reservation, 'id'>) }))), () => setList([]));
    }, [enabled]);
    return list;
};

export const setReservationStatus = (id: string, status: ReservationStatus) =>
    updateDoc(doc(db, 'reservations', id), { status });

export const deleteReservation = (id: string) => deleteDoc(doc(db, 'reservations', id));
