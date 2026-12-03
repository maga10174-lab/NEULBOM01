import React, { useMemo, useState } from 'react';
import type { Booking, House, StayRecord, StreetName } from '../types';
import { ArrowLeftIcon, PaperAirplaneIcon } from './icons';

const streetKor: Record<StreetName, string> = {
  Arteal: '아르테알',
  Retamar: '레타마르',
  Tahal: '타알',
  Ubedas: '우베다스',
  Ragol: '라골',
  Vera: '베라',
  PRIVADA3: '프리바다3',
  PRIVADA6: '프리바다6',
};

type StayStatus = 'staying' | 'upcoming' | 'departed';

interface StayRow {
  key: string;
  guestName: string;
  company?: string;
  people: number;
  checkIn: string;   // YYYY-MM-DD
  checkOut: string;  // YYYY-MM-DD
  house?: { street: StreetName; number: string };
  flightNumber?: string;
  status: StayStatus;
}

interface StayHistoryProps {
  stayHistory: StayRecord[];
  bookings: Booking[];
  houses: House[];
  onBack: () => void;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const parseDate = (s: string): Date | null => {
  if (!s) return null;
  const [y, m, d] = s.split('T')[0].split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};

const toStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const nightsBetween = (a: string, b: string) => {
  const da = parseDate(a);
  const db = parseDate(b);
  if (!da || !db) return 0;
  return Math.max(0, Math.round((db.getTime() - da.getTime()) / DAY_MS));
};

const shortDate = (s: string) => {
  const d = parseDate(s);
  return d ? `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}` : '-';
};

const statusStyle: Record<StayStatus, { label: string; className: string }> = {
  staying: { label: '투숙 중', className: 'bg-primary-50 text-primary-700' },
  upcoming: { label: '예정', className: 'bg-blue-50 text-blue-700' },
  departed: { label: '출국', className: 'bg-gray-100 text-gray-500' },
};

const dateStatus = (checkIn: string, checkOut: string, todayStr: string): StayStatus => {
  if (checkOut && checkOut < todayStr) return 'departed';
  if (checkIn && checkIn > todayStr) return 'upcoming';
  return 'staying';
};

export const StayHistory: React.FC<StayHistoryProps> = ({ stayHistory, bookings, houses, onBack }) => {
  const todayStr = toStr(new Date());
  const [period, setPeriod] = useState<string>('recent'); // 'recent' = 최근 1년, or a year like '2026'
  const [search, setSearch] = useState('');

  // 1) Merge all sources into one list of stays, without duplicates.
  const allStays = useMemo<StayRow[]>(() => {
    const map = new Map<string, StayRow>();
    const flightByBooking = new Map<string, string>();
    bookings.forEach(b => { if (b.flightNumber) flightByBooking.set(b.id, b.flightNumber); });

    // Archived stays (actual checkouts)
    stayHistory.forEach(r => {
      const key = r.bookingId || r.guestId || r.id;
      map.set(key, {
        key,
        guestName: r.guestName,
        company: r.guestCompany,
        people: Number(r.numberOfGuests) || 1,
        checkIn: r.checkInDate,
        checkOut: r.checkOutDate,
        house: r.houseInfo,
        flightNumber: r.bookingId ? flightByBooking.get(r.bookingId) : undefined,
        status: 'departed',
      });
    });

    // Guests currently assigned to a house
    houses.forEach(h => {
      (h.guests || []).forEach(g => {
        const key = g.bookingId || g.id;
        if (map.has(key)) return;
        map.set(key, {
          key,
          guestName: g.guestName,
          company: g.guestCompany,
          people: Number(g.numberOfGuests) || 1,
          checkIn: g.checkInDate,
          checkOut: g.checkOutDate,
          house: { street: h.street, number: h.number },
          flightNumber: g.bookingId ? flightByBooking.get(g.bookingId) : undefined,
          status: g.isCheckedIn ? 'staying' : 'upcoming',
        });
      });
    });

    // Confirmed bookings (covers older stays before the archive existed)
    bookings.filter(b => b.status === 'confirmed').forEach(b => {
      if (map.has(b.id)) return;
      map.set(b.id, {
        key: b.id,
        guestName: b.guestName,
        people: Number(b.numberOfGuests) || 1,
        checkIn: b.arrivalDate,
        checkOut: b.departureDate,
        house: b.houseInfo,
        flightNumber: b.flightNumber,
        status: dateStatus(b.arrivalDate, b.departureDate, todayStr),
      });
    });

    return Array.from(map.values()).filter(s => s.checkIn);
  }, [stayHistory, bookings, houses, todayStr]);

  // Years that have data, for the period chips
  const years = useMemo(() => {
    const set = new Set<string>();
    allStays.forEach(s => set.add(s.checkIn.slice(0, 4)));
    return Array.from(set).sort((a, b) => b.localeCompare(a)).slice(0, 4);
  }, [allStays]);

  // 2) Filter by period + search
  const filtered = useMemo(() => {
    let start: string;
    let end: string;
    if (period === 'recent') {
      const d = new Date();
      d.setFullYear(d.getFullYear() - 1);
      start = toStr(d);
      end = '9999-12-31'; // include upcoming stays too
    } else {
      start = `${period}-01-01`;
      end = `${period}-12-31`;
    }
    const q = search.trim().toLowerCase();
    return allStays
      .filter(s => s.checkIn <= end && (s.checkOut || s.checkIn) >= start)
      .filter(s => {
        if (!q) return true;
        const houseText = s.house ? `${streetKor[s.house.street] || s.house.street} ${s.house.street} ${s.house.number}` : '';
        return `${s.guestName} ${s.company || ''} ${houseText} ${s.flightNumber || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  }, [allStays, period, search]);

  // 3) Summary + month groups
  const summary = useMemo(() => ({
    stays: filtered.length,
    people: filtered.reduce((sum, s) => sum + s.people, 0),
    nights: filtered.reduce((sum, s) => sum + nightsBetween(s.checkIn, s.checkOut), 0),
    staying: filtered.filter(s => s.status === 'staying').length,
  }), [filtered]);

  const groups = useMemo(() => {
    const map = new Map<string, StayRow[]>();
    filtered.forEach(s => {
      const k = s.checkIn.slice(0, 7);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(s);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const monthLabel = (k: string) => {
    const [y, m] = k.split('-');
    return `${y}년 ${Number(m)}월`;
  };

  return (
    <div className="h-full flex flex-col bg-gray-50 min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-100">
        <div className="max-w-3xl mx-auto px-4 pt-4 pb-3">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-2 -ml-2 hover:bg-gray-100 rounded-full" aria-label="뒤로가기">
              <ArrowLeftIcon className="w-6 h-6 text-gray-600" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-gray-900 leading-tight">숙박 기록</h2>
              <p className="text-xs text-gray-400">Historial de estancias</p>
            </div>
          </div>

          {/* Period chips */}
          <div className="flex gap-2 mt-4 overflow-x-auto no-scrollbar">
            {[{ id: 'recent', label: '최근 1년' }, ...years.map(y => ({ id: y, label: `${y}년` }))].map(p => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  period === p.id ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="이름, 회사, 주택 검색 (Buscar)"
            className="mt-3 w-full h-10 px-4 rounded-xl bg-gray-100 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:bg-white"
          />
        </div>
      </header>

      <div className="max-w-3xl w-full mx-auto px-4 py-4 flex-1">
        {/* Summary */}
        <div className="grid grid-cols-3 bg-white rounded-2xl border border-gray-100 divide-x divide-gray-100 mb-6">
          {[
            { label: '숙박', sub: 'Estancias', value: summary.stays, unit: '건' },
            { label: '투숙객', sub: 'Huéspedes', value: summary.people, unit: '명' },
            { label: '총 숙박', sub: 'Noches', value: summary.nights, unit: '박' },
          ].map(item => (
            <div key={item.label} className="py-4 text-center">
              <p className="text-2xl font-bold text-gray-900">
                {item.value.toLocaleString()}
                <span className="text-sm font-medium text-gray-400 ml-0.5">{item.unit}</span>
              </p>
              <p className="text-xs text-gray-500 mt-0.5">{item.label} <span className="text-gray-300">· {item.sub}</span></p>
            </div>
          ))}
        </div>

        {summary.staying > 0 && (
          <p className="text-sm text-gray-500 mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary-500 inline-block" />
            현재 <strong className="text-gray-800">{summary.staying}건</strong> 투숙 중
          </p>
        )}

        {/* List */}
        {groups.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <p className="text-base">기록이 없습니다</p>
            <p className="text-xs mt-1">Sin registros</p>
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map(([month, rows]) => (
              <section key={month}>
                <div className="flex items-baseline justify-between mb-2 px-1">
                  <h3 className="text-sm font-bold text-gray-700">{monthLabel(month)}</h3>
                  <span className="text-xs text-gray-400">{rows.length}건</span>
                </div>
                <ul className="bg-white rounded-2xl border border-gray-100 divide-y divide-gray-100 overflow-hidden">
                  {rows.map(s => {
                    const nights = nightsBetween(s.checkIn, s.checkOut);
                    const st = statusStyle[s.status];
                    return (
                      <li key={s.key} className="px-4 py-3.5 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-900 truncate">{s.guestName || '이름 없음'}</p>
                            {s.people > 1 && <span className="text-xs text-gray-400 flex-shrink-0">{s.people}명</span>}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5 truncate">
                            {s.house ? `${streetKor[s.house.street] || s.house.street} ${s.house.number}` : '주택 미배정'}
                            {s.company ? ` · ${s.company}` : ''}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-medium text-gray-800 tabular-nums">
                            {shortDate(s.checkIn)} <span className="text-gray-300">→</span> {shortDate(s.checkOut)}
                          </p>
                          <div className="flex items-center justify-end gap-1.5 mt-1">
                            {s.flightNumber && (
                              <span className="text-[11px] text-gray-400 flex items-center gap-0.5">
                                <PaperAirplaneIcon className="w-3 h-3" />{s.flightNumber}
                              </span>
                            )}
                            <span className="text-[11px] text-gray-400">{nights}박</span>
                            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${st.className}`}>{st.label}</span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
