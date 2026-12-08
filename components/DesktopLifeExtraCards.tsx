import React, { useEffect, useMemo, useState } from 'react';
import type { RecommendationItem } from '../types';
import { sendGuestRequest } from '../services/bookingNotify';

// "몬테레이 생활" 추가 카드 (PC 전용)
// - KoreaCallCard: 한국과 통화하기 좋은 시간
// - HolidayContactCard: 다가오는 휴일 + 긴급 연락처
// - TodayPhotoCard: 오늘의 몬테레이 사진 (등록된 추천 장소에서 하루 한 곳)
// - GuestRequestCard: 투숙 손님 요청 → 관리자 텔레그램

const CARD = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] p-6';

const mexicoToday = () => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

const pad = (n: number) => String(n).padStart(2, '0');
const WD_KO: Record<string, string> = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' };

const timeParts = (tz: string, d: Date) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short', month: 'numeric', day: 'numeric', hour12: false }).formatToParts(d);
    const g = (t: string) => p.find(x => x.type === t)?.value || '';
    return { h: Number(g('hour')) % 24, m: Number(g('minute')), wd: g('weekday'), mo: g('month'), d: g('day') };
};

// ───────── 한국과 통화하기 좋은 시간 ─────────
// 한국(UTC+9)은 몬테레이(UTC-6, 서머타임 없음)보다 15시간 빠름
// 한국 근무 9~18시 = 몬테레이 18~24시 + 0~3시, 한국 점심 12~13시 = 몬테레이 21~22시
export const KoreaCallCard: React.FC = () => {
    const [now, setNow] = useState(new Date());
    useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
    const mty = timeParts('America/Monterrey', now);
    const kst = timeParts('Asia/Seoul', now);

    const weekend = kst.wd === 'Sat' || kst.wd === 'Sun' || (kst.wd === 'Fri' && kst.h >= 18);
    let state: 'on' | 'lunch' | 'late' | 'off', title: string, sub: string;
    if (weekend) { state = 'off'; title = '한국은 주말이에요'; sub = '한국 월요일 오전 9시 = 몬테레이 일요일 저녁 6시부터 통화하기 좋아요'; }
    else if (kst.h === 12) { state = 'lunch'; title = '한국은 지금 점심시간'; sub = '몬테레이 밤 10시쯤 다시 연락하면 좋아요'; }
    else if (kst.h >= 9 && kst.h < 18) { state = 'on'; title = '지금 한국은 근무 중 · 통화 OK'; sub = `한국 퇴근(18시)까지 약 ${18 - kst.h}시간 · 몬테레이 새벽 3시까지`; }
    else if (kst.h >= 18 && kst.h < 22) { state = 'late'; title = '한국은 퇴근 후 저녁 시간'; sub = '급하지 않으면 한국 내일 오전 9시 = 몬테레이 오늘 저녁 6시 이후에'; }
    else { state = 'off'; title = '한국은 지금 밤·새벽'; sub = '한국 오전 9시 = 몬테레이 저녁 6시부터 통화하기 좋아요'; }
    const badge = {
        on: ['bg-primary-600 text-white', '🟢', '통화 OK'],
        lunch: ['bg-amber-100 text-amber-800', '🍱', '점심'],
        late: ['bg-orange-100 text-orange-800', '🌆', '퇴근 후'],
        off: ['bg-gray-100 text-gray-600', '🌙', '쉬는 시간'],
    }[state];

    const seg = (from: number, to: number, cls: string, label = '') => (
        <div className={`absolute top-0 bottom-0 ${cls} flex items-center justify-center text-[10px] font-bold text-white whitespace-nowrap overflow-hidden`} style={{ left: `${(from / 24) * 100}%`, width: `${((to - from) / 24) * 100}%` }}>{label}</div>
    );
    const nowPos = ((mty.h + mty.m / 60) / 24) * 100;

    return (
        <div className={`${CARD} col-span-7`}>
            <div className="flex items-center justify-between">
                <p className="font-black text-gray-900">📞 한국과 통화하기 좋은 시간</p>
                <span className="text-[11px] text-gray-400">한국은 몬테레이보다 15시간 빠름</span>
            </div>
            <div className="mt-4 flex items-center gap-4">
                <div className={`shrink-0 rounded-2xl px-4 py-3 text-center ${badge[0]}`}>
                    <p className="text-2xl leading-none">{badge[1]}</p>
                    <p className="text-xs font-black mt-1">{badge[2]}</p>
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-lg font-black text-gray-900">{title}</p>
                    <p className="text-sm text-gray-500">{sub}</p>
                </div>
                <div className="text-right shrink-0">
                    <p className="text-[11px] font-bold tracking-widest text-gray-400">지금 한국</p>
                    <p className="text-3xl font-black tabular-nums">{pad(kst.h)}:{pad(kst.m)}</p>
                    <p className="text-xs text-gray-500">{kst.mo}월 {kst.d}일 ({WD_KO[kst.wd]})</p>
                </div>
            </div>
            <div className="mt-6">
                <div className="relative h-10 rounded-xl bg-gray-100">
                    <div className="absolute inset-0 rounded-xl overflow-hidden">
                        {seg(0, 3, 'bg-primary-500', '한국 15~18시')}
                        {seg(18, 21, 'bg-primary-500', '한국 9~12시')}
                        {seg(21, 22, 'bg-amber-300')}
                        {seg(22, 24, 'bg-primary-500', '13~15시')}
                    </div>
                    <div className="absolute -top-1 -bottom-1 w-0.5 bg-rose-500" style={{ left: `${nowPos}%` }}>
                        <span className="absolute -top-4 -translate-x-1/2 text-[10px] font-black text-rose-600 whitespace-nowrap">지금 {pad(mty.h)}:{pad(mty.m)}</span>
                    </div>
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-gray-400 tabular-nums">
                    {[0, 3, 6, 9, 12, 15, 18, 21, 24].map(h => <span key={h}>{h}시</span>)}
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-gray-500">
                    <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-primary-500 inline-block" />한국 근무시간 (평일 9~18시)</span>
                    <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-amber-300 inline-block" />한국 점심시간</span>
                    <span className="flex items-center gap-1"><i className="w-0.5 h-3 bg-rose-500 inline-block" />지금</span>
                    <span className="ml-auto">몬테레이 시간 기준</span>
                </div>
            </div>
        </div>
    );
};

// ───────── 다가오는 휴일 + 긴급 연락처 ─────────
// [시작일, 끝날(연휴면), 나라, 이름, 메모]  ※ 해마다 다음 해 목록을 추가해 주세요 (2027년까지 들어 있음)
// 멕시코: 연방노동법(LFT) 74조 공휴일 + 은행 휴무일 / 한국: 관공서 공휴일·대체공휴일
type HolidayRow = [string, string, 'MX' | 'KR' | 'BOTH', string, string];
const HOLIDAYS: HolidayRow[] = [
    ['2026-12-12', '', 'MX', '과달루페 성모 축일', '은행 휴무 · 관공서 단축'],
    ['2026-12-25', '', 'BOTH', '성탄절', '양국 모두 휴일'],
    ['2027-01-01', '', 'BOTH', '새해 첫날', '양국 모두 휴일'],
    ['2027-02-01', '', 'MX', '헌법 기념일', '멕시코 공휴일'],
    ['2027-02-06', '2027-02-09', 'KR', '설날 연휴', '한국 본사 연락 어려움 (대체공휴일 포함)'],
    ['2027-03-01', '', 'KR', '삼일절', '한국 공휴일'],
    ['2027-03-15', '', 'MX', '베니토 후아레스 탄생일', '멕시코 공휴일'],
    ['2027-03-25', '2027-03-26', 'MX', '부활절 주간 (성목·성금)', '은행·관공서 휴무 많음'],
    ['2027-05-01', '', 'BOTH', '노동절', '양국 모두 휴일'],
    ['2027-05-05', '', 'KR', '어린이날', '한국 공휴일'],
    ['2027-05-13', '', 'KR', '부처님오신날', '한국 공휴일'],
    ['2027-06-06', '', 'BOTH', '현충일 · 멕시코 선거일', '한국 현충일 / 멕시코 총선 (휴일)'],
    ['2027-07-19', '', 'KR', '제헌절 대체공휴일', '한국 공휴일'],
    ['2027-08-16', '', 'KR', '광복절 대체공휴일', '한국 공휴일'],
    ['2027-09-14', '2027-09-16', 'KR', '추석 연휴', '한국 본사 연락 어려움'],
    ['2027-09-16', '', 'MX', '멕시코 독립기념일', '멕시코 공휴일'],
    ['2027-10-04', '', 'KR', '개천절 대체공휴일', '한국 공휴일'],
    ['2027-10-11', '', 'KR', '한글날 대체공휴일', '한국 공휴일'],
    ['2027-11-02', '', 'MX', '망자의 날', '은행 휴무'],
    ['2027-11-15', '', 'MX', '혁명 기념일', '멕시코 공휴일'],
    ['2027-12-12', '', 'MX', '과달루페 성모 축일', '은행 휴무 · 관공서 단축'],
    ['2027-12-25', '2027-12-27', 'BOTH', '성탄절', '양국 휴일 (한국 27일 대체공휴일)'],
];
const TAG = {
    MX: ['멕시코', 'bg-emerald-600', 'bg-emerald-50 text-emerald-700'],
    KR: ['한국', 'bg-sky-600', 'bg-sky-50 text-sky-700'],
    BOTH: ['양국', 'bg-amber-500', 'bg-amber-50 text-amber-700'],
} as const;

const CONTACTS = [
    { href: 'tel:911', label: '🚓 경찰·구급·소방', value: '911', tone: 'bg-rose-50 hover:bg-rose-100 border-rose-100 text-rose-700', big: true },
    { href: 'tel:+528132330975', label: '🏠 늘봄 사장님', value: '+52 813 233 0975', tone: 'bg-primary-50 hover:bg-primary-100 border-primary-100 text-primary-800' },
    { href: 'tel:+525585812808', label: '🏛 한국대사관 긴급 · 24시간', value: '+52 55 8581 2808', tone: 'bg-gray-50 hover:bg-gray-100 border-gray-100 text-gray-800' },
    { href: 'https://www.google.com/maps/search/hospital+cerca+de+Apodaca+N.L.', label: '🏥 가까운 병원·약국', value: '지도에서 찾기 ›', tone: 'bg-gray-50 hover:bg-gray-100 border-gray-100 text-gray-800', external: true },
];

export const HolidayContactCard: React.FC = () => {
    const today = mexicoToday();
    const wd = ['일', '월', '화', '수', '목', '금', '토'];
    const list = HOLIDAYS.filter(h => (h[1] || h[0]) >= today).slice(0, 3);
    return (
        <div className={`${CARD} col-span-5 flex flex-col`}>
            <div className="flex items-center justify-between">
                <p className="font-black text-gray-900">🗓 다가오는 휴일</p>
                <span className="text-[11px] text-gray-400">멕시코 · 한국 공휴일</span>
            </div>
            <ul className="mt-3 space-y-2">
                {list.length === 0 && <li className="text-sm text-gray-400 py-3">등록된 휴일이 없습니다.</li>}
                {list.map(([d, e, c, name, memo]) => {
                    const dt = new Date(`${d}T12:00:00`);
                    const days = Math.round((dt.getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000);
                    const dd = days <= 0 ? (e ? '연휴 중' : '오늘') : days === 1 ? '내일' : `D-${days}`;
                    const [tag, tagBg, tone] = TAG[c];
                    return (
                        <li key={d + name} className={`flex items-center gap-3 rounded-xl px-3 py-2 ${tone}`}>
                            <div className="w-12 text-center shrink-0">
                                <p className="text-[10px] font-bold opacity-80">{dt.getMonth() + 1}월 {wd[dt.getDay()]}</p>
                                <p className="text-lg font-black leading-none">{dt.getDate()}</p>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-gray-900 truncate">
                                    <span className={`text-[10px] font-black text-white ${tagBg} rounded px-1 py-px mr-1 align-middle`}>{tag}</span>
                                    {name}{e && <span className="font-medium text-gray-500"> ~ {Number(e.slice(5, 7))}/{Number(e.slice(8))}</span>}
                                </p>
                                <p className="text-[11px] text-gray-600 truncate">{memo}</p>
                            </div>
                            <span className="text-xs font-black shrink-0">{dd}</span>
                        </li>
                    );
                })}
            </ul>
            <div className="mt-5 pt-4 border-t border-gray-100">
                <div className="flex items-center justify-between">
                    <p className="font-black text-gray-900">🚨 긴급 연락처</p>
                    <span className="text-[11px] text-gray-400">누르면 바로 전화·지도</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                    {CONTACTS.map(c => (
                        <a key={c.label} href={c.href} {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={`rounded-xl border px-3 py-2.5 ${c.tone}`}>
                            <p className="text-xs font-bold opacity-80">{c.label}</p>
                            <p className={`font-black leading-tight ${c.big ? 'text-xl' : 'text-sm mt-1'}`}>{c.value}</p>
                        </a>
                    ))}
                </div>
            </div>
        </div>
    );
};

// ───────── 오늘의 몬테레이 사진 ─────────
const CAT_LABEL: Record<string, string> = { korean: '🇰🇷 한인 편의시설', food: '🍽 맛집', shopping: '🛍 쇼핑', tour: '🏞 관광 명소' };

export const TodayPhotoCard: React.FC<{ recommendations: RecommendationItem[] }> = ({ recommendations }) => {
    // 관광 명소 먼저, 그다음 나머지 (사진 있는 곳만)
    const places = useMemo(
        () => recommendations
            .filter(r => r.imageUrl && r.name)
            .sort((a, b) => (a.category === 'tour' ? 0 : 1) - (b.category === 'tour' ? 0 : 1) || a.name.localeCompare(b.name)),
        [recommendations],
    );
    const dayIndex = useMemo(() => Math.floor(Date.parse(`${mexicoToday()}T00:00:00Z`) / 86400000), []);
    const [offset, setOffset] = useState(0);
    if (!places.length) return null;
    const p = places[(dayIndex + offset) % places.length];
    const map = p.mapUrl || `https://www.google.com/maps/search/${encodeURIComponent(`${p.name} Monterrey`)}`;

    return (
        <div className="col-span-7 relative h-[400px] rounded-3xl overflow-hidden bg-gray-800 shadow-sm">
            <img key={p.id} src={p.imageUrl} alt={p.name} className={`absolute inset-0 w-full h-full object-cover ${p.imagePosition || 'object-center'}`} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/30" />
            <div className="absolute top-4 left-4 flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-white/90 text-gray-900 text-xs font-black">📷 오늘의 몬테레이</span>
                {CAT_LABEL[p.category] && <span className="px-2.5 py-1 rounded-full bg-black/40 text-white text-[11px] font-bold">{CAT_LABEL[p.category]}</span>}
            </div>
            {places.length > 1 && (
                <button onClick={() => setOffset(o => o + 1)} className="absolute top-4 right-4 px-3 py-1.5 rounded-full bg-black/40 hover:bg-black/60 text-white text-xs font-bold backdrop-blur">다른 사진 ›</button>
            )}
            <div className="absolute left-6 right-6 bottom-6 text-white">
                <p className="text-3xl font-black drop-shadow">{p.name}</p>
                {p.description && <p className="mt-2 text-white/85 leading-relaxed line-clamp-2 max-w-2xl">{p.description}</p>}
                <div className="mt-4 flex items-center gap-3">
                    <a href={map} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-full bg-white hover:bg-gray-100 text-gray-900 text-sm font-bold">📍 지도에서 보기</a>
                    {p.tags?.length > 0 && <span className="text-xs text-white/60">{p.tags.slice(0, 3).map(t => `#${t}`).join(' ')}</span>}
                </div>
            </div>
        </div>
    );
};

// ───────── 손님 요청 ─────────
const REQ_TYPES: [string, string][] = [['🧺', '수건·휴지'], ['🧹', '청소'], ['🔧', '고장·수리'], ['💡', '전기·물'], ['📶', '와이파이'], ['💬', '기타']];
const HOUSE_KEY = 'neulbom_req_house_v1';

export const GuestRequestCard: React.FC<{ mobile?: boolean }> = ({ mobile = false }) => {
    const box = mobile ? CARD.replace('p-6', 'p-4') : `${CARD} col-span-5`;
    const [type, setType] = useState(0);
    const [house, setHouse] = useState(() => { try { return localStorage.getItem(HOUSE_KEY) || ''; } catch { return ''; } });
    const [name, setName] = useState('');
    const [message, setMessage] = useState('');
    const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'fail' | 'busy'>('idle');

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!house.trim() || status === 'sending') return;
        setStatus('sending');
        try { localStorage.setItem(HOUSE_KEY, house.trim()); } catch { /* noop */ }
        const r = await sendGuestRequest({ type: REQ_TYPES[type][1], house: house.trim(), name: name.trim(), message: message.trim() });
        if (r.ok) { setStatus('done'); setMessage(''); }
        else setStatus(r.reason === 'too-many' ? 'busy' : 'fail');
    };

    if (status === 'done' || status === 'fail' || status === 'busy') {
        const ok = status === 'done';
        return (
            <div className={`${box} flex flex-col items-center justify-center text-center`}>
                <p className="text-4xl">{ok ? '✅' : '⚠️'}</p>
                <p className={`mt-3 text-lg font-black ${ok ? 'text-primary-800' : 'text-gray-800'}`}>
                    {ok ? '요청을 보냈어요' : status === 'busy' ? '요청이 너무 많아요' : '지금은 보낼 수 없어요'}
                </p>
                <p className="text-sm text-gray-600 mt-1">
                    {ok ? '사장님께 알림이 갔습니다. 급하면 카카오톡으로도 연락 주세요.' : '잠시 뒤 다시 시도하시거나 카카오톡·전화로 연락 주세요.'}
                </p>
                <div className="mt-4 flex gap-2">
                    {!ok && <a href="https://open.kakao.com/o/g6Ay0C4h" target="_blank" rel="noopener noreferrer" className="h-10 px-4 rounded-xl bg-[#FAE100] text-[#371D1E] text-sm font-bold flex items-center">💬 카카오톡 문의</a>}
                    <button onClick={() => setStatus('idle')} className="h-10 px-4 rounded-xl border border-gray-300 text-sm font-bold hover:bg-gray-50">{ok ? '다른 요청 보내기' : '다시 쓰기'}</button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className={box}>
            <div className="flex items-center justify-between">
                <p className="font-black text-gray-900">🛎 필요한 게 있으세요?</p>
                <span className="text-[11px] text-gray-400">사장님 휴대폰으로 바로 알림</span>
            </div>
            <p className="mt-4 text-xs font-bold text-gray-500">무엇이 필요하세요?</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
                {REQ_TYPES.map(([ic, label], k) => (
                    <button
                        key={label} type="button" onClick={() => setType(k)}
                        className={`h-14 rounded-xl border text-sm font-bold flex flex-col items-center justify-center ${k === type ? 'border-primary-500 bg-primary-50 text-primary-800 ring-1 ring-primary-300' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                    >
                        <span className="text-lg leading-none">{ic}</span>{label}
                    </button>
                ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
                <label className="text-xs font-bold text-gray-500">묵는 집 <span className="text-rose-500">*</span>
                    <input value={house} onChange={e => setHouse(e.target.value)} required maxLength={40} placeholder="예: Almería 302" className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-2 text-sm font-medium text-gray-800" />
                </label>
                <label className="text-xs font-bold text-gray-500">이름 (선택)
                    <input value={name} onChange={e => setName(e.target.value)} maxLength={30} placeholder="예: 김민수" className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-2 text-sm" />
                </label>
            </div>
            <textarea value={message} onChange={e => setMessage(e.target.value)} rows={2} maxLength={300} placeholder="자세한 내용 (예: 2층 욕실 수건 4장 부탁드려요)" className="mt-2 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
            <button disabled={status === 'sending'} className="mt-3 w-full h-11 rounded-xl bg-primary-700 hover:bg-primary-800 disabled:opacity-60 text-white font-bold">
                {status === 'sending' ? '보내는 중…' : '요청 보내기'}
            </button>
        </form>
    );
};

// ───────── 첫 화면 요약용 (휴대폰·PC 첫 화면 작은 배지) ─────────
export const koreaCallShort = (now: Date) => {
    const kst = timeParts('Asia/Seoul', now);
    const weekend = kst.wd === 'Sat' || kst.wd === 'Sun' || (kst.wd === 'Fri' && kst.h >= 18);
    if (weekend) return { icon: '🌙', ko: '한국은 주말', es: 'Fin de semana en Corea', tone: 'bg-gray-100 text-gray-600' };
    if (kst.h === 12) return { icon: '🍱', ko: '한국 점심시간', es: 'Almuerzo en Corea', tone: 'bg-amber-50 text-amber-700' };
    if (kst.h >= 9 && kst.h < 18) return { icon: '🟢', ko: '한국 통화 OK', es: 'Buen momento para llamar', tone: 'bg-primary-50 text-primary-700' };
    if (kst.h >= 18 && kst.h < 22) return { icon: '🌆', ko: '한국 퇴근 후', es: 'Tarde en Corea', tone: 'bg-orange-50 text-orange-700' };
    return { icon: '🌙', ko: '한국은 밤·새벽', es: 'Noche en Corea', tone: 'bg-gray-100 text-gray-600' };
};

export const nextHoliday = (today = mexicoToday()) => {
    const h = HOLIDAYS.find(x => (x[1] || x[0]) >= today);
    if (!h) return null;
    const days = Math.round((Date.parse(`${h[0]}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
    return { name: h[3], country: h[2], days, dd: days <= 0 ? '오늘' : days === 1 ? '내일' : `D-${days}` };
};
