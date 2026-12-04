import React, { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { fetchBookingStatus, forgetMyBooking, getMyBookings, type BookingStatus, type MyBooking } from '../services/myBookings';
import { streetLabel } from '../services/streets';
import { useLang } from '../services/lang';

// 손님용: 내 예약 상태 확인 (이 기기에서 신청한 예약 + 예약 번호 직접 입력)

const Badge: React.FC<{ s?: BookingStatus | null }> = ({ s }) => {
    const { t } = useLang();
    if (!s) return <span className="text-xs text-gray-400">{t('확인 중…', 'Consultando…')}</span>;
    if (s.status === 'confirmed') return <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">✓ {t('예약 확정', 'Confirmada')}</span>;
    if (s.status === 'pending') return <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full">⏳ {t('확인 중 (접수됨)', 'Recibida, en revisión')}</span>;
    return <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">{t('찾을 수 없음', 'No encontrada')}</span>;
};

const houseText = (h?: string) => {
    if (!h) return '';
    const i = h.lastIndexOf(' ');
    return i > 0 ? `${streetLabel(h.slice(0, i))} ${h.slice(i + 1)}` : h;
};

const Card: React.FC<{ b: MyBooking; onForget?: () => void }> = ({ b, onForget }) => {
    const { t } = useLang();
    const [st, setSt] = useState<BookingStatus | null>(null);
    useEffect(() => {
        let alive = true;
        fetchBookingStatus(b.id).then(s => alive && setSt(s)).catch(() => alive && setSt({ status: 'missing' }));
        return () => { alive = false; };
    }, [b.id]);
    const arr = st?.arrivalDate || b.arrivalDate;
    const dep = st?.departureDate || b.departureDate;
    return (
        <div className="rounded-xl border border-gray-200 p-3">
            <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-gray-800 truncate">{b.guestName || t('예약', 'Reserva')}</p>
                <Badge s={st} />
            </div>
            <p className="text-sm text-gray-600 mt-1">📅 {arr} → {dep}</p>
            {st?.status === 'confirmed' && st.house && <p className="text-sm text-emerald-800 mt-1">🏠 {t('배정 숙소', 'Casa asignada')}: <b>{houseText(st.house)}</b></p>}
            {st?.status === 'pending' && <p className="text-xs text-gray-500 mt-1">{t('담당자가 확인 후 카카오톡으로 연락드립니다.', 'Le contactaremos por KakaoTalk tras revisarla.')}</p>}
            {st?.status === 'missing' && <p className="text-xs text-gray-500 mt-1">{t('예약 정보를 찾을 수 없습니다. 1:1 문의로 연락해 주세요.', 'No se encontró. Contáctenos por chat.')}</p>}
            <div className="flex items-center justify-between mt-2">
                <span className="text-[10px] text-gray-400 font-mono select-all">{b.id}</span>
                {onForget && <button onClick={onForget} className="text-[11px] text-gray-400 hover:text-rose-600">{t('목록에서 지우기', 'Quitar')}</button>}
            </div>
        </div>
    );
};

export const MyBookingStatus: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { t } = useLang();
    const [list, setList] = useState<MyBooking[]>(getMyBookings);
    const [code, setCode] = useState('');
    const [lookup, setLookup] = useState<MyBooking | null>(null);

    useEffect(() => {
        const h = () => setList(getMyBookings());
        window.addEventListener('neulbom:my-bookings', h);
        return () => window.removeEventListener('neulbom:my-bookings', h);
    }, []);
    useEffect(() => { if (isOpen) { setList(getMyBookings()); setLookup(null); setCode(''); } }, [isOpen]);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('내 예약 확인', 'Mi reserva')} size="md">
            <div className="space-y-4">
                {list.length > 0 ? (
                    <div className="space-y-2">
                        <p className="text-xs font-bold text-gray-500">{t('이 기기에서 신청한 예약', 'Reservas desde este dispositivo')}</p>
                        {list.map(b => <Card key={b.id} b={b} onForget={() => forgetMyBooking(b.id)} />)}
                    </div>
                ) : (
                    <p className="text-sm text-gray-500">{t('이 기기에서 신청한 예약이 없습니다. 예약 번호가 있으면 아래에 입력하세요.', 'No hay reservas en este dispositivo. Ingrese su número de reserva.')}</p>
                )}

                <form
                    onSubmit={e => { e.preventDefault(); if (code.trim()) setLookup({ id: code.trim() }); }}
                    className="pt-3 border-t border-gray-100"
                >
                    <label className="text-xs font-bold text-gray-500">{t('예약 번호로 찾기', 'Buscar por número')}</label>
                    <div className="flex gap-2 mt-1">
                        <input value={code} onChange={e => { setCode(e.target.value); setLookup(null); }} placeholder={t('예약 번호', 'Número de reserva')} className="flex-1 min-w-0 border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono" />
                        <button type="submit" className="shrink-0 bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold px-4 rounded-lg">{t('확인', 'Buscar')}</button>
                    </div>
                </form>
                {lookup && <Card key={lookup.id} b={lookup} />}
            </div>
        </Modal>
    );
};

export default MyBookingStatus;
