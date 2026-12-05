import React, { useMemo, useState } from 'react';
import { ArrowLeftIcon } from './icons';
import {
    GROUP_INFO, MEAL_INFO, deleteReservation, setReservationStatus, shortCode,
    type Reservation, type ReservationKind, type ReservationStatus,
} from '../services/reservations';
import { showToast } from '../services/toast';

// 관리자: 식사 예약 · 단체 예약 신청 목록 (확정 / 취소 / 삭제, 전화·WhatsApp 바로 연결)

const STATUS: Record<ReservationStatus, { label: string; cls: string }> = {
    pending: { label: '⏳ 새 신청', cls: 'bg-amber-100 text-amber-800' },
    confirmed: { label: '✓ 확정', cls: 'bg-emerald-100 text-emerald-800' },
    cancelled: { label: '취소', cls: 'bg-gray-200 text-gray-600' },
};

const fmtDate = (ymd?: string) => {
    if (!ymd) return '';
    const [y, m, d] = ymd.split('-').map(Number);
    const wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    return `${m}/${d}(${wd})`;
};
const fmtCreated = (r: Reservation) => {
    const d = r.createdAt?.toDate?.();
    return d ? d.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
};
const waLink = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    return digits.length >= 10 ? `https://wa.me/${digits.length === 10 ? '52' + digits : digits}` : '';
};

const Card: React.FC<{ r: Reservation }> = ({ r }) => {
    const [busy, setBusy] = useState(false);
    const act = async (fn: () => Promise<void>, msg: string) => {
        setBusy(true);
        try { await fn(); showToast(msg); } catch (e: any) { showToast('처리하지 못했습니다: ' + (e?.message || '')); } finally { setBusy(false); }
    };
    const wa = waLink(r.phone);
    const title = r.kind === 'meal'
        ? `🍚 ${MEAL_INFO[r.meal || 'dinner'].ko} · ${r.people}명`
        : `${GROUP_INFO[r.groupType || 'stay'].icon} ${GROUP_INFO[r.groupType || 'stay'].ko} · ${r.people}명`;
    const total = r.kind === 'meal' ? MEAL_INFO[r.meal || 'dinner'].price * r.people : 0;
    return (
        <div className={`rounded-2xl bg-white ring-1 ring-black/5 shadow-sm p-4 ${r.status === 'cancelled' ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="font-black text-gray-900">{title}</p>
                    <p className="text-sm text-gray-700 mt-0.5">
                        📅 <b>{fmtDate(r.date)}</b>{r.endDate ? ` → ${fmtDate(r.endDate)}` : ''}
                        {total > 0 && <span className="ml-2 text-orange-600 font-bold">${total.toLocaleString()}</span>}
                    </p>
                </div>
                <span className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-full ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
            </div>
            <div className="mt-2 text-sm text-gray-700 space-y-0.5">
                <p>👤 <b>{r.name}</b>{r.company ? ` · ${r.company}` : ''}{r.staying ? ' · 숙박 손님' : ''}</p>
                <p>📞 {r.phone}{r.kakaoId ? ` · 💬 ${r.kakaoId}` : ''}{r.email ? ` · ✉️ ${r.email}` : ''}</p>
                {r.meals?.length ? <p>🍽 식사: {r.meals.map(m => MEAL_INFO[m].ko).join(', ')}</p> : null}
                {r.invoice && <p>🧾 인보이스(CFDI) 필요</p>}
                {r.note && <p className="rounded-lg bg-gray-50 px-2 py-1.5 text-gray-800 whitespace-pre-wrap">📝 {r.note}</p>}
                <p className="text-[11px] text-gray-400">접수 {shortCode(r.id)} · {fmtCreated(r)}{r.lang === 'es' ? ' · 스페인어' : ''}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
                <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`} className="px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm font-bold">📞 전화</a>
                {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded-lg bg-green-100 hover:bg-green-200 text-green-800 text-sm font-bold">WhatsApp</a>}
                <span className="flex-1" />
                {r.status !== 'confirmed' && (
                    <button disabled={busy} onClick={() => act(() => setReservationStatus(r.id, 'confirmed'), '확정했습니다')} className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-50">✓ 확정</button>
                )}
                {r.status !== 'cancelled' && (
                    <button disabled={busy} onClick={() => act(() => setReservationStatus(r.id, 'cancelled'), '취소로 바꿨습니다')} className="px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-bold disabled:opacity-50">취소</button>
                )}
                {r.status === 'cancelled' && (
                    <button disabled={busy} onClick={() => { if (confirm('이 신청을 완전히 삭제할까요? 되돌릴 수 없습니다.')) act(() => deleteReservation(r.id), '삭제했습니다'); }} className="px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold disabled:opacity-50">삭제</button>
                )}
            </div>
        </div>
    );
};

export const ReservationRequests: React.FC<{ reservations: Reservation[]; onBack: () => void }> = ({ reservations, onBack }) => {
    const [tab, setTab] = useState<ReservationKind | 'all'>('all');
    const [showDone, setShowDone] = useState(false);
    const list = useMemo(() => reservations
        .filter(r => tab === 'all' || r.kind === tab)
        .filter(r => showDone || r.status !== 'cancelled'), [reservations, tab, showDone]);
    const pending = (k?: ReservationKind) => reservations.filter(r => r.status === 'pending' && (!k || r.kind === k)).length;
    const tabs: { key: ReservationKind | 'all'; label: string; n: number }[] = [
        { key: 'all', label: '전체', n: pending() },
        { key: 'meal', label: '🍚 식사 예약', n: pending('meal') },
        { key: 'group', label: '👥 단체 예약', n: pending('group') },
    ];
    return (
        <div className="flex flex-col h-full bg-gray-50">
            <header className="flex items-center gap-3 px-4 sm:px-6 pt-4 sm:pt-6 shrink-0">
                <button onClick={onBack} className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100"><ArrowLeftIcon className="w-6 h-6" /></button>
                <h2 className="text-2xl font-bold text-gray-800">식사 · 단체 예약</h2>
            </header>
            <div className="px-4 sm:px-6 mt-3 flex flex-wrap items-center gap-2 shrink-0">
                {tabs.map(x => (
                    <button key={x.key} onClick={() => setTab(x.key)} className={`px-3.5 py-1.5 rounded-full text-sm font-bold ${tab === x.key ? 'bg-gray-900 text-white' : 'bg-white ring-1 ring-gray-200 text-gray-700'}`}>
                        {x.label}{x.n > 0 && <span className="ml-1.5 rounded-full bg-rose-500 text-white text-[11px] px-1.5">{x.n}</span>}
                    </button>
                ))}
                <label className="ml-auto flex items-center gap-1.5 text-sm text-gray-600"><input type="checkbox" checked={showDone} onChange={e => setShowDone(e.target.checked)} />취소된 것도 보기</label>
            </div>
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 pb-24">
                {list.length === 0
                    ? <p className="py-20 text-center text-gray-400">들어온 신청이 없습니다.</p>
                    : <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{list.map(r => <Card key={r.id} r={r} />)}</div>}
            </div>
        </div>
    );
};

export default ReservationRequests;
