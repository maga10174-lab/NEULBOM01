import React, { useMemo, useState } from 'react';
import type { GalleryMediaItem, RecommendationItem, RecommendationCategory } from '../types';
import { HomeIcon, InfoIcon, MapPinIcon, CheckCircleIcon, SparkleIcon, NewspaperIcon, CameraIcon, CalendarIcon, UserIcon, SunIcon, FireIcon, CarIcon } from './icons';
import { PanelModal, FuelPanel, TrafficPanel } from './DesktopMobilityPanels';
import { useHeadlines } from './NewsHeadlines';
import { timeAgo, newsThumbUrl } from '../services/newsService';
import { LocationCard } from './LocationCard';
import { PerkChips, ClockRatesCard, RestaurantCard, TodayStatusChips, useMixedPhotos, useTicker, FadePhoto, FALLBACK_HERO } from './HomeBits';
import { useLang } from '../services/lang';
import { DesktopLifeSection } from './DesktopLifeSection';

// PC(가로 1024px 이상) 첫 화면 — 대시보드형
// 왼쪽 메뉴 + 오른쪽 카드(큰 사진 / 서울·몬테레이 시계 / 환율 / 주변 추천 / 뉴스)를 한 화면에 모두 보여 줌.
// 휴대폰·태블릿은 기존 화면 그대로 (Dashboard.tsx 의 Introduction).

const KAKAO_URL = 'https://open.kakao.com/o/g6Ay0C4h';

const CARD = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04]';

// 오늘의 뉴스 — 기사 사진을 카드 전체 배경으로, 6초마다 다음 뉴스로 넘김 (마우스를 올리면 멈춤)
const NewsCard: React.FC<{ onOpen: () => void; onLife: () => void }> = ({ onOpen, onLife }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const { data, loading } = useHeadlines(true);
    const items = (data?.sections?.nuevoLeon?.items || data?.sections?.mexico?.items || [])
        .filter(it => !!it.titleKo?.trim())
        .slice(0, 5);
    const [hover, setHover] = useState(false);
    const [offset, setOffset] = useState(0);
    const tick = useTicker(6000, items.length > 1 && !hover);
    const n = items.length;
    const idx = n ? (tick + offset) % n : 0;
    const it = items[idx];
    const title = it ? (lang === 'es' ? it.title : it.titleKo) : '';
    const summary = it ? (lang === 'es' ? it.summary : it.summaryKo || it.summary) : '';
    return (
        <div
            role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter') onOpen(); }}
            onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
            className="relative rounded-3xl overflow-hidden bg-gray-800 shadow-sm text-left min-h-0 cursor-pointer group"
        >
            {it && <FadePhoto src={newsThumbUrl(it.link)} />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20" />
            <div className="relative h-full p-5 xl:p-6 flex flex-col text-white">
                <div className="flex items-center justify-between gap-2">
                    <p className="font-black flex items-center gap-2"><NewspaperIcon className="w-5 h-5" />{t('오늘의 뉴스', 'Noticias')}</p>
                    {n > 1 && (
                        <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                            {items.map((_, k) => (
                                <button key={k} type="button" aria-label={`${k + 1}`} onClick={() => setOffset(o => o + ((k - idx) % n + n) % n)}
                                    className={`h-1.5 rounded-full transition-all ${k === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'}`} />
                            ))}
                        </div>
                    )}
                </div>
                <div className="mt-2" onClick={e => e.stopPropagation()}><TodayStatusChips onClick={onLife} /></div>
                <div className="mt-auto min-w-0">
                    {loading && !it
                        ? <div className="space-y-2"><div className="h-5 w-4/5 bg-white/20 rounded animate-pulse" /><div className="h-3 w-1/2 bg-white/15 rounded animate-pulse" /></div>
                        : it
                            ? <>
                                <p className="text-[17px] xl:text-lg font-bold leading-snug line-clamp-2 drop-shadow" style={{ fontFamily: "'Noto Serif KR', serif" }}>{title}</p>
                                {summary && <p className="text-[12px] text-white/75 mt-1 line-clamp-1">{summary}</p>}
                            </>
                            : <p className="text-sm text-white/70">{t('뉴스를 불러오지 못했습니다.', 'No hay noticias.')}</p>}
                    <div className="mt-2 flex items-center justify-between gap-2">
                        <p className="text-[11px] text-white/60 truncate">{it ? `${it.source}${it.publishedAt ? ` · ${timeAgo(it.publishedAt)}` : ''}` : ''}</p>
                        <span className="shrink-0 text-xs font-bold bg-white text-gray-900 rounded-full px-3 py-1 group-hover:bg-gray-100">{t('신문 펼치기 ›', 'Ver más ›')}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export const DesktopHome: React.FC<{
    galleryMedia: GalleryMediaItem[];
    recommendations: RecommendationItem[];
    visitorCount: number;
    hasMyBookings: boolean;
    onOpenModal: (key: string) => void;
    onOpenGallery: () => void;
    onOpenLocation: () => void;
    onOpenRecommendations: (c: RecommendationCategory) => void;
    onOpenMyBooking: () => void;
    onReserve: (kind: 'meal' | 'group') => void;
    onBook?: () => void;
}> = ({ galleryMedia, recommendations, visitorCount, hasMyBookings, onOpenModal, onOpenGallery, onOpenLocation, onOpenRecommendations, onOpenMyBooking, onReserve, onBook }) => {
    const { lang } = useLang();
    // 짧은 글자는 한 언어로만 (스페인어 모드면 스페인어, 그 밖에는 한국어)
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);

    const [panel, setPanel] = useState<null | 'fuel' | 'traffic'>(null);
    const closePanel = React.useCallback(() => setPanel(null), []);

    // 숙소·식당 사진을 번갈아 6초마다 바꿔 보여 줌 (누를 수 없음)
    const allPhotos = useMixedPhotos(galleryMedia);
    const tick = useTicker(6000, allPhotos.length > 1);
    const at = (k: number) => allPhotos.length ? allPhotos[(tick + k) % allPhotos.length] : undefined;
    const hero = at(0)?.url || FALLBACK_HERO;
    const photos = allPhotos.length > 1 ? [1, 2, 3, 4].slice(0, allPhotos.length - 1).map(k => at(k)!) : [];
    // 사진이 있는 추천 장소 1곳 (열 때마다 다르게) + 게스트하우스 위치 카드
    const recPicks = useMemo(
        () => [...recommendations.filter(r => r.imageUrl)].sort(() => Math.random() - 0.5).slice(0, 1),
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
        { key: 'fuel', ko: '주유소 정보', es: 'Gasolineras', Icon: FireIcon, onClick: () => setPanel('fuel') },
        { key: 'traffic', ko: '교통 정보', es: 'Tráfico', Icon: CarIcon, onClick: () => setPanel('traffic') },
    ];
    // 첫 화면 높이: 위 상단바(48px) 제외. 관리자 홈은 아래 관리자 메뉴(64px)도 제외
    const screenH = onBook ? 'h-[calc(100dvh-48px)]' : 'h-[calc(100dvh-48px-64px)]';

    return (
        // 첫 화면은 한 화면에 꽉 차고, 아래로 내리면 "몬테레이 생활" 카드가 이어짐. 왼쪽 메뉴는 따라 내려옴
        <div className={`hidden lg:flex items-start w-full bg-[#F3F5F2] ${onBook ? '' : 'pb-16'}`}>
            {panel === 'fuel' && <PanelModal title={t('⛽ 몬테레이 주유소 정보', '⛽ Gasolineras en Monterrey')} sub={t('도시권 평균 가격과 늘봄 근처 싼 주유소', 'Promedio metropolitano y gasolineras cercanas')} onClose={closePanel}><FuelPanel /></PanelModal>}
            {panel === 'traffic' && <PanelModal title={t('🚦 몬테레이 교통 정보', '🚦 Tráfico en Monterrey')} sub={t('실시간 교통 지도와 주요 목적지 소요 시간', 'Mapa en vivo y tiempos de viaje')} onClose={closePanel}><TrafficPanel /></PanelModal>}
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
                    {/* 식사 예약 */}
                    <button onClick={() => onReserve('meal')} className="w-full h-11 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm">
                        🍚 {t('식사 예약', 'Reservar comida')}
                    </button>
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
                    <FadePhoto src={hero} />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute left-8 right-8 bottom-7 text-white">
                        <h1 className="font-pen text-5xl xl:text-7xl leading-none drop-shadow-lg whitespace-nowrap">봄처럼 따뜻한 쉼, 늘봄</h1>
                        <p className="mt-2 text-white/85 text-[15px]">{t('몬테레이 한인 게스트하우스', 'Casa de huéspedes coreana en Monterrey')} · {t('한식 조식·석식', 'desayuno y cena coreanos')}</p>
                        <PerkChips className="mt-3" onClick={() => onOpenModal('services')} />
                        {photos.length > 0 && (
                            <div className="mt-4 flex gap-2.5">
                                {photos.map((p, k) => (
                                    <div key={k} className="relative w-20 xl:w-24 aspect-[4/3] rounded-lg overflow-hidden ring-2 ring-white/70 bg-black/20">
                                        <FadePhoto src={p.url} alt={p.alt} />
                                    </div>
                                ))}
                                <button onClick={onOpenGallery} className="px-4 rounded-lg bg-white/20 hover:bg-white/30 backdrop-blur text-sm font-bold whitespace-nowrap">
                                    {t('사진 더 보기 ›', 'Ver fotos ›')}
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* 시계 + 날씨 + 환율 */}
                <div className="col-span-5 row-span-2 grid min-h-0"><ClockRatesCard /></div>

                {/* 오늘의 늘봄 식당 */}
                <div className="col-span-5 row-span-2 grid min-h-0"><RestaurantCard onOpen={() => onOpenModal('services')} onReserve={() => onReserve('meal')} /></div>

                {/* 주변 추천 1곳 + 게스트하우스 위치(넓게) */}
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
                        <button onClick={() => onOpenModal('recommendations')} className={`${CARD} col-span-1 flex items-center justify-center font-bold text-gray-500`}>
                            <SparkleIcon className="w-5 h-5 mr-2 text-amber-500" />{t('주변 추천 보기', 'Recomendados')}
                        </button>
                    )}
                    <div className="col-span-2 grid min-h-0"><LocationCard pc onOpenMap={onOpenLocation} onOpenRoutes={() => onOpenModal('directions')} /></div>
                </div>

                {/* 뉴스 */}
                <div className="col-span-5 row-span-2 grid min-h-0"><NewsCard onOpen={() => onOpenModal('headlines')} onLife={() => document.getElementById('monterrey-life')?.scrollIntoView({ behavior: 'smooth' })} /></div>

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
