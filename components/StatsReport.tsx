import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import type { Booking, House, StayRecord } from '../types';
import { ArrowLeftIcon } from './icons';

// 월별 통계 (Estadísticas)
// - 객실 가동률: 그 달 주택-박(밤) 중 손님이 있던 박의 비율 (게스트하우스 / 에어비앤비)
// - 손님 수: 그 달 입실한 인원
// - 매출: 저장된 인보이스 합계 (멕시코 페소 환산)
// 데이터는 읽기만 합니다.

const DAY = 86400000;
const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}/.test(s);
const toTime = (s: string) => Date.parse(s.slice(0, 10) + 'T00:00:00Z');
const ymOf = (s: string) => s.slice(0, 7);
const daysIn = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const houseKey = (street?: string, num?: string) => `${(street || '').trim().toLowerCase()}-${(num || '').trim()}`;
const fmt = (n: number) => Math.round(n).toLocaleString('ko-KR');
const MONTH_KO = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

interface Stay { house: string; checkIn: string; checkOut: string; people: number; name: string }
interface MonthRow {
    ym: string;
    ghRate: number; abRate: number; totalRate: number;
    people: number; arrivals: number;
    revenueMXN: number; invoiceCount: number;
}

const lastMonths = (n: number, endYm: string) => {
    const [y, m] = endYm.split('-').map(Number);
    const out: string[] = [];
    for (let i = n - 1; i >= 0; i--) {
        const d = new Date(Date.UTC(y, m - 1 - i, 1));
        out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    }
    return out;
};

// 인보이스 합계를 페소로 환산 (USD는 환율, KRW는 페소→원 환율로 나눔)
const invoiceToMXN = (inv: any): number => {
    const total = Number(inv.totalAmount) || 0;
    const code = inv.currencyCode || inv.currencyMode || 'MXN';
    if (code === 'USD') return total * (Number(inv.exchangeRate) || 0);
    if (code === 'KRW') { const r = Number(inv.krwMxnRate) || 0; return r > 0 ? total / r : 0; }
    return total;
};

const Bar: React.FC<{ value: number; max: number; color: string; label: string }> = ({ value, max, color, label }) => (
    <div className="flex flex-col items-center gap-1 flex-1 min-w-0 w-full">
        <span className="text-[10px] font-bold text-gray-600 tabular-nums">{label}</span>
        <div className="w-full h-28 bg-gray-100 rounded-md flex items-end overflow-hidden">
            <div className="w-full rounded-md transition-all duration-500" style={{ height: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%`, background: color }} />
        </div>
    </div>
);

export const StatsReport: React.FC<{
    houses: House[];
    stayHistory: StayRecord[];
    bookings: Booking[];
    onBack: () => void;
}> = ({ houses, stayHistory, onBack }) => {
    const [invoices, setInvoices] = useState<any[] | null>(null);
    const [invoiceError, setInvoiceError] = useState(false);
    const [range, setRange] = useState<6 | 12>(12);

    useEffect(() => {
        getDocs(collection(db, 'invoices'))
            .then(snap => setInvoices(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
            .catch(() => { setInvoices([]); setInvoiceError(true); });
    }, []);

    const todayStr = today();
    const months = useMemo(() => lastMonths(range, ymOf(todayStr)), [range, todayStr]);

    const { rows, ghCount, abCount } = useMemo(() => {
        const typeOf = new Map<string, 'guesthouse' | 'airbnb'>();
        houses.forEach(h => typeOf.set(houseKey(h.street, h.number), h.houseType === 'airbnb' ? 'airbnb' : 'guesthouse'));
        const ghCount = houses.filter(h => h.houseType !== 'airbnb').length;
        const abCount = houses.length - ghCount;

        // 숙박 모으기 (퇴실 이력 + 현재 배정), 같은 손님·같은 입실일·같은 집은 한 번만
        const stays = new Map<string, Stay>();
        const add = (s: Stay) => {
            if (!isDate(s.checkIn) || !s.house) return;
            stays.set(`${s.name.replace(/\s+/g, '').toLowerCase()}|${s.checkIn}|${s.house}`, s);
        };
        stayHistory.forEach(h => add({ house: houseKey(h.houseStreet, h.houseNumber), checkIn: h.checkInDate, checkOut: h.checkOutDate, people: Number(h.numberOfGuests) || 1, name: h.guestName || '' }));
        houses.forEach(h => h.guests.forEach(g => add({ house: houseKey(h.street, h.number), checkIn: g.checkInDate, checkOut: g.checkOutDate, people: Number(g.numberOfGuests) || 1, name: g.guestName || '' })));

        // 주택-박 (같은 집 같은 날 여러 팀이어도 1박)
        const nights = new Set<string>();
        const arrivals: Record<string, number> = {};
        const people: Record<string, number> = {};
        stays.forEach(s => {
            const ym = ymOf(s.checkIn);
            arrivals[ym] = (arrivals[ym] || 0) + 1;
            people[ym] = (people[ym] || 0) + s.people;
            const start = toTime(s.checkIn);
            const end = isDate(s.checkOut) ? toTime(s.checkOut) : toTime(todayStr) + DAY;
            for (let t = start, i = 0; t < end && i < 400; t += DAY, i++) {
                nights.add(`${s.house}|${new Date(t).toISOString().slice(0, 10)}`);
            }
        });
        const occ: Record<string, { gh: number; ab: number }> = {};
        nights.forEach(k => {
            const [house, date] = k.split('|');
            const t = typeOf.get(house);
            if (!t) return; // 지금 없는(숨긴) 주택은 제외
            const ym = ymOf(date);
            occ[ym] = occ[ym] || { gh: 0, ab: 0 };
            if (t === 'airbnb') occ[ym].ab++; else occ[ym].gh++;
        });

        const rev: Record<string, { sum: number; n: number }> = {};
        (invoices || []).forEach(inv => {
            if (!isDate(inv.date)) return;
            const ym = ymOf(inv.date);
            rev[ym] = rev[ym] || { sum: 0, n: 0 };
            rev[ym].sum += invoiceToMXN(inv);
            rev[ym].n++;
        });

        const rows: MonthRow[] = months.map(ym => {
            const d = daysIn(ym);
            const o = occ[ym] || { gh: 0, ab: 0 };
            return {
                ym,
                ghRate: ghCount ? o.gh / (ghCount * d) : 0,
                abRate: abCount ? o.ab / (abCount * d) : 0,
                totalRate: houses.length ? (o.gh + o.ab) / (houses.length * d) : 0,
                people: people[ym] || 0,
                arrivals: arrivals[ym] || 0,
                revenueMXN: rev[ym]?.sum || 0,
                invoiceCount: rev[ym]?.n || 0,
            };
        });
        return { rows, ghCount, abCount };
    }, [houses, stayHistory, invoices, months, todayStr]);

    const cur = rows[rows.length - 1];
    const prev = rows[rows.length - 2];
    const maxRev = Math.max(...rows.map(r => r.revenueMXN), 1);
    const maxPeople = Math.max(...rows.map(r => r.people), 1);
    const pct = (r: number) => `${Math.round(r * 100)}%`;
    const diff = (a: number, b: number, isRate = false) => {
        if (!prev) return null;
        const d = isRate ? Math.round((a - b) * 100) : Math.round(a - b);
        if (d === 0) return <span className="text-gray-400">지난달과 같음</span>;
        return <span className={d > 0 ? 'text-emerald-600' : 'text-rose-600'}>지난달보다 {d > 0 ? '▲' : '▼'} {Math.abs(d).toLocaleString('ko-KR')}{isRate ? '%p' : ''}</span>;
    };
    const monthLabel = (ym: string) => MONTH_KO[Number(ym.slice(5)) - 1];

    return (
        <div className="w-full space-y-4 animate-fade-in-up-fast">
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <button onClick={onBack} className="p-2 rounded-full bg-white shadow hover:bg-gray-50" aria-label="뒤로"><ArrowLeftIcon className="w-5 h-5" /></button>
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold text-gray-800">월별 통계</h2>
                        <p className="text-xs text-gray-500">Estadísticas mensuales · 가동률 · 손님 · 매출</p>
                    </div>
                </div>
                <div className="flex bg-white rounded-full shadow p-1 text-xs font-bold">
                    {([6, 12] as const).map(n => (
                        <button key={n} onClick={() => setRange(n)} className={`px-3 py-1.5 rounded-full ${range === n ? 'bg-gray-900 text-white' : 'text-gray-500'}`}>{n}개월</button>
                    ))}
                </div>
            </div>

            {/* 이번 달 요약 */}
            {cur && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white rounded-2xl shadow p-4">
                        <p className="text-xs font-bold text-emerald-700">게스트하우스 가동률 · {monthLabel(cur.ym)}</p>
                        <p className="text-3xl font-black text-gray-900 mt-1">{pct(cur.ghRate)}</p>
                        <p className="text-[11px] mt-1">{diff(cur.ghRate, prev?.ghRate ?? 0, true)}</p>
                    </div>
                    <div className="bg-white rounded-2xl shadow p-4">
                        <p className="text-xs font-bold text-violet-700">에어비앤비 가동률 · {monthLabel(cur.ym)}</p>
                        <p className="text-3xl font-black text-gray-900 mt-1">{abCount ? pct(cur.abRate) : '-'}</p>
                        <p className="text-[11px] mt-1">{abCount ? diff(cur.abRate, prev?.abRate ?? 0, true) : <span className="text-gray-400">에어비앤비 없음</span>}</p>
                    </div>
                    <div className="bg-white rounded-2xl shadow p-4">
                        <p className="text-xs font-bold text-sky-700">입실 손님 · {monthLabel(cur.ym)}</p>
                        <p className="text-3xl font-black text-gray-900 mt-1">{cur.people}<span className="text-base font-bold text-gray-500">명</span></p>
                        <p className="text-[11px] mt-1">{diff(cur.people, prev?.people ?? 0)}</p>
                    </div>
                    <div className="bg-white rounded-2xl shadow p-4">
                        <p className="text-xs font-bold text-amber-700">인보이스 매출 · {monthLabel(cur.ym)}</p>
                        <p className="text-3xl font-black text-gray-900 mt-1">{invoices === null ? '…' : <>${fmt(cur.revenueMXN)}</>}<span className="text-sm font-bold text-gray-500"> MXN</span></p>
                        <p className="text-[11px] mt-1">{invoices === null ? <span className="text-gray-400">불러오는 중</span> : diff(cur.revenueMXN, prev?.revenueMXN ?? 0)}</p>
                    </div>
                </div>
            )}

            {/* 가동률 그래프 */}
            <div className="bg-white rounded-2xl shadow p-4">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-gray-800">객실 가동률 <span className="text-xs font-normal text-gray-400">(Ocupación)</span></h3>
                    <div className="flex gap-3 text-[11px] text-gray-500">
                        <span className="flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-emerald-500" />게스트하우스 {ghCount}채</span>
                        {abCount > 0 && <span className="flex items-center gap-1"><i className="w-3 h-3 rounded-sm bg-violet-500" />에어비앤비 {abCount}채</span>}
                    </div>
                </div>
                <div className="flex gap-1.5 sm:gap-3 items-end">
                    {rows.map(r => (
                        <div key={r.ym} className="flex-1 min-w-0 flex flex-col items-center">
                            <div className="w-full flex gap-0.5">
                                <Bar value={r.ghRate} max={1} color="#10b981" label={pct(r.ghRate)} />
                                {abCount > 0 && <Bar value={r.abRate} max={1} color="#8b5cf6" label={pct(r.abRate)} />}
                            </div>
                            <span className="text-[10px] sm:text-xs text-gray-500 mt-1">{monthLabel(r.ym)}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
                {/* 손님 수 */}
                <div className="bg-white rounded-2xl shadow p-4">
                    <h3 className="font-bold text-gray-800 mb-3">입실 손님 <span className="text-xs font-normal text-gray-400">(Huéspedes)</span></h3>
                    <div className="flex gap-1.5 items-end">
                        {rows.map(r => (
                            <div key={r.ym} className="flex-1 min-w-0 flex flex-col items-center">
                                <Bar value={r.people} max={maxPeople} color="#0ea5e9" label={String(r.people)} />
                                <span className="text-[10px] text-gray-500 mt-1">{monthLabel(r.ym)}</span>
                            </div>
                        ))}
                    </div>
                </div>
                {/* 매출 */}
                <div className="bg-white rounded-2xl shadow p-4">
                    <h3 className="font-bold text-gray-800 mb-3">인보이스 매출 <span className="text-xs font-normal text-gray-400">(Ingresos, MXN)</span></h3>
                    {invoices === null ? (
                        <div className="h-36 rounded-lg bg-gray-100 animate-pulse" />
                    ) : (
                        <div className="flex gap-1.5 items-end">
                            {rows.map(r => (
                                <div key={r.ym} className="flex-1 min-w-0 flex flex-col items-center">
                                    <Bar value={r.revenueMXN} max={maxRev} color="#f59e0b" label={r.revenueMXN >= 1000 ? `${Math.round(r.revenueMXN / 1000)}k` : fmt(r.revenueMXN)} />
                                    <span className="text-[10px] text-gray-500 mt-1">{monthLabel(r.ym)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                    {invoiceError && <p className="text-xs text-rose-600 mt-2">인보이스를 불러오지 못했습니다.</p>}
                </div>
            </div>

            {/* 표 */}
            <div className="bg-white rounded-2xl shadow overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs">
                        <tr>
                            <th className="px-3 py-2 text-left">월</th>
                            <th className="px-3 py-2 text-right">게스트하우스</th>
                            {abCount > 0 && <th className="px-3 py-2 text-right">에어비앤비</th>}
                            <th className="px-3 py-2 text-right">전체 가동률</th>
                            <th className="px-3 py-2 text-right">입실 팀</th>
                            <th className="px-3 py-2 text-right">손님</th>
                            <th className="px-3 py-2 text-right">인보이스</th>
                            <th className="px-3 py-2 text-right">매출 (MXN)</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {[...rows].reverse().map(r => (
                            <tr key={r.ym} className="tabular-nums">
                                <td className="px-3 py-2 font-semibold text-gray-700">{r.ym.slice(0, 4)}년 {monthLabel(r.ym)}</td>
                                <td className="px-3 py-2 text-right">{pct(r.ghRate)}</td>
                                {abCount > 0 && <td className="px-3 py-2 text-right">{pct(r.abRate)}</td>}
                                <td className="px-3 py-2 text-right font-bold">{pct(r.totalRate)}</td>
                                <td className="px-3 py-2 text-right">{r.arrivals}</td>
                                <td className="px-3 py-2 text-right">{r.people}</td>
                                <td className="px-3 py-2 text-right">{r.invoiceCount}</td>
                                <td className="px-3 py-2 text-right font-bold">${fmt(r.revenueMXN)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="text-[11px] text-gray-400 leading-relaxed px-1">
                · 가동률 = 그 달에 손님이 있던 주택-박 ÷ (주택 수 × 그 달 날수). 앞으로 예정된 예약도 포함되며, 지금 숨긴 주택은 빠집니다.<br />
                · 매출은 '인보이스 발행'에서 저장한 인보이스 날짜 기준이며, 달러·원화는 각 인보이스에 적힌 환율로 페소 환산했습니다.
            </p>
        </div>
    );
};

export default StatsReport;
