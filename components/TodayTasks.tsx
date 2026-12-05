import React, { useMemo, useState } from 'react';
import type { AdminView, Booking, House } from '../types';
import { streetLabel } from '../services/streets';
import { BellIcon, ChartIcon, LoginIcon, LogoutIcon, CalendarIcon } from './icons';
import { sendTestNotification } from '../services/bookingNotify';
import { showToast } from '../services/toast';
import { isCheckedInNow } from '../services/checkin';

// 관리자 첫 화면 맨 위: 오늘 할 일 한눈에 보기
// - 확인 안 한 예약 신청 / 오늘 입실 / 입실 처리 안 된 지난 입실 / 오늘 퇴실 / 내일 입실

const mexicoDate = (offsetDays = 0) => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(Date.now() + offsetDays * 86400000));

interface Row { houseId: string; guestId: string; name: string; people: number; house: string; checkedIn: boolean; flight?: string }

export const TodayTasks: React.FC<{
    houses: House[];
    bookings: Booking[];
    setAdminView: (v: AdminView) => void;
    checkInGuest: (houseId: string, guestId: string) => void | Promise<void>;
}> = ({ houses, bookings, setAdminView, checkInGuest }) => {
    const [busy, setBusy] = useState<string | null>(null);
    const today = mexicoDate();
    const tomorrow = mexicoDate(1);

    const data = useMemo(() => {
        const arrivals: Row[] = [], late: Row[] = [], departures: Row[] = [], tomorrowArr: Row[] = [];
        houses.forEach(h => h.guests.forEach(g => {
            const row: Row = {
                houseId: h.id, guestId: g.id, name: g.guestName || '(이름 없음)', people: Number(g.numberOfGuests) || 1,
                house: `${streetLabel(h.street)} ${h.number}`, checkedIn: !!isCheckedInNow(g), flight: g.flightNumber,
            };
            if (g.checkInDate === today) arrivals.push(row);
            else if (g.checkInDate && g.checkInDate < today && !isCheckedInNow(g) && (!g.checkOutDate || g.checkOutDate > today)) late.push(row);
            if (g.checkOutDate === today) departures.push(row);
            if (g.checkInDate === tomorrow) tomorrowArr.push(row);
        }));
        return { arrivals, late, departures, tomorrowArr, pending: bookings.filter(b => b.status === 'pending').length };
    }, [houses, bookings, today, tomorrow]);

    const doCheckIn = async (r: Row) => {
        setBusy(r.guestId);
        try { await checkInGuest(r.houseId, r.guestId); } finally { setBusy(null); }
    };

    const testNotify = async () => {
        const r = await sendTestNotification();
        if (r.ok) showToast('텔레그램으로 테스트 알림을 보냈습니다. ✅', 'success');
        else if (r.reason === 'not-configured') showToast('텔레그램 알림이 아직 설정되지 않았습니다. (봇 토큰·대화방 ID 필요)', 'error');
        else showToast(`알림 보내기 실패: ${r.reason || '알 수 없음'}`, 'error');
    };

    const allClear = !data.pending && !data.arrivals.length && !data.late.length && !data.departures.length;

    const List: React.FC<{ rows: Row[]; tone: string; action?: boolean }> = ({ rows, tone, action }) => (
        <ul className="divide-y divide-gray-100">
            {rows.map(r => (
                <li key={r.guestId} className="flex items-center gap-2 py-2">
                    <span className={`shrink-0 w-1.5 h-8 rounded-full ${tone}`} />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-gray-800 truncate">{r.name} <span className="font-normal text-gray-500">· {r.people}명</span></p>
                        <p className="text-xs text-gray-500 truncate">{r.house}{r.flight ? ` · ✈ ${r.flight}` : ''}</p>
                    </div>
                    {action && (r.checkedIn
                        ? <span className="shrink-0 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full">입실 완료</span>
                        : <button
                            onClick={() => doCheckIn(r)}
                            disabled={busy === r.guestId}
                            className="shrink-0 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-3 py-1.5 rounded-full"
                        >{busy === r.guestId ? '처리 중…' : '입실 처리'}</button>)}
                </li>
            ))}
        </ul>
    );

    return (
        <div className="bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-4 pb-3">
                <div>
                    <h3 className="text-lg font-bold text-gray-800">오늘 할 일 <span className="text-sm font-normal text-gray-400">(Tareas de hoy)</span></h3>
                    <p className="text-xs text-gray-500">{today.slice(5).replace('-', '월 ')}일 · 몬테레이 기준</p>
                </div>
                <button onClick={() => setAdminView('stats')} className="flex items-center gap-1.5 text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-full">
                    <ChartIcon className="w-4 h-4" /> 월별 통계
                </button>
            </div>

            {/* 숫자 요약 */}
            <div className="grid grid-cols-4 border-y border-gray-100 text-center">
                <button onClick={() => setAdminView('pendingList')} className={`py-3 hover:bg-gray-50 ${data.pending ? 'bg-rose-50' : ''}`}>
                    <p className={`text-2xl font-black ${data.pending ? 'text-rose-600' : 'text-gray-300'}`}>{data.pending}</p>
                    <p className="text-[11px] font-bold text-gray-500 flex items-center justify-center gap-1"><BellIcon className="w-3 h-3" />새 예약</p>
                </button>
                <div className="py-3">
                    <p className={`text-2xl font-black ${data.arrivals.length + data.late.length ? 'text-emerald-600' : 'text-gray-300'}`}>{data.arrivals.length + data.late.length}</p>
                    <p className="text-[11px] font-bold text-gray-500 flex items-center justify-center gap-1"><LoginIcon className="w-3 h-3" />입실</p>
                </div>
                <div className="py-3">
                    <p className={`text-2xl font-black ${data.departures.length ? 'text-orange-500' : 'text-gray-300'}`}>{data.departures.length}</p>
                    <p className="text-[11px] font-bold text-gray-500 flex items-center justify-center gap-1"><LogoutIcon className="w-3 h-3" />퇴실</p>
                </div>
                <div className="py-3">
                    <p className={`text-2xl font-black ${data.tomorrowArr.length ? 'text-sky-600' : 'text-gray-300'}`}>{data.tomorrowArr.length}</p>
                    <p className="text-[11px] font-bold text-gray-500 flex items-center justify-center gap-1"><CalendarIcon className="w-3 h-3" />내일 입실</p>
                </div>
            </div>

            <div className="px-5 py-3 space-y-3">
                {allClear && <p className="text-sm text-gray-500 py-2 text-center">오늘 처리할 일이 없습니다 🙂</p>}
                {data.pending > 0 && (
                    <button onClick={() => setAdminView('pendingList')} className="w-full flex items-center justify-between bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl px-4 py-3 text-sm font-bold">
                        <span>확인 안 한 예약 신청 {data.pending}건</span><span>확인하기 ›</span>
                    </button>
                )}
                {data.late.length > 0 && (
                    <div>
                        <p className="text-xs font-bold text-amber-700 mb-1">⚠ 입실일이 지났는데 입실 처리 안 됨</p>
                        <List rows={data.late} tone="bg-amber-400" action />
                    </div>
                )}
                {data.arrivals.length > 0 && (
                    <div>
                        <p className="text-xs font-bold text-emerald-700 mb-1">오늘 입실</p>
                        <List rows={data.arrivals} tone="bg-emerald-400" action />
                    </div>
                )}
                {data.departures.length > 0 && (
                    <div>
                        <p className="text-xs font-bold text-orange-600 mb-1">오늘 퇴실 (출국)</p>
                        <List rows={data.departures} tone="bg-orange-400" />
                    </div>
                )}
                {data.tomorrowArr.length > 0 && (
                    <details className="group">
                        <summary className="text-xs font-bold text-sky-700 cursor-pointer select-none">내일 입실 {data.tomorrowArr.length}팀 보기</summary>
                        <List rows={data.tomorrowArr} tone="bg-sky-300" />
                    </details>
                )}
            </div>
            <div className="px-5 pb-3 -mt-1 text-right">
                <button onClick={testNotify} className="text-[11px] text-gray-400 hover:text-gray-700 underline-offset-2 hover:underline">🔔 새 예약 텔레그램 알림 테스트</button>
            </div>
        </div>
    );
};

export default TodayTasks;
