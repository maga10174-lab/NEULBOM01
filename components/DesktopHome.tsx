import React, { useEffect, useMemo, useState } from 'react';
import type { GalleryMediaItem, GalleryImage, RecommendationItem, RecommendationCategory } from '../types';
import { HomeIcon, InfoIcon, MapPinIcon, CheckCircleIcon, SparkleIcon, NewspaperIcon, CameraIcon, CalendarIcon, UserIcon, SunIcon, CloudIcon, CloudRainIcon, SnowIcon } from './icons';
import { useHeadlines } from './NewsHeadlines';
import { timeAgo } from '../services/newsService';
import { getWeatherInfo, type WeatherInfo } from '../services/weatherService';
import { getRates, readCachedRates, type Rates } from '../services/exchangeRates';
import { useLang } from '../services/lang';
import { DesktopLifeSection } from './DesktopLifeSection';

// PC(가로 1024px 이상) 첫 화면 — 대시보드형
// 왼쪽 메뉴 + 오른쪽 카드(큰 사진 / 서울·몬테레이 시계 / 환율 / 주변 추천 / 뉴스)를 한 화면에 모두 보여 줌.
// 휴대폰·태블릿은 기존 화면 그대로 (Dashboard.tsx 의 Introduction).

const HERO_IMG = 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?q=80&w=2070&auto=format&fit=crop';
const KAKAO_URL = 'https://open.kakao.com/o/g6Ay0C4h';

const weatherIcon = (condition: string, className: string) => {
    const c = (condition || '').toLowerCase();
    if (c.includes('비') || c.includes('rain')) return <CloudRainIcon className={`${className} text-sky-400`} />;
    if (c.includes('눈') || c.includes('snow')) return <SnowIcon className={`${className} text-cyan-300`} />;
    if (c.includes('구름') || c.includes('흐림') || c.includes('안개') || c.includes('cloud') || c.includes('overcast')) return <CloudIcon className={`${className} text-gray-400`} />;
    return <SunIcon className={`${className} text-orange-400`} />;
};

const fmtTime = (d: Date, timeZone: string) => new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }).format(d);
const fmtDate = (d: Date, timeZone: string) => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone }).format(d);
const fmtNum = (n: number, digits: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const CARD = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04]';

// 서울·몬테레이 시계 + 날씨
const ClockCards: React.FC = () => {
    const [now, setNow] = useState(new Date());
    const [weather, setWeather] = useState<WeatherInfo | null>(null);
    useEffect(() => {
        let alive = true;
        const load = () => getWeatherInfo().then(w => { if (alive && w) setWeather(w); });
        load();
        const wt = setInterval(load, 30 * 60 * 1000);
        const ct = setInterval(() => setNow(new Date()), 1000);
        return () => { alive = false; clearInterval(wt); clearInterval(ct); };
    }, []);

    const city = (label: string, tz: string, w: WeatherInfo['seoul'] | undefined, href: string, dark: boolean) => (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`group flex flex-col justify-between p-5 xl:p-6 min-h-0 min-w-0 transition-transform hover:-translate-y-0.5 ${dark ? 'rounded-3xl bg-primary-700 text-white shadow-lg shadow-primary-900/20' : CARD}`}
        >
            <p className={`text-xs font-bold tracking-[0.2em] ${dark ? 'text-primary-200' : 'text-gray-400'}`}>{label}</p>
            <p className="text-4xl xl:text-6xl font-black tabular-nums tracking-tight leading-none">{fmtTime(now, tz)}</p>
            <div className={`flex items-center justify-between gap-2 text-sm whitespace-nowrap ${dark ? 'text-primary-100' : 'text-gray-500'}`}>
                <span className="flex items-center gap-1.5">
                    {w ? <>{weatherIcon(w.weather, 'w-5 h-5')}<span className="font-bold">{w.temp}°</span></> : <span className="opacity-60">날씨 ›</span>}
                </span>
                <span className="text-xs opacity-80 truncate">{fmtDate(now, tz)}</span>
            </div>
        </a>
    );

    return (
        <div className="grid grid-cols-2 gap-5 min-h-0">
            {city('SEOUL', 'Asia/Seoul', weather?.seoul, 'https://www.google.com/search?q=%EC%84%9C%EC%9A%B8+%EB%82%A0%EC%94%A8', false)}
            {city('MONTERREY', 'America/Monterrey', weather?.monterrey, 'https://www.google.com/search?q=Monterrey+weather', true)}
        </div>
    );
};

// 오늘의 환율 (밝은 카드)
const RatesCard: React.FC = () => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const [rates, setRates] = useState<Rates | null>(() => readCachedRates());
    useEffect(() => {
        let alive = true;
        const load = () => getRates().then(r => { if (alive) setRates(r); }).catch(() => {});
        load();
        const timer = setInterval(load, 60 * 60 * 1000);
        return () => { alive = false; clearInterval(timer); };
    }, []);
    const items = rates ? [
        { top: '1 USD', value: fmtNum(rates.mxn, 2), unit: 'MXN', sub: t('달러 → 페소', 'USD → MXN') },
        { top: '1,000 KRW', value: fmtNum((rates.mxn / rates.krw) * 1000, 2), unit: 'MXN', sub: t('원화 → 페소', 'KRW → MXN') },
        { top: '1 MXN', value: fmtNum(rates.krw / rates.mxn, 1), unit: 'KRW', sub: t('페소 → 원화', 'MXN → KRW') },
    ] : null;
    const updated = rates ? new Date(rates.updated) : null;

    return (
        <div className={`${CARD} p-6 flex flex-col min-h-0`}>
            <div className="flex items-center justify-between">
                <p className="font-black text-gray-900">{t('오늘의 환율', 'Tipo de cambio')} {lang === 'both' && <span className="text-sm font-bold text-gray-400">Tipo de cambio</span>}</p>
                {updated && <p className="text-xs text-gray-400">{updated.getMonth() + 1}/{updated.getDate()} {t('기준', '')}</p>}
            </div>
            <div className="mt-4 flex-1 grid grid-cols-3 gap-3">
                {(items || [null, null, null]).map((it, i) => (
                    <div key={i} className="rounded-2xl bg-gray-50 flex flex-col items-center justify-center text-center py-3">
                        {it ? (
                            <>
                                <p className="text-xs text-gray-500 font-medium">{it.top}</p>
                                <p className="text-xl xl:text-[28px] font-black text-gray-900 tabular-nums leading-tight">{it.value}</p>
                                <p className="text-[11px] text-gray-400 whitespace-nowrap">{it.unit}<span className="hidden xl:inline"> · {it.sub}</span></p>
                            </>
                        ) : <span className="h-10 w-16 rounded bg-gray-200 animate-pulse" />}
                    </div>
                ))}
            </div>
        </div>
    );
};

// 오늘의 뉴스 헤드라인
const NewsCard: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const { data, loading } = useHeadlines(true);
    const items = (data?.sections?.nuevoLeon?.items || data?.sections?.mexico?.items || [])
        .filter(it => !!it.titleKo?.trim())
        .slice(0, 3);
    return (
        <button type="button" onClick={onOpen} className={`${CARD} group p-6 flex flex-col text-left min-h-0 overflow-hidden hover:ring-primary-200`}>
            <div className="flex items-center justify-between w-full">
                <p className="font-black text-gray-900 flex items-center gap-2"><NewspaperIcon className="w-5 h-5 text-stone-600" />{t('오늘의 뉴스', 'Noticias')}</p>
                <span className="text-xs font-bold text-primary-700 group-hover:underline">{t('신문 펼치기 ›', 'Ver más ›')}</span>
            </div>
            <ul className="mt-3 flex-1 min-h-0 overflow-hidden divide-y divide-gray-100 w-full">
                {loading
                    ? [0, 1, 2].map(i => <li key={i} className="py-2.5"><div className="h-4 bg-gray-100 rounded animate-pulse" /></li>)
                    : items.length
                        ? items.map((it, i) => (
                            <li key={i} className="py-2 first:pt-0">
                                <p className="text-[14px] font-semibold text-gray-800 leading-snug line-clamp-1" style={{ fontFamily: "'Noto Serif KR', serif" }}>{it.titleKo}</p>
                                <p className="text-[11px] text-gray-400 mt-0.5">{it.source}{it.publishedAt ? ` · ${timeAgo(it.publishedAt)}` : ''}</p>
                            </li>
                        ))
                        : <li className="py-3 text-sm text-gray-400">{t('뉴스를 불러오지 못했습니다.', 'No hay noticias.')}</li>}
            </ul>
        </button>
    );
};

export const DesktopHome: React.FC<{
    galleryMedia: GalleryMediaItem[];
    recommendations: RecommendationItem[];
    visitorCount: number;
    hasMyBookings: boolean;
    onOpenModal: (key: string) => void;
    onOpenGallery: () => void;
    onOpenRecommendations: (c: RecommendationCategory) => void;
    onOpenMyBooking: () => void;
    onBook?: () => void;
}> = ({ galleryMedia, recommendations, visitorCount, hasMyBookings, onOpenModal, onOpenGallery, onOpenRecommendations, onOpenMyBooking, onBook }) => {
    const { lang } = useLang();
    // 짧은 글자는 한 언어로만 (스페인어 모드면 스페인어, 그 밖에는 한국어)
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);

    const photos = useMemo(
        () => galleryMedia
            .filter((m): m is GalleryImage => m.type === 'image' && m.isVisible !== false && !!m.url)
            .sort((a, b) => (a.category === b.category ? (a.order ?? 0) - (b.order ?? 0) : a.category === 'guesthouse' ? -1 : 1))
            .slice(0, 4),
        [galleryMedia],
    );
    // 사진이 있는 추천 장소 3곳 (열 때마다 다르게)
    const recPicks = useMemo(
        () => [...recommendations.filter(r => r.imageUrl)].sort(() => Math.random() - 0.5).slice(0, 3),
        [recommendations],
    );

    const menu: { key: string; ko: string; es: string; Icon: React.FC<{ className?: string }>; onClick: () => void }[] = [
        { key: 'home', ko: '홈', es: 'Inicio', Icon: HomeIcon, onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }) },
        { key: 'gallery', ko: '숙소 사진', es: 'Nuestra casa', Icon: CameraIcon, onClick: onOpenGallery },
        { key: 'info', ko: '기본 정보', es: 'Info', Icon: InfoIcon, onClick: () => onOpenModal('info') },
        { key: 'directions', ko: '위치', es: 'Ubicación', Icon: MapPinIcon, onClick: () => onOpenModal('directions') },
        { key: 'services', ko: '서비스', es: 'Servicios', Icon: CheckCircleIcon, onClick: () => onOpenModal('services') },
        { key: 'recommendations', ko: '추천', es: 'Recomend.', Icon: SparkleIcon, onClick: () => onOpenModal('recommendations') },
        { key: 'headlines', ko: '뉴스', es: 'Noticias', Icon: NewspaperIcon, onClick: () => onOpenModal('headlines') },
        { key: 'life', ko: '몬테레이 생활', es: 'Vida en MTY', Icon: SunIcon, onClick: () => document.getElementById('monterrey-life')?.scrollIntoView({ behavior: 'smooth' }) },
    ];
    // 첫 화면 높이: 위 상단바(48px) 제외. 관리자 홈은 아래 관리자 메뉴(64px)도 제외
    const screenH = onBook ? 'h-[calc(100dvh-48px)]' : 'h-[calc(100dvh-48px-64px)]';

    return (
        // 첫 화면은 한 화면에 꽉 차고, 아래로 내리면 "몬테레이 생활" 카드가 이어짐. 왼쪽 메뉴는 따라 내려옴
        <div className={`hidden lg:flex items-start w-full bg-[#F3F5F2] ${onBook ? '' : 'pb-16'}`}>
            {/* 왼쪽 메뉴 */}
            <aside className={`sticky top-12 ${screenH} min-h-[600px] w-[232px] xl:w-[252px] shrink-0 bg-white border-r border-gray-200/80 flex flex-col px-4 py-6 overflow-y-auto`}>
                <p className="px-3 font-pen text-[34px] leading-none text-primary-700">봄처럼 따뜻한 쉼</p>
                <p className="px-3 mt-1 text-[11px] font-bold tracking-[0.2em] text-gray-400">IN MONTERREY</p>
                <nav className="mt-7 space-y-1">
                    {menu.map(({ key, ko, es, Icon, onClick }) => (
                        <button
                            key={key}
                            onClick={onClick}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-bold text-[15px] transition-colors ${key === 'home' ? 'bg-primary-50 text-primary-800' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}
                        >
                            <Icon className="w-5 h-5 shrink-0" />
                            <span>{lang === 'es' ? es : ko}</span>
                            {lang === 'both' && <span className="ml-auto text-[11px] font-medium text-gray-400">{es}</span>}
                        </button>
                    ))}
                </nav>
                <div className="mt-auto space-y-2">
                    {hasMyBookings && (
                        <button onClick={onOpenMyBooking} className="w-full h-10 rounded-xl border border-primary-200 bg-primary-50 text-primary-800 font-bold text-sm flex items-center justify-center gap-2 hover:bg-primary-100">
                            <CalendarIcon className="w-4 h-4" />{t('내 예약 확인', 'Mi reserva')}
                        </button>
                    )}
                    {onBook && (
                        <button onClick={onBook} className="w-full h-12 rounded-xl bg-primary-700 hover:bg-primary-800 text-white font-bold shadow-md shadow-primary-900/20 flex items-center justify-center gap-2 active:scale-[0.99]">
                            <CalendarIcon className="w-5 h-5" />{lang === 'es' ? 'Reservar' : '예약하기'}{lang === 'both' && <span className="font-medium opacity-80 text-sm">Reservar</span>}
                        </button>
                    )}
                    <a href={KAKAO_URL} target="_blank" rel="noopener noreferrer" className="w-full h-11 rounded-xl bg-[#FAE100] hover:bg-[#E6CF00] text-[#371D1E] font-bold text-sm flex items-center justify-center gap-2">
                        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current"><path d="M12 3C7.58 3 4 6.13 4 10C4 12.38 5.5 14.5 7.79 15.7L7 18.5L9.75 16.67C10.47 16.87 11.22 17 12 17C16.42 17 20 13.87 20 10C20 6.13 16.42 3 12 3Z" /></svg>
                        {t('1:1 문의', 'Chat')}
                    </a>
                    <p className="pt-2 flex items-center justify-center gap-1.5 text-xs text-gray-400">
                        <UserIcon className="w-3.5 h-3.5" />{t('누적 방문자', 'Visitas')} {visitorCount.toLocaleString()}{t('명', '')}
                    </p>
                </div>
            </aside>

            {/* 오른쪽 카드 */}
            <div className="flex-1 min-w-0">
            <main className={`relative ${screenH} min-h-[680px] p-5 xl:p-7 grid grid-cols-12 grid-rows-6 gap-5`}>
                {/* 큰 사진 */}
                <div className="col-span-7 row-span-4 relative rounded-3xl overflow-hidden bg-gray-800 shadow-sm">
                    <img src={HERO_IMG} alt="" className="absolute inset-0 w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute left-8 right-8 bottom-7 text-white">
                        <h1 className="font-pen text-5xl xl:text-7xl leading-none drop-shadow-lg whitespace-nowrap">봄처럼 따뜻한 쉼, 늘봄</h1>
                        <p className="mt-2 text-white/85 text-[15px]">{t('몬테레이 한인 게스트하우스', 'Casa de huéspedes coreana en Monterrey')} · in Monterrey</p>
                        {photos.length > 0 && (
                            <div className="mt-5 flex gap-2.5">
                                {photos.map(p => (
                                    <button key={p.id} onClick={onOpenGallery} className="w-20 xl:w-24 aspect-[4/3] rounded-lg overflow-hidden ring-2 ring-white/70 hover:ring-white hover:scale-105 transition-transform">
                                        <img src={p.url} alt={p.alt} loading="lazy" className="w-full h-full object-cover" />
                                    </button>
                                ))}
                                <button onClick={onOpenGallery} className="px-4 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur text-sm font-bold whitespace-nowrap">
                                    {t('사진 더 보기 ›', 'Ver fotos ›')}
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* 시계 */}
                <div className="col-span-5 row-span-2 grid min-h-0"><ClockCards /></div>

                {/* 환율 */}
                <div className="col-span-5 row-span-2 grid min-h-0"><RatesCard /></div>

                {/* 주변 추천 */}
                <div className="col-span-7 row-span-2 grid grid-cols-3 gap-5 min-h-0">
                    {recPicks.map(r => (
                        <button key={r.id} onClick={() => onOpenRecommendations(r.category)} className="group relative rounded-3xl overflow-hidden bg-gray-200 text-left min-h-0">
                            <img src={r.imageUrl} alt={r.name} loading="lazy" className={`absolute inset-0 w-full h-full object-cover ${r.imagePosition || 'object-center'} group-hover:scale-105 transition-transform duration-500`} />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                            <div className="absolute left-4 right-4 bottom-4 text-white">
                                <p className="font-black leading-tight line-clamp-1">{r.name}</p>
                                {r.tags?.length > 0 && <p className="text-[11px] text-white/75 line-clamp-1 mt-0.5">{r.tags.slice(0, 3).map(tag => `#${tag}`).join(' ')}</p>}
                            </div>
                        </button>
                    ))}
                    {recPicks.length === 0 && (
                        <button onClick={() => onOpenModal('recommendations')} className={`${CARD} col-span-3 flex items-center justify-center font-bold text-gray-500`}>
                            <SparkleIcon className="w-5 h-5 mr-2 text-amber-500" />{t('주변 추천 보기', 'Recomendados')}
                        </button>
                    )}
                </div>

                {/* 뉴스 */}
                <div className="col-span-5 row-span-2 grid min-h-0"><NewsCard onOpen={() => onOpenModal('headlines')} /></div>

                {/* 아래에 더 있다는 안내 */}
                <button
                    onClick={() => document.getElementById('monterrey-life')?.scrollIntoView({ behavior: 'smooth' })}
                    className="absolute left-1/2 -translate-x-1/2 bottom-1 px-4 py-1.5 rounded-full bg-gray-900/85 hover:bg-gray-900 text-white text-xs font-bold shadow-lg whitespace-nowrap"
                >↓ {t('몬테레이 생활 정보 더 보기', 'Más sobre Monterrey')}</button>
            </main>

            <DesktopLifeSection onBook={onBook} recommendations={recommendations} />
            </div>
        </div>
    );
};

export default DesktopHome;
