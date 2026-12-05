import React, { useMemo } from 'react';
import type { GalleryCategory, GalleryImage, GalleryMediaItem } from '../types';
import { useLang } from '../services/lang';
import { CloseIcon } from './icons';

// 숙소 사진 페이지 (매거진형): 큰 대표 사진 + 모자이크, 위쪽 탭으로 전체·숙소·식당·위치 전환

const byOrder = <T extends { order?: number }>(a: T, b: T) => (a.order ?? 0) - (b.order ?? 0);

/** 탭에 보이는 사진 순서 (전체 = 숙소·식당 번갈아). 크게 보기의 이전/다음도 이 순서를 따름 */
export const galleryImages = (media: GalleryMediaItem[], cat: GalleryCategory | null): GalleryImage[] => {
    const imgs = media.filter((m): m is GalleryImage => m.type === 'image' && m.isVisible !== false);
    if (cat) return imgs.filter(m => m.category === cat).sort(byOrder);
    const h = imgs.filter(m => m.category === 'guesthouse').sort(byOrder);
    const r = imgs.filter(m => m.category === 'restaurant').sort(byOrder);
    const out: GalleryImage[] = [];
    for (let i = 0; i < Math.max(h.length, r.length); i++) { if (h[i]) out.push(h[i]); if (r[i]) out.push(r[i]); }
    return out;
};

// 파일 이름처럼 보이는 설명은 숨김
const niceAlt = (alt?: string) => (alt && !/\.(jpe?g|png|webp|heic)$/i.test(alt) && !/^\d{6,}/.test(alt) ? alt : '');

export const GalleryView: React.FC<{
    media: GalleryMediaItem[];
    tab: GalleryCategory | null;
    onTab: (c: GalleryCategory | null) => void;
    onLocation: () => void;
    onOpenImage: (id: string) => void;
    onClose: () => void;
}> = ({ media, tab, onTab, onLocation, onOpenImage, onClose }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const catKo = (c: GalleryCategory) => (c === 'guesthouse' ? t('숙소', 'Casa') : t('식당', 'Comedor'));

    const images = useMemo(() => galleryImages(media, tab), [media, tab]);
    const videos = useMemo(() => media.filter(m => m.type === 'video' && m.isVisible !== false && (!tab || m.category === tab)).sort(byOrder), [media, tab]);
    const count = (c: GalleryCategory | null) => media.filter(m => m.isVisible !== false && (!c || m.category === c)).length;

    const tabs: { key: GalleryCategory | null | 'loc'; label: string }[] = [
        { key: null, label: `${t('전체', 'Todo')} ${count(null)}` },
        { key: 'guesthouse', label: `🏠 ${t('숙소', 'Casa')} ${count('guesthouse')}` },
        { key: 'restaurant', label: `🍚 ${t('식당', 'Comedor')} ${count('restaurant')}` },
        { key: 'loc', label: `📍 ${t('위치', 'Ubicación')}` },
    ];

    const [lead, ...rest] = images;

    return (
        <div className="flex-1 min-h-0 overflow-y-auto pb-28">
            <div className="max-w-6xl mx-auto px-1 sm:px-3">
                <header className="flex flex-wrap items-end justify-between gap-3 pt-1 pb-4">
                    <div>
                        <p className="text-[11px] font-black tracking-[0.18em] text-rose-500">NEULBOM PHOTOS</p>
                        <h2 className="text-2xl sm:text-3xl font-black text-gray-900">{t('늘봄을 미리 둘러보세요', 'Conozca Neulbom')}</h2>
                    </div>
                    <button onClick={onClose} className="sm:hidden absolute right-2 top-2 p-2 rounded-full text-gray-500 hover:bg-gray-100" aria-label={t('닫기', 'Cerrar')}>
                        <CloseIcon className="w-7 h-7" />
                    </button>
                    <div className="w-full sm:w-auto flex gap-2 overflow-x-auto [scrollbar-width:none]">
                        {tabs.map(x => {
                            const on = x.key === tab;
                            return (
                                <button key={String(x.key)} onClick={() => (x.key === 'loc' ? onLocation() : onTab(x.key))}
                                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm font-bold transition-colors ${on ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                                    {x.label}
                                </button>
                            );
                        })}
                        <button onClick={onClose} className="hidden sm:block shrink-0 ml-1 p-1.5 rounded-full text-gray-500 hover:bg-gray-100" aria-label={t('닫기', 'Cerrar')}>
                            <CloseIcon className="w-6 h-6" />
                        </button>
                    </div>
                </header>

                {images.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-4 auto-rows-[130px] sm:auto-rows-[170px] lg:auto-rows-[200px] gap-2 sm:gap-3 [grid-auto-flow:dense]">
                        <button onClick={() => onOpenImage(lead.id)} className="group relative col-span-2 row-span-2 rounded-2xl overflow-hidden bg-gray-200 text-left">
                            <img src={lead.url} alt={lead.alt} className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
                            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-black/70 to-transparent text-white">
                                <p className="text-[11px] font-bold opacity-80">{catKo(lead.category)}</p>
                                <p className="text-lg sm:text-xl font-bold">{niceAlt(lead.alt) || t('늘봄 게스트하우스', 'Neulbom')}</p>
                            </div>
                        </button>
                        {rest.map((m, i) => (
                            <button key={m.id} onClick={() => onOpenImage(m.id)}
                                className={`group relative rounded-2xl overflow-hidden bg-gray-200 ${i % 5 === 4 ? 'col-span-2 md:col-span-1' : ''}`}>
                                <img src={m.url} alt={m.alt} loading="lazy" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                {!tab && (
                                    <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-gray-800">{catKo(m.category)}</span>
                                )}
                            </button>
                        ))}
                    </div>
                )}

                {videos.length > 0 && (
                    <>
                        <h3 className="mt-8 mb-3 text-lg font-bold text-gray-900">🎬 {t('동영상', 'Videos')}</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {videos.map(v => v.type === 'video' && (
                                <div key={v.id} className="aspect-video rounded-2xl overflow-hidden bg-black">
                                    {v.videoUrl ? (
                                        <video src={v.videoUrl} controls playsInline preload="metadata" className="w-full h-full object-cover" title={v.title} />
                                    ) : (
                                        <iframe src={`https://www.youtube.com/embed/${v.youtubeId}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen className="w-full h-full" style={{ border: 0 }} title={v.title} />
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {images.length === 0 && videos.length === 0 && (
                    <p className="py-20 text-center text-gray-500">{t('표시할 사진이 없습니다.', 'No hay fotos.')}</p>
                )}
            </div>
        </div>
    );
};

export default GalleryView;
