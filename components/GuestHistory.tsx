import React, { useMemo, useState } from 'react';
import type { House, StayRecord } from '../types';
import { ArrowLeftIcon, ArrowDownTrayIcon } from './icons';
import { streetLabel } from '../services/streets';
import { isCheckedInNow } from '../services/checkin';

// 고객 방문 내역 (Historial de huéspedes)
// - 연간 표(엑셀형): 고객 × 1~12월, 칸 = 그 달 숙박일수, 오른쪽에 방문 횟수·총 숙박
// - 월 선택: 그 달에 머문 숙박 목록
// - 이름/회사 검색: 고객 카드(올해 몇 번, 언제 묵었는지) + 표 필터
// 데이터: 퇴실 이력(stay_history) + 현재 주택에 배정된 손님(입실 중·예약). DB에 쓰지 않음(읽기만).

type StayStatus = '퇴실' | '입실 중' | '예약';

interface Stay {
    name: string;
    company: string;
    checkIn: string;  // YYYY-MM-DD
    checkOut: string; // YYYY-MM-DD (없으면 오늘)
    house: string;
    people: number;
    status: StayStatus;
}

interface GuestRow {
    key: string;
    name: string;
    company: string;
    stays: Stay[];       // 선택한 연도(와 월)에 걸친 숙박
    monthNights: number[]; // 12칸
    nights: number;
    allYearsVisits: number; // 전체 기간 방문 횟수
}

const DAY = 86400000;
const toTime = (s: string) => Date.parse(s + 'T00:00:00Z');
const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}/.test(s);
const nameKey = (s: string) => s.replace(/\s+/g, '').toLowerCase();

const mexicoToday = () => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());

/** [start, end) 구간과 겹치는 숙박일수 */
const overlapNights = (s: Stay, start: number, end: number) => {
    const a = Math.max(toTime(s.checkIn), start);
    const b = Math.min(toTime(s.checkOut), end);
    return b > a ? Math.round((b - a) / DAY) : 0;
};
/** 겹치는지 (당일 입·퇴실처럼 0박이어도 그 기간에 입실했으면 포함) */
const overlaps = (s: Stay, start: number, end: number) => {
    const a = toTime(s.checkIn), b = toTime(s.checkOut);
    return (a < end && b > start) || (a >= start && a < end);
};
const monthRange = (year: number, month: number) => [Date.UTC(year, month - 1, 1), Date.UTC(year, month, 1)] as const;
const fmtMD = (s: string) => `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
const totalNights = (s: Stay) => Math.max(0, Math.round((toTime(s.checkOut) - toTime(s.checkIn)) / DAY));

const STATUS_STYLE: Record<StayStatus, string> = {
    '퇴실': 'bg-gray-100 text-gray-600',
    '입실 중': 'bg-emerald-100 text-emerald-800',
    '예약': 'bg-blue-100 text-blue-800',
};

const csvCell = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const downloadCsv = (filename: string, rows: (string | number)[][]) => {
    const text = '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const GuestHistory: React.FC<{
    stayHistory: StayRecord[];
    houses: House[];
    onBack: () => void;
}> = ({ stayHistory, houses, onBack }) => {
    const today = mexicoToday();
    const [year, setYear] = useState(() => Number(today.slice(0, 4)));
    const [month, setMonth] = useState(0); // 0 = 연간 전체
    const [search, setSearch] = useState('');

    // 1) 모든 숙박을 한 목록으로 (같은 사람·같은 입실일은 하나로)
    const allStays = useMemo(() => {
        const map = new Map<string, Stay>();
        const add = (s: Stay) => {
            if (!s.name || !isDate(s.checkIn)) return;
            const key = `${nameKey(s.name)}_${s.checkIn.slice(0, 10)}`;
            const prev = map.get(key);
            // 현재 주택 정보(입실 중·예약)가 이력보다 최신이므로 우선
            if (!prev || prev.status === '퇴실') map.set(key, { ...s, company: s.company || prev?.company || '' });
        };
        stayHistory.forEach(h => add({
            name: (h.guestName || '').trim(),
            company: (h.guestCompany || '').trim(),
            checkIn: (h.checkInDate || '').slice(0, 10),
            checkOut: isDate(h.checkOutDate) ? h.checkOutDate.slice(0, 10) : (h.checkInDate || '').slice(0, 10),
            house: h.houseStreet ? `${streetLabel(h.houseStreet)} ${h.houseNumber ?? ''}`.trim() : '',
            people: Number(h.numberOfGuests) || 1,
            status: '퇴실',
        }));
        houses.forEach(house => (house.guests || []).forEach(g => add({
            name: (g.guestName || '').trim(),
            company: (g.guestCompany || '').trim(),
            checkIn: (g.checkInDate || '').slice(0, 10),
            checkOut: isDate(g.checkOutDate) ? g.checkOutDate.slice(0, 10) : today,
            house: `${streetLabel(house.street)} ${house.number}`,
            people: Number(g.numberOfGuests) || 1,
            status: isCheckedInNow(g) ? '입실 중' : '예약',
        })));

        // 회사명이 빈 기록은 같은 이름의 다른 기록에서 채움 (2026-11-30 이전 이력엔 회사명이 없음)
        const companyByName = new Map<string, string>();
        [...map.values()]
            .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
            .forEach(s => { if (s.company) companyByName.set(nameKey(s.name), s.company); });
        return [...map.values()].map(s => ({ ...s, company: s.company || companyByName.get(nameKey(s.name)) || '' }));
    }, [stayHistory, houses, today]);

    const years = useMemo(() => {
        const set = new Set<number>([Number(today.slice(0, 4))]);
        allStays.forEach(s => {
            set.add(Number(s.checkIn.slice(0, 4)));
            set.add(Number(s.checkOut.slice(0, 4)));
        });
        return [...set].filter(y => y > 2000 && y < 2100).sort((a, b) => a - b);
    }, [allStays, today]);

    // 2) 선택 연도 고객별 집계
    const yearRows = useMemo(() => {
        const [ys, ye] = [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)];
        const visitsAll = new Map<string, number>();
        allStays.forEach(s => visitsAll.set(nameKey(s.name), (visitsAll.get(nameKey(s.name)) || 0) + 1));

        const byGuest = new Map<string, GuestRow>();
        allStays.filter(s => overlaps(s, ys, ye)).forEach(s => {
            const key = nameKey(s.name);
            let row = byGuest.get(key);
            if (!row) {
                row = { key, name: s.name, company: s.company, stays: [], monthNights: Array(12).fill(0), nights: 0, allYearsVisits: visitsAll.get(key) || 0 };
                byGuest.set(key, row);
            }
            if (!row.company && s.company) row.company = s.company;
            row.stays.push(s);
            for (let m = 1; m <= 12; m++) {
                const [ms, me] = monthRange(year, m);
                row.monthNights[m - 1] += overlapNights(s, ms, me);
            }
            row.nights += overlapNights(s, ys, ye);
        });
        byGuest.forEach(r => r.stays.sort((a, b) => a.checkIn.localeCompare(b.checkIn)));
        return [...byGuest.values()];
    }, [allStays, year]);

    // 3) 검색 + 월 필터
    const q = nameKey(search);
    const rows = useMemo(() => {
        let list = yearRows;
        if (q) list = list.filter(r => nameKey(r.name).includes(q) || nameKey(r.company).includes(q));
        if (month) {
            const [ms, me] = monthRange(year, month);
            list = list
                .map(r => ({ ...r, stays: r.stays.filter(s => overlaps(s, ms, me)) }))
                .filter(r => r.stays.length > 0);
        }
        return [...list].sort((a, b) => b.stays.length - a.stays.length || b.nights - a.nights || a.name.localeCompare(b.name, 'ko'));
    }, [yearRows, q, month, year]);

    const monthStays = useMemo(() => {
        if (!month) return [];
        return rows.flatMap(r => r.stays).sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.name.localeCompare(b.name, 'ko'));
    }, [rows, month]);

    const monthVisitCounts = useMemo(() => Array.from({ length: 12 }, (_, i) => {
        const [ms, me] = monthRange(year, i + 1);
        const base = q ? yearRows.filter(r => nameKey(r.name).includes(q) || nameKey(r.company).includes(q)) : yearRows;
        return base.reduce((sum, r) => sum + r.stays.filter(s => overlaps(s, ms, me)).length, 0);
    }), [yearRows, year, q]);

    const periodNights = (r: GuestRow) => month ? r.monthNights[month - 1] : r.nights;
    const summary = {
        visits: rows.reduce((s, r) => s + r.stays.length, 0),
        guests: rows.length,
        people: rows.reduce((s, r) => s + r.stays.reduce((a, st) => a + st.people, 0), 0),
        nights: rows.reduce((s, r) => s + periodNights(r), 0),
    };
    const periodLabel = month ? `${year}년 ${month}월` : `${year}년`;
    const showCards = q.length > 0 && rows.length > 0 && rows.length <= 6;

    const handleDownload = () => {
        const tag = search.trim() ? `_${search.trim()}` : '';
        if (month) {
            downloadCsv(`늘봄_방문내역_${year}-${String(month).padStart(2, '0')}${tag}.csv`, [
                ['이름', '회사', '입실', '퇴실', '주택', '인원', '숙박(박)', `${month}월 숙박(박)`, '상태'],
                ...monthStays.map(s => {
                    const [ms, me] = monthRange(year, month);
                    return [s.name, s.company, s.checkIn, s.checkOut, s.house, s.people, totalNights(s), overlapNights(s, ms, me), s.status];
                }),
            ]);
        } else {
            downloadCsv(`늘봄_방문내역_${year}${tag}.csv`, [
                ['이름', '회사', ...Array.from({ length: 12 }, (_, i) => `${i + 1}월(박)`), '방문 횟수', '총 숙박(박)', '방문 기간'],
                ...rows.map(r => [r.name, r.company, ...r.monthNights.map(n => n || ''), r.stays.length, r.nights,
                    r.stays.map(s => `${s.checkIn}~${s.checkOut}`).join(' / ')]),
            ]);
        }
    };

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <header className="flex items-center justify-between gap-4 px-4 py-4 bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                    <button onClick={onBack} className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100" aria-label="뒤로가기">
                        <ArrowLeftIcon className="w-6 h-6" />
                    </button>
                    <div className="min-w-0">
                        <h2 className="text-xl font-bold text-gray-800">고객 방문 내역 (Historial)</h2>
                        <p className="text-xs text-gray-500">퇴실 이력 + 현재 입실·예약 손님 기준 · 칸의 숫자는 그 달 숙박일수</p>
                    </div>
                </div>
                <button onClick={handleDownload} className="flex items-center gap-1 px-3 py-2 bg-emerald-600 text-white text-sm font-bold rounded-lg hover:bg-emerald-700 shadow-sm shrink-0">
                    <ArrowDownTrayIcon className="w-4 h-4" /> 엑셀(CSV)
                </button>
            </header>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 pb-28">
                {/* 연도 · 검색 */}
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center bg-white border border-gray-300 rounded-lg overflow-hidden">
                        <button onClick={() => { setYear(y => y - 1); setMonth(0); }} className="px-3 py-2 hover:bg-gray-100 font-bold text-gray-600" aria-label="이전 연도">‹</button>
                        <select value={year} onChange={e => { setYear(Number(e.target.value)); setMonth(0); }} className="px-2 py-2 font-bold text-gray-800 bg-white outline-none">
                            {(years.includes(year) ? years : [...years, year].sort()).map(y => <option key={y} value={y}>{y}년</option>)}
                        </select>
                        <button onClick={() => { setYear(y => y + 1); setMonth(0); }} className="px-3 py-2 hover:bg-gray-100 font-bold text-gray-600" aria-label="다음 연도">›</button>
                    </div>
                    <div className="relative flex-1 min-w-[180px]">
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="고객 이름 또는 회사명 검색 (Buscar)"
                            className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                        />
                        {search && (
                            <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 px-1" aria-label="검색 지우기">×</button>
                        )}
                    </div>
                </div>

                {/* 월 선택 */}
                <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
                    <button onClick={() => setMonth(0)} className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-bold border ${month === 0 ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-100'}`}>연간 전체</button>
                    {monthVisitCounts.map((c, i) => (
                        <button key={i} onClick={() => setMonth(month === i + 1 ? 0 : i + 1)}
                            className={`shrink-0 px-2.5 py-1.5 rounded-full text-sm font-bold border ${month === i + 1 ? 'bg-emerald-600 text-white border-emerald-600' : c ? 'bg-white text-gray-700 border-gray-300 hover:bg-emerald-50' : 'bg-white text-gray-300 border-gray-200'}`}>
                            {i + 1}월{c > 0 && <span className={`ml-1 text-[11px] ${month === i + 1 ? 'text-emerald-100' : 'text-emerald-600'}`}>{c}</span>}
                        </button>
                    ))}
                </div>

                {/* 요약 */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                        [`${periodLabel} 방문`, `${summary.visits}회`],
                        ['고객 수', `${summary.guests}명`],
                        ['방문 인원 합계', `${summary.people}명`],
                        ['총 숙박', `${summary.nights}박`],
                    ].map(([label, value]) => (
                        <div key={label} className="bg-white rounded-xl border border-gray-200 px-3 py-2">
                            <p className="text-[11px] text-gray-500 font-semibold">{label}</p>
                            <p className="text-xl font-extrabold text-gray-800">{value}</p>
                        </div>
                    ))}
                </div>

                {/* 검색 결과: 고객 카드 */}
                {showCards && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {rows.map(r => (
                            <div key={r.key} className="bg-white rounded-xl border-2 border-emerald-200 p-4 shadow-sm">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="text-lg font-extrabold text-gray-900 truncate">{r.name}</p>
                                        <p className="text-sm text-gray-500 truncate">{r.company || '회사 정보 없음'}</p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="text-2xl font-extrabold text-emerald-700 leading-none">{r.stays.length}회</p>
                                        <p className="text-[11px] text-gray-500 mt-1">{periodLabel} 방문 · {periodNights(r)}박</p>
                                        {r.allYearsVisits > r.stays.length && <p className="text-[11px] text-gray-400">전체 기간 {r.allYearsVisits}회</p>}
                                    </div>
                                </div>
                                <ul className="mt-3 space-y-1.5">
                                    {r.stays.map((s, i) => (
                                        <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm bg-gray-50 rounded-lg px-2.5 py-1.5">
                                            <span className="font-bold text-gray-800 tabular-nums">{s.checkIn.replace(/-/g, '.')} ~ {s.checkOut.replace(/-/g, '.')}</span>
                                            <span className="text-gray-500">{totalNights(s)}박 · {s.people}명</span>
                                            {s.house && <span className="text-gray-500">· {s.house}</span>}
                                            <span className={`ml-auto text-[11px] font-bold px-1.5 py-0.5 rounded ${STATUS_STYLE[s.status]}`}>{s.status}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                )}

                {/* 연간 표 (엑셀형) */}
                {rows.length === 0 ? (
                    <div className="bg-white rounded-xl border border-gray-200 py-14 text-center text-gray-500">
                        {q ? `"${search.trim()}" 검색 결과가 ${periodLabel}에 없습니다.` : `${periodLabel} 방문 기록이 없습니다.`}
                    </div>
                ) : (
                    <div className="bg-white rounded-xl border border-gray-300 overflow-x-auto shadow-sm">
                        <table className="w-full min-w-[860px] border-collapse text-sm">
                            <thead>
                                <tr className="bg-gray-100 text-gray-700">
                                    <th className="sticky left-0 z-10 bg-gray-100 border border-gray-300 px-2 py-2 text-left w-28">이름</th>
                                    <th className="border border-gray-300 px-2 py-2 text-left w-28">회사</th>
                                    {Array.from({ length: 12 }, (_, i) => (
                                        <th key={i} onClick={() => setMonth(month === i + 1 ? 0 : i + 1)}
                                            className={`border border-gray-300 px-1 py-2 w-11 cursor-pointer select-none hover:bg-emerald-100 ${month === i + 1 ? 'bg-emerald-600 text-white hover:bg-emerald-600' : ''}`}
                                            title={`${i + 1}월만 보기`}>
                                            {i + 1}월
                                        </th>
                                    ))}
                                    <th className="border border-gray-300 px-1 py-2 w-14 bg-amber-50">횟수</th>
                                    <th className="border border-gray-300 px-1 py-2 w-14 bg-amber-50">숙박</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map(r => (
                                    <tr key={r.key} className="hover:bg-gray-50">
                                        <td className="sticky left-0 z-10 bg-white border border-gray-200 px-2 py-1.5 font-bold text-gray-800 truncate max-w-[7rem]" title={r.name}>{r.name}</td>
                                        <td className="border border-gray-200 px-2 py-1.5 text-gray-600 truncate max-w-[7rem]" title={r.company}>{r.company}</td>
                                        {r.monthNights.map((n, i) => (
                                            <td key={i} className={`border border-gray-200 text-center tabular-nums ${n ? 'bg-emerald-50 text-emerald-800 font-bold' : 'text-gray-300'} ${month === i + 1 ? 'ring-2 ring-inset ring-emerald-500' : ''}`}>
                                                {n || ''}
                                            </td>
                                        ))}
                                        <td className="border border-gray-200 text-center font-extrabold text-gray-800 bg-amber-50/50">{r.stays.length}</td>
                                        <td className="border border-gray-200 text-center text-gray-700 bg-amber-50/50">{periodNights(r)}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="bg-gray-100 font-bold text-gray-800">
                                    <td className="sticky left-0 z-10 bg-gray-100 border border-gray-300 px-2 py-1.5" colSpan={1}>합계</td>
                                    <td className="border border-gray-300 px-2 py-1.5 text-gray-500 text-xs">{rows.length}명</td>
                                    {Array.from({ length: 12 }, (_, i) => (
                                        <td key={i} className="border border-gray-300 text-center tabular-nums">{rows.reduce((s, r) => s + r.monthNights[i], 0) || ''}</td>
                                    ))}
                                    <td className="border border-gray-300 text-center">{summary.visits}</td>
                                    <td className="border border-gray-300 text-center">{summary.nights}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}

                {/* 월간 목록 */}
                {month > 0 && monthStays.length > 0 && (
                    <div className="bg-white rounded-xl border border-gray-300 overflow-x-auto shadow-sm">
                        <div className="px-4 py-2.5 border-b border-gray-200 bg-emerald-50 font-bold text-emerald-900">
                            {periodLabel} 숙박 목록 · {monthStays.length}건
                        </div>
                        <table className="w-full min-w-[720px] border-collapse text-sm">
                            <thead>
                                <tr className="bg-gray-50 text-gray-600">
                                    {['이름', '회사', '입실', '퇴실', '주택', '인원', '숙박', '이달 숙박', '상태'].map(h => (
                                        <th key={h} className="border border-gray-200 px-2 py-1.5 text-left font-semibold">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {monthStays.map((s, i) => {
                                    const [ms, me] = monthRange(year, month);
                                    return (
                                        <tr key={i} className="hover:bg-gray-50">
                                            <td className="border border-gray-200 px-2 py-1.5 font-bold text-gray-800">{s.name}</td>
                                            <td className="border border-gray-200 px-2 py-1.5 text-gray-600">{s.company}</td>
                                            <td className="border border-gray-200 px-2 py-1.5 tabular-nums">{s.checkIn}</td>
                                            <td className="border border-gray-200 px-2 py-1.5 tabular-nums">{s.checkOut}</td>
                                            <td className="border border-gray-200 px-2 py-1.5 text-gray-600">{s.house}</td>
                                            <td className="border border-gray-200 px-2 py-1.5 text-center">{s.people}명</td>
                                            <td className="border border-gray-200 px-2 py-1.5 text-center">{totalNights(s)}박</td>
                                            <td className="border border-gray-200 px-2 py-1.5 text-center font-bold text-emerald-700">{overlapNights(s, ms, me)}박</td>
                                            <td className="border border-gray-200 px-2 py-1.5"><span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${STATUS_STYLE[s.status]}`}>{s.status}</span></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <p className="text-[11px] text-gray-400 leading-relaxed">
                    * 방문 횟수 = 선택한 기간에 머문 숙박 건수 (월을 걸친 숙박은 각 달에 모두 표시). 같은 이름은 띄어쓰기·대소문자를 무시하고 한 사람으로 묶습니다.<br />
                    * 2026-11-30 이전 퇴실 기록에는 회사명이 저장되지 않아, 같은 이름의 다른 기록에 있는 회사명으로 채웁니다. {fmtMD(today)} 기준.
                </p>
            </div>
        </div>
    );
};
