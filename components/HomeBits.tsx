import React, { useEffect, useMemo, useState } from 'react';
import type { GalleryMediaItem, GalleryImage } from '../types';
import { SunIcon, CloudIcon, CloudRainIcon, SnowIcon } from './icons';
import { getWeatherInfo, type WeatherInfo, type CityWeather } from '../services/weatherService';
import { getRates, readCachedRates, type Rates } from '../services/exchangeRates';
import { useLang } from '../services/lang';
import { koreaCallShort, nextHoliday } from './DesktopLifeExtraCards';

// 휴대폰·PC 첫 화면이 같이 쓰는 조각들
// - 숙소 사진, 혜택 칩, 시계+환율 카드, 오늘의 늘봄 식당, 오늘 상태 배지

export const FALLBACK_HERO = 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?q=80&w=2070&auto=format&fit=crop';

// 숙소 사진: 관리자 "사진 관리"에서 보이게 한 사진 중 숙소(guesthouse) 사진 먼저, 정한 순서대로
// → 맨 앞 사진이 첫 화면 큰 사진이 됩니다
export const useGuestPhotos = (galleryMedia: GalleryMediaItem[]) => useMemo(
    () => galleryMedia
        .filter((m): m is GalleryImage => m.type === 'image' && m.isVisible !== false && !!m.url)
        .sort((a, b) => (a.category === b.category ? (a.order ?? 0) - (b.order ?? 0) : a.category === 'guesthouse' ? -1 : 1)),
    [galleryMedia],
);

// 첫 화면용: 숙소 사진과 식당 사진을 번갈아 섞음 (숙소 → 식당 → 숙소 …)
export const useMixedPhotos = (galleryMedia: GalleryMediaItem[]) => useMemo(() => {
    const imgs = galleryMedia
        .filter((m): m is GalleryImage => m.type === 'image' && m.isVisible !== false && !!m.url)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const g = imgs.filter(m => m.category === 'guesthouse');
    const r = imgs.filter(m => m.category !== 'guesthouse');
    const out: GalleryImage[] = [];
    for (let i = 0; i < Math.max(g.length, r.length); i++) {
        if (g[i]) out.push(g[i]);
        if (r[i]) out.push(r[i]);
    }
    return out;
}, [galleryMedia]);

// 일정 시간마다 1씩 늘어나는 순번 (화면이 안 보일 때는 멈춤)
export const useTicker = (ms: number, enabled = true) => {
    const [n, setN] = useState(0);
    useEffect(() => {
        if (!enabled) return;
        const id = setInterval(() => { if (!document.hidden) setN(x => x + 1); }, ms);
        return () => clearInterval(id);
    }, [ms, enabled]);
    return n;
};

// 사진이 바뀔 때 부드럽게 겹쳐 바뀌는 이미지 (부모는 relative + 크기 지정)
export const FadePhoto: React.FC<{ src: string; alt?: string; className?: string }> = ({ src, alt = '', className = '' }) => {
    const [layers, setLayers] = useState<{ src: string; shown: boolean }[]>([{ src, shown: true }]);
    useEffect(() => {
        setLayers(ls => (ls[ls.length - 1]?.src === src ? ls : [...ls.slice(-1), { src, shown: false }]));
    }, [src]);
    const onLoad = (s: string) => setLayers(ls => ls.map(l => (l.src === s ? { ...l, shown: true } : l)));
    return (
        <>
            {layers.map((l, i) => (
                <img key={l.src} src={l.src} alt={alt} draggable={false} onLoad={() => onLoad(l.src)}
                    className={`absolute inset-0 w-full h-full object-cover select-none pointer-events-none transition-opacity duration-1000 ${l.shown || i === 0 ? 'opacity-100' : 'opacity-0'} ${className}`} />
            ))}
        </>
    );
};

const useT = () => {
    const { lang } = useLang();
    return { lang, t: (ko: string, es: string) => (lang === 'es' ? es : ko) };
};

// ───────── 혜택 칩 ─────────
const PERKS: [string, string, string][] = [
    ['✈️', '공항 픽업', 'Recogida aeropuerto'],
    ['🍚', '한식 뷔페', 'Buffet coreano'],
    ['🧺', '청소·세탁 주 5일', 'Limpieza 5 días'],
    ['🔥', '주말 바베큐', 'BBQ fin de semana'],
    ['📶', 'Wi-Fi', 'Wi-Fi'],
];

export const PerkChips: React.FC<{ max?: number; className?: string; onClick?: () => void }> = ({ max = PERKS.length, className = '', onClick }) => {
    const { t } = useT();
    return (
        <div className={`flex flex-wrap gap-1.5 ${className}`}>
            {PERKS.slice(0, max).map(([ic, ko, es]) => (
                <button key={ko} type="button" onClick={onClick} className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white text-gray-900 text-[11px] sm:text-xs font-bold whitespace-nowrap shadow-sm">
                    {ic} {t(ko, es)}
                </button>
            ))}
        </div>
    );
};

// ───────── 시계 + 환율 한 장 ─────────
const MoonGlyph: React.FC<{ className?: string }> = ({ className }) => (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d="M20.4 14.6A8.5 8.5 0 0 1 9.4 3.6a8.5 8.5 0 1 0 11 11Z" /></svg>
);
const weatherIcon = (condition: string, className: string, light = false, night = false) => {
    const c = (condition || '').toLowerCase();
    if (c.includes('비') || c.includes('소나기') || c.includes('rain')) return <CloudRainIcon className={`${className} ${light ? 'text-sky-100' : 'text-sky-500'}`} />;
    if (c.includes('눈') || c.includes('snow')) return <SnowIcon className={`${className} ${light ? 'text-white' : 'text-cyan-400'}`} />;
    if (c.includes('구름') || c.includes('흐림') || c.includes('안개') || c.includes('cloud') || c.includes('overcast')) return <CloudIcon className={`${className} ${light ? 'text-white' : 'text-gray-400'}`} />;
    if (night) return <MoonGlyph className={`${className} ${light ? 'text-amber-100' : 'text-indigo-400'}`} />;
    return <SunIcon className={`${className} ${light ? 'text-amber-200' : 'text-orange-400'}`} />;
};

// 시간대별 하늘 (그 도시의 현재 시각 기준)
type Phase = 'night' | 'dawn' | 'morning' | 'day' | 'golden' | 'sunset';
const hourIn = (d: Date, timeZone: string) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
    return (Number(p.find(x => x.type === 'hour')?.value) % 24) + Number(p.find(x => x.type === 'minute')?.value) / 60;
};
// 해 뜨고 지는 시각(대략): 연중 평균 ± 계절 폭, 하지(6/21)에 해가 가장 일찍 뜨고 늦게 짐
const SUN: Record<string, { rise: [number, number]; set: [number, number] }> = {
    'Asia/Seoul': { rise: [6.42, 1.25], set: [18.58, 1.33] },        // 12월 07:40/17:15 · 6월 05:10/19:55
    'America/Monterrey': { rise: [7.03, 0.47], set: [19.15, 1.1] },  // 12월 07:30/18:05 · 6월 06:35/20:15
};
const dayOfYear = (d: Date, timeZone: string) => {
    const [y, m, dd] = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d).split('-').map(Number);
    return Math.round((Date.UTC(y, m - 1, dd) - Date.UTC(y, 0, 1)) / 86400000) + 1;
};
const skyPhaseAt = (d: Date, timeZone: string): Phase => {
    const h = hourIn(d, timeZone);
    const sun = SUN[timeZone] || { rise: [6.5, 0], set: [18.5, 0] };
    const season = Math.cos((2 * Math.PI * (dayOfYear(d, timeZone) - 172)) / 365); // 6월 +1 · 12월 -1
    const sr = sun.rise[0] - sun.rise[1] * season;
    const ss = sun.set[0] + sun.set[1] * season;
    return h < sr - 0.8 ? 'night' : h < sr + 0.6 ? 'dawn' : h < sr + 3.5 ? 'morning' : h < ss - 2.5 ? 'day'
        : h < ss - 0.6 ? 'golden' : h < ss + 0.5 ? 'sunset' : 'night';
};
const SKY: Record<Phase, { bg: string; ko: string; es: string }> = {
    night:   { bg: 'linear-gradient(160deg,#0b1026 0%,#1b2559 55%,#2e3a7a 100%)', ko: '밤', es: 'Noche' },
    dawn:    { bg: 'linear-gradient(170deg,#3b3f8f 0%,#9a6fb0 45%,#f7a88b 100%)', ko: '새벽', es: 'Amanecer' },
    morning: { bg: 'linear-gradient(170deg,#4aa8e8 0%,#7cc4f0 55%,#ffd9a0 100%)', ko: '아침', es: 'Mañana' },
    day:     { bg: 'linear-gradient(170deg,#1e88e5 0%,#42a5f5 55%,#90caf9 100%)', ko: '낮', es: 'Día' },
    golden:  { bg: 'linear-gradient(170deg,#3f8fd6 0%,#f0b86a 70%,#f59e4a 100%)', ko: '오후', es: 'Tarde' },
    sunset:  { bg: 'linear-gradient(170deg,#45357a 0%,#d4577a 50%,#f79d4d 100%)', ko: '노을', es: 'Atardecer' },
};

const SkyArt: React.FC<{ phase: Phase; cloudy: boolean }> = ({ phase, cloudy }) => {
    const night = phase === 'night';
    const sunPos: Record<Phase, [number, number]> = { night: [82, 26], dawn: [84, 34], morning: [82, 28], day: [80, 24], golden: [82, 30], sunset: [84, 34] };
    const [cx, cy] = sunPos[phase];
    return (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden>
            <defs>
                <radialGradient id={`glow-${phase}`}>
                    <stop offset="0%" stopColor={night ? '#fff8dc' : '#fff3b0'} stopOpacity="0.9" />
                    <stop offset="100%" stopColor={night ? '#fff8dc' : '#ffcc66'} stopOpacity="0" />
                </radialGradient>
            </defs>
            {(night || phase === 'dawn') && [[12, 18], [28, 10], [44, 24], [60, 8], [20, 40], [52, 44], [8, 62], [38, 58], [66, 34], [90, 52]].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 0.9 : 0.55} fill="#fff" opacity={phase === 'dawn' ? 0.35 : 0.8} />
            ))}
            <circle cx={cx} cy={cy} r={night ? 16 : 22} fill={`url(#glow-${phase})`} />
            {night ? (
                <g>
                    <circle cx={cx} cy={cy} r="7" fill="#fdf6d8" />
                    <circle cx={cx + 3.2} cy={cy - 2.2} r="6.2" fill="#1b2559" />
                </g>
            ) : (
                <circle cx={cx} cy={cy} r="7.5" fill={phase === 'sunset' || phase === 'dawn' ? '#ffb15c' : '#ffe27a'} opacity="0.95" />
            )}
            {!night && <path d="M0 88 Q20 80 38 86 T72 84 T100 82 V100 H0Z" fill="#ffffff" opacity="0.08" />}
            {cloudy && (
                <g fill="#ffffff" opacity={night ? 0.18 : 0.45}>
                    <ellipse cx="60" cy="34" rx="16" ry="6" /><ellipse cx="70" cy="30" rx="10" ry="6" />
                    <ellipse cx="24" cy="70" rx="14" ry="5" /><ellipse cx="32" cy="67" rx="8" ry="5" />
                </g>
            )}
        </svg>
    );
};
const fmtTime = (d: Date, timeZone: string) => new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }).format(d);
const fmtDate = (d: Date, timeZone: string) => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone }).format(d);
const fmtNum = (n: number, digits: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const ClockRatesCard: React.FC<{ size?: 'pc' | 'mobile' }> = ({ size = 'pc' }) => {
    const { t } = useT();
    const pc = size === 'pc';
    const [now, setNow] = useState(new Date());
    const [weather, setWeather] = useState<WeatherInfo | null>(null);
    const [rates, setRates] = useState<Rates | null>(() => readCachedRates());
    useEffect(() => {
        let alive = true;
        const loadW = () => getWeatherInfo().then(w => { if (alive && w) setWeather(w); });
        const loadR = () => getRates().then(r => { if (alive) setRates(r); }).catch(() => {});
        loadW(); loadR();
        const wt = setInterval(loadW, 30 * 60 * 1000);
        const rt = setInterval(loadR, 60 * 60 * 1000);
        const ct = setInterval(() => setNow(new Date()), pc ? 1000 : 15000);
        return () => { alive = false; clearInterval(wt); clearInterval(rt); clearInterval(ct); };
    }, [pc]);

    const city = (label: string, tz: string, w: CityWeather | undefined, href: string) => {
        const phase = skyPhaseAt(now, tz);
        const sky = SKY[phase];
        const cloudy = !!w && /구름|흐림|안개|비|눈|소나기|뇌우|cloud|overcast|rain|snow/i.test(w.weather);
        return (
            <a
                href={href} target="_blank" rel="noopener noreferrer"
                className={`relative flex flex-col justify-between min-w-0 min-h-0 overflow-clip rounded-2xl ${pc ? 'p-3.5 xl:p-4' : 'p-3'} text-white hover:brightness-105 transition`}
                style={{ background: sky.bg }}
            >
                <SkyArt phase={phase} cloudy={cloudy} />
                <p className="relative min-w-0 text-[10px] sm:text-[11px] font-black tracking-[0.12em] text-white/90 whitespace-nowrap">{label}</p>
                {!pc ? (
                    // 휴대폰: 칸이 좁아 시간 → 날씨 → 날짜를 한 줄씩 아래로
                    <div className="relative mt-3 min-w-0">
                        <p className="text-[30px] font-black tabular-nums tracking-tight leading-none drop-shadow-sm">{fmtTime(now, tz)}</p>
                        {w && (
                            <div className="mt-2 flex items-center gap-1.5 min-w-0" title={w.weather}>
                                <span className="shrink-0 flex items-center gap-1 rounded-lg bg-white/20 backdrop-blur-sm ring-1 ring-white/25 px-1.5 py-0.5">
                                    {weatherIcon(w.weather, 'w-4 h-4', true, phase === 'night')}
                                    <span className="text-[13px] font-black tabular-nums leading-none">{w.temp}°</span>
                                </span>
                                <span className="text-[11px] font-bold text-white/90 truncate">{w.weather}</span>
                            </div>
                        )}
                        <p className="mt-1.5 text-[10.5px] font-medium text-white/80 truncate">{fmtDate(now, tz)} · {t(sky.ko, sky.es)}</p>
                    </div>
                ) : (
                <div className="relative">
                    <div className="flex items-end justify-between gap-2">
                        <p className={`${pc ? 'text-4xl xl:text-[44px]' : 'text-[28px]'} font-black tabular-nums tracking-tight leading-none drop-shadow-sm`}>{fmtTime(now, tz)}</p>
                        {w && (
                            <div className={`shrink-0 flex items-center gap-1 rounded-xl bg-white/20 backdrop-blur-sm ring-1 ring-white/25 ${pc ? 'px-2 py-1' : 'px-1.5 py-0.5'}`} title={w.weather}>
                                {weatherIcon(w.weather, pc ? 'w-6 h-6' : 'w-5 h-5', true, phase === 'night')}
                                <span className={`${pc ? 'text-lg' : 'text-[15px]'} font-black tabular-nums leading-none`}>{w.temp}°</span>
                            </div>
                        )}
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-white/85 whitespace-nowrap truncate">{fmtDate(now, tz)} · {t(sky.ko, sky.es)}{w ? ` · ${w.weather}` : ''}</p>
                </div>
                )}
            </a>
        );
    };
    const items = rates ? [
        { top: '1 USD', value: fmtNum(rates.mxn, 2), unit: 'MXN' },
        { top: '1,000 KRW', value: fmtNum((rates.mxn / rates.krw) * 1000, 2), unit: 'MXN' },
        { top: '1 MXN', value: fmtNum(rates.krw / rates.mxn, 1), unit: 'KRW' },
    ] : null;
    const updated = rates ? new Date(rates.updated) : null;

    return (
        <div className={`rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] ${pc ? 'p-3.5 xl:p-4' : 'p-3'} flex flex-col min-h-0`}>
            <div className={`grid grid-cols-2 ${pc ? 'gap-2.5 flex-1 min-h-0' : 'gap-2'}`}>
                {city('SEOUL', 'Asia/Seoul', weather?.seoul, 'https://www.google.com/search?q=%EC%84%9C%EC%9A%B8+%EB%82%A0%EC%94%A8')}
                {city('MONTERREY', 'America/Monterrey', weather?.monterrey, 'https://www.google.com/search?q=Monterrey+weather')}
            </div>
            <div className={`${pc ? 'mt-2.5 px-1' : 'mt-2.5 px-1'} shrink-0`}>
                <p className="text-[10px] font-bold text-gray-400 mb-1">{t('오늘의 환율', 'Tipo de cambio')}{updated && ` · ${updated.getMonth() + 1}/${updated.getDate()}`}</p>
                <div className="grid grid-cols-3 text-center">
                    {(items || [null, null, null]).map((it, i) => (
                        <div key={i} className="min-w-0">
                            {it ? (
                                <>
                                    <p className="text-[10px] text-gray-400">{it.top}</p>
                                    <p className={`${pc ? 'text-lg xl:text-xl' : 'text-base'} font-black text-gray-900 tabular-nums leading-tight whitespace-nowrap`}>
                                        {it.value} <span className="text-[10px] font-bold text-gray-400">{it.unit}</span>
                                    </p>
                                </>
                            ) : <span className="inline-block h-8 w-14 rounded bg-gray-100 animate-pulse" />}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

// ───────── 오늘의 늘봄 식당 ─────────
// 운영: 월~토 조식 06:00-08:00 / 석식 18:00-20:30, 일요일 석식은 20:00까지 · 토요일 저녁 특식
const PRICES = { breakfast: '$150', dinner: '$250', special: '$350' };

const mtyNow = (d: Date) => {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Monterrey', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false }).formatToParts(d);
    const g = (k: string) => p.find(x => x.type === k)?.value || '';
    return { min: (Number(g('hour')) % 24) * 60 + Number(g('minute')), wd: g('weekday') };
};

export const restaurantStatus = (now: Date) => {
    const { min, wd } = mtyNow(now);
    const dinnerEnd = wd === 'Sun' ? 20 * 60 : 20 * 60 + 30;
    const endLabel = wd === 'Sun' ? '20:00' : '20:30';
    const sat = wd === 'Sat';
    if (min < 6 * 60) return { open: false, ko: '조식 06:00부터', es: 'Desayuno desde 06:00', sat };
    if (min < 8 * 60) return { open: true, ko: '조식 운영 중 · 08:00까지', es: 'Desayuno hasta 08:00', sat };
    if (min < 18 * 60) return { open: false, ko: sat ? '오늘 저녁 토요일 특식 · 18:00부터' : '석식 18:00부터', es: 'Cena desde 18:00', sat };
    if (min < dinnerEnd) return { open: true, ko: `${sat ? '토요일 특식' : '석식'} 운영 중 · ${endLabel}까지`, es: `Cena hasta ${endLabel}`, sat };
    return { open: false, ko: '오늘 마감 · 내일 조식 06:00', es: 'Cerrado · mañana 06:00', sat };
};

const useNow = (ms = 60000) => {
    const [now, setNow] = useState(new Date());
    useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
    return now;
};

// PC 첫 화면 식당 카드 (사진형): 왼쪽 식당 사진 + 지금 상태, 오른쪽 운영시간·가격 + 식사 예약
// 아래 위치 카드(지도 왼쪽 + 정보 오른쪽)와 같은 짜임
export const RestaurantCard: React.FC<{ onOpen?: () => void; onReserve?: () => void }> = ({ onOpen, onReserve }) => {
    const { t } = useT();
    const now = useNow();
    const s = restaurantStatus(now);
    const isSun = mtyNow(now).wd === 'Sun';
    const row = 'flex items-center justify-between gap-2 rounded-lg px-2 xl:px-2.5 py-1.5 xl:py-2 text-[12px] xl:text-[13px] whitespace-nowrap';
    return (
        <div className="rounded-3xl bg-white ring-1 ring-black/5 shadow-sm overflow-hidden flex min-h-0">
            <button type="button" onClick={onOpen} className="relative w-[32%] xl:w-[42%] shrink-0 bg-gray-200 text-left" aria-label={t('늘봄 식당 안내', 'Restaurante Neulbom')}>
                <img src="/services/restaurant.jpg" alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-gray-800 shadow-sm whitespace-nowrap">🍚 {t('늘봄 식당', 'Restaurante')}</span>
                <p className="absolute left-3 right-3 bottom-3 text-white text-[12px] xl:text-[13px] font-bold leading-snug">
                    {s.open ? <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 mr-1.5 align-middle animate-pulse" /> : '⏰ '}{t(s.ko, s.es)}
                </p>
            </button>
            <div className="flex-1 min-w-0 p-3 xl:p-5 flex flex-col">
                <button type="button" onClick={onOpen} className="text-left text-[11px] font-black tracking-wider text-orange-500 hover:underline">
                    {t('늘봄 식당 (운영시간)', 'RESTAURANTE · HORARIO')}
                </button>
                <div className="mt-2 space-y-1.5 min-h-0">
                    <div className={`${row} bg-slate-50`}>
                        <span className="text-gray-600 truncate"><span className="hidden xl:inline">🌅 </span>{t('조식', 'Desayuno')} <b className="text-gray-900 tabular-nums">06:00–08:00</b></span><b>{PRICES.breakfast}</b>
                    </div>
                    <div className={`${row} bg-slate-50`}>
                        <span className="text-gray-600 truncate"><span className="hidden xl:inline">🌙 </span>{t('석식', 'Cena')} <b className="text-gray-900 tabular-nums">18:00–{isSun ? '20:00' : '20:30'}</b></span><b>{PRICES.dinner}</b>
                    </div>
                    <div className={`${row} ${s.sat ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-700'}`}>
                        <span className="truncate">★ {t('토요일 특식', 'Sábado')} <b className="hidden xl:inline">{t('삼겹살·소고기', 'carne asada')}</b></span><b>{PRICES.special}</b>
                    </div>
                </div>
                <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                    <p className="text-[11px] text-gray-400 truncate">{t('일요일 석식 20:00까지', 'Domingo: cena hasta 20:00')}</p>
                    {onReserve && (
                        <button type="button" onClick={onReserve} className="shrink-0 h-9 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[13px] font-bold whitespace-nowrap">
                            {t('식사 예약 ›', 'Reservar ›')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

// ───────── 오늘 상태 (식당 · 한국 통화 · 다음 휴일) ─────────
export const TodayMiniCards: React.FC<{ onOpenRestaurant?: () => void; hideRestaurant?: boolean }> = ({ onOpenRestaurant, hideRestaurant }) => {
    const { t } = useT();
    const now = useNow();
    const s = restaurantStatus(now);
    const call = koreaCallShort(now);
    const h = nextHoliday();
    return (
        <div className={`grid gap-2 ${hideRestaurant ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {!hideRestaurant && <button type="button" onClick={onOpenRestaurant} className="rounded-2xl bg-orange-50 ring-1 ring-orange-100 p-3 text-left min-w-0">
                <p className="text-[11px] font-bold text-orange-600">🍚 {t('늘봄 식당', 'Restaurante')}</p>
                <p className={`text-[13px] font-black mt-0.5 leading-snug ${s.open ? 'text-primary-700' : 'text-gray-900'}`}>{s.open ? '● ' : ''}{t(s.ko, s.es)}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{t('조식', 'Desayuno')} {PRICES.breakfast} · {t('석식', 'Cena')} {PRICES.dinner}</p>
            </button>}
            <div className={`rounded-2xl p-3 ring-1 ring-black/5 min-w-0 ${call.tone}`}>
                <p className="text-[11px] font-bold opacity-80">📞 {t('한국 통화', 'Llamar a Corea')}</p>
                <p className="text-[13px] font-black mt-0.5 leading-snug text-gray-900">{call.icon} {t(call.ko, call.es)}</p>
                {h && <p className="text-[11px] text-gray-500 mt-0.5 truncate">🗓 {h.name} {h.dd}</p>}
            </div>
        </div>
    );
};

export const TodayStatusChips: React.FC<{ onClick?: () => void }> = ({ onClick }) => {
    const { t } = useT();
    const now = useNow();
    const call = koreaCallShort(now);
    const h = nextHoliday();
    const holTone = h?.country === 'KR' ? 'bg-sky-50 text-sky-700' : h?.country === 'BOTH' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700';
    return (
        <div className="flex flex-wrap gap-2 text-xs font-bold">
            <button type="button" onClick={onClick} className={`px-2.5 py-1 rounded-full ${call.tone} hover:brightness-95`}>{call.icon} {t(call.ko, call.es)}</button>
            {h && <button type="button" onClick={onClick} className={`px-2.5 py-1 rounded-full ${holTone} hover:brightness-95 truncate max-w-full`}>🗓 {h.name} {h.dd}</button>}
        </div>
    );
};
