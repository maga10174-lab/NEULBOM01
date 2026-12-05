import React, { useEffect, useMemo, useState } from 'react';
import type { GalleryMediaItem, GalleryImage } from '../types';
import { SunIcon, CloudIcon, CloudRainIcon, SnowIcon } from './icons';
import { getWeatherInfo, type WeatherInfo } from '../services/weatherService';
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

const useT = () => {
    const { lang } = useLang();
    return { lang, t: (ko: string, es: string) => (lang === 'es' ? es : ko) };
};

// ───────── 혜택 칩 ─────────
const PERKS: [string, string, string][] = [
    ['✈️', '공항 픽업', 'Recogida aeropuerto'],
    ['🍚', '한식 뷔페', 'Buffet coreano'],
    ['🧺', '매일 청소·세탁', 'Limpieza diaria'],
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
const weatherIcon = (condition: string, className: string) => {
    const c = (condition || '').toLowerCase();
    if (c.includes('비') || c.includes('rain')) return <CloudRainIcon className={`${className} text-sky-500`} />;
    if (c.includes('눈') || c.includes('snow')) return <SnowIcon className={`${className} text-cyan-400`} />;
    if (c.includes('구름') || c.includes('흐림') || c.includes('안개') || c.includes('cloud') || c.includes('overcast')) return <CloudIcon className={`${className} text-gray-400`} />;
    return <SunIcon className={`${className} text-orange-400`} />;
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

    const city = (label: string, color: string, tz: string, w: WeatherInfo['seoul'] | undefined, href: string) => (
        <a href={href} target="_blank" rel="noopener noreferrer" className="min-w-0 block hover:opacity-80">
            <p className={`text-[10px] sm:text-[11px] font-bold tracking-widest ${color} flex items-center gap-1 whitespace-nowrap`}>
                {label}{w && <> · {weatherIcon(w.weather, 'w-3.5 h-3.5 inline')} {w.temp}°</>}
            </p>
            <p className={`${pc ? 'text-4xl xl:text-5xl' : 'text-[28px]'} font-black tabular-nums tracking-tight leading-tight text-gray-900`}>{fmtTime(now, tz)}</p>
            <p className="text-[11px] text-gray-400">{fmtDate(now, tz)}</p>
        </a>
    );
    const items = rates ? [
        { top: '1 USD', value: fmtNum(rates.mxn, 2), unit: 'MXN' },
        { top: '1,000 KRW', value: fmtNum((rates.mxn / rates.krw) * 1000, 2), unit: 'MXN' },
        { top: '1 MXN', value: fmtNum(rates.krw / rates.mxn, 1), unit: 'KRW' },
    ] : null;
    const updated = rates ? new Date(rates.updated) : null;

    return (
        <div className={`rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] ${pc ? 'p-5 xl:p-6' : 'p-4'} flex flex-col justify-between min-h-0`}>
            <div className="grid grid-cols-2 divide-x divide-gray-100">
                {city('SEOUL', 'text-sky-600', 'Asia/Seoul', weather?.seoul, 'https://www.google.com/search?q=%EC%84%9C%EC%9A%B8+%EB%82%A0%EC%94%A8')}
                <div className="pl-4 xl:pl-5 min-w-0">{city('MONTERREY', 'text-primary-700', 'America/Monterrey', weather?.monterrey, 'https://www.google.com/search?q=Monterrey+weather')}</div>
            </div>
            <div className={`${pc ? 'mt-3 pt-3' : 'mt-2.5 pt-2.5'} border-t border-gray-100`}>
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

export const RestaurantCard: React.FC<{ onOpen?: () => void }> = ({ onOpen }) => {
    const { t } = useT();
    const now = useNow();
    const s = restaurantStatus(now);
    const isSun = mtyNow(now).wd === 'Sun';
    return (
        <div className="rounded-3xl bg-orange-50 ring-1 ring-orange-100 p-5 xl:p-6 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={onOpen} className="font-black text-gray-900 hover:underline whitespace-nowrap">🍚 {t('오늘의 늘봄 식당', 'Restaurante Neulbom')}</button>
                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap truncate ${s.open ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 ring-1 ring-orange-100'}`}>
                    {s.open ? '● ' : ''}{t(s.ko, s.es)}
                </span>
            </div>
            <div className="mt-3 flex-1 grid grid-cols-3 gap-2 xl:gap-3 text-center min-h-0">
                <div className="rounded-2xl bg-white flex flex-col items-center justify-center py-2">
                    <p className="text-[11px] text-gray-500">{t('조식', 'Desayuno')}</p>
                    <p className="font-black text-gray-900 tabular-nums text-sm xl:text-base">06:00–08:00</p>
                    <p className="text-sm font-bold text-orange-600">{PRICES.breakfast}</p>
                </div>
                <div className="rounded-2xl bg-white flex flex-col items-center justify-center py-2">
                    <p className="text-[11px] text-gray-500">{t('석식', 'Cena')}</p>
                    <p className="font-black text-gray-900 tabular-nums text-sm xl:text-base">18:00–{isSun ? '20:00' : '20:30'}</p>
                    <p className="text-sm font-bold text-orange-600">{PRICES.dinner}</p>
                </div>
                <div className={`rounded-2xl flex flex-col items-center justify-center py-2 ${s.sat ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-700'}`}>
                    <p className="text-[11px] font-bold opacity-90">★ {t('토요일 특식', 'Sábado especial')}</p>
                    <p className="font-black text-sm xl:text-base">{t('삼겹살·소고기', 'Carne asada')}</p>
                    <p className="text-sm font-bold">{PRICES.special}</p>
                </div>
            </div>
        </div>
    );
};

// ───────── 오늘 상태 (식당 · 한국 통화 · 다음 휴일) ─────────
export const TodayMiniCards: React.FC<{ onOpenRestaurant?: () => void }> = ({ onOpenRestaurant }) => {
    const { t } = useT();
    const now = useNow();
    const s = restaurantStatus(now);
    const call = koreaCallShort(now);
    const h = nextHoliday();
    return (
        <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onOpenRestaurant} className="rounded-2xl bg-orange-50 ring-1 ring-orange-100 p-3 text-left min-w-0">
                <p className="text-[11px] font-bold text-orange-600">🍚 {t('오늘 식당', 'Restaurante')}</p>
                <p className={`text-[13px] font-black mt-0.5 leading-snug ${s.open ? 'text-primary-700' : 'text-gray-900'}`}>{s.open ? '● ' : ''}{t(s.ko, s.es)}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{t('조식', 'Desayuno')} {PRICES.breakfast} · {t('석식', 'Cena')} {PRICES.dinner}</p>
            </button>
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
