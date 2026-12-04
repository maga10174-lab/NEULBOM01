import React, { useEffect, useMemo, useState } from 'react';
import type { GalleryMediaItem, GalleryImage, RecommendationItem, RecommendationCategory } from '../types';
import { useHeadlines } from './NewsHeadlines';
import { timeAgo } from '../services/newsService';

// PC(넓은 화면, 1280px 이상)에서만 첫 화면 양옆 빈 공간에 보여 주는 패널
// - 왼쪽: 숙소·식당 사진 슬라이드 (누르면 게스트 하우스 소개)
// - 오른쪽 위: 오늘의 뉴스 헤드라인 3개 (누르면 신문 화면)
// - 오른쪽 아래: 주변 추천 장소 3곳 (누르면 추천 화면의 그 분류)

const PANEL_W = 'w-[clamp(220px,calc((100vw-768px)/2-48px),380px)]';
const PANEL_POS = 'fixed top-16 bottom-[92px] z-20 hidden xl:flex flex-col';
const GLASS = 'bg-black/40 backdrop-blur-xl border border-white/10 shadow-2xl rounded-2xl';

// 사진 설명이 파일 이름(예: 1796...jpg)이면 대신 기본 문구
const captionOf = (p: GalleryImage) => {
    const alt = (p.alt || '').trim();
    const looksLikeFile = !alt || /\.(jpe?g|png|webp|heic|gif)$/i.test(alt) || /^\d{8,}/.test(alt) || /^(img|dsc|pxl|kakaotalk)[_-]/i.test(alt);
    if (!looksLikeFile) return alt;
    return p.category === 'restaurant' ? '늘봄 식당 · 매일 차리는 한식' : '늘봄 숙소 · 편안한 내 집 같은 쉼';
};

const PhotoSlider: React.FC<{ media: GalleryMediaItem[]; onOpen: () => void }> = ({ media, onOpen }) => {
    const photos = useMemo(
        () => media
            .filter((m): m is GalleryImage => m.type === 'image' && m.isVisible !== false && !!m.url)
            .sort((a, b) => (a.category === b.category ? (a.order ?? 0) - (b.order ?? 0) : a.category === 'guesthouse' ? -1 : 1))
            .slice(0, 12),
        [media],
    );
    const [idx, setIdx] = useState(0);

    useEffect(() => {
        if (photos.length < 2) return;
        const t = setInterval(() => setIdx(i => (i + 1) % photos.length), 4500);
        return () => clearInterval(t);
    }, [photos.length]);

    if (!photos.length) return null;
    const cur = photos[idx % photos.length];

    return (
        <button type="button" onClick={onOpen} className={`group relative flex-1 min-h-0 overflow-hidden text-left ${GLASS}`}>
            {photos.map((p, i) => (
                <img
                    key={p.id}
                    src={p.url}
                    alt={p.alt}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 group-hover:scale-[1.03] transition-transform ${i === idx % photos.length ? 'opacity-100' : 'opacity-0'}`}
                />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/30" />
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/50 text-[11px] font-bold tracking-wide text-white">
                {cur.category === 'restaurant' ? '🍚 식당 (Restaurante)' : '🏠 숙소 (Casa)'}
            </div>
            <div className="absolute bottom-0 inset-x-0 p-4 text-white">
                <p className="text-sm font-semibold leading-snug line-clamp-2 drop-shadow">{captionOf(cur)}</p>
                <div className="mt-2 flex items-center justify-between">
                    <div className="flex gap-1">
                        {photos.map((p, i) => (
                            <span key={p.id} className={`h-1.5 rounded-full transition-all ${i === idx % photos.length ? 'w-5 bg-white' : 'w-1.5 bg-white/40'}`} />
                        ))}
                    </div>
                    <span className="text-xs font-bold text-white/90 group-hover:underline">사진 더 보기 ›</span>
                </div>
            </div>
        </button>
    );
};

const NewsPreview: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
    const { data, loading } = useHeadlines(true);
    const items = (data?.sections?.nuevoLeon?.items || data?.sections?.mexico?.items || [])
        .filter(it => !!it.titleKo?.trim())
        .slice(0, 3);
    if (!loading && !items.length) return null;

    return (
        <button type="button" onClick={onOpen} className={`group shrink-0 text-left p-4 ${GLASS}`}>
            <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold tracking-[0.15em] uppercase text-amber-300">📰 오늘의 뉴스</span>
                {data?.updatedAt && <span className="text-[10px] text-white/50">{timeAgo(data.updatedAt)} 갱신</span>}
            </div>
            {loading ? (
                <div className="space-y-2">{[0, 1, 2].map(i => <div key={i} className="h-4 bg-white/10 rounded animate-pulse" />)}</div>
            ) : (
                <ul className="divide-y divide-white/10">
                    {items.map((it, i) => (
                        <li key={i} className="py-1.5 first:pt-0">
                            <p className="text-[13px] font-semibold text-white leading-snug line-clamp-2" style={{ fontFamily: "'Noto Serif KR', serif" }}>{it.titleKo}</p>
                            <p className="text-[10px] text-white/50 mt-0.5">{it.source}{it.publishedAt ? ` · ${timeAgo(it.publishedAt)}` : ''}</p>
                        </li>
                    ))}
                </ul>
            )}
            <p className="mt-2 text-right text-xs font-bold text-white/90 group-hover:underline">신문 펼치기 ›</p>
        </button>
    );
};

const RecPreview: React.FC<{ recs: RecommendationItem[]; onOpen: (c: RecommendationCategory) => void }> = ({ recs, onOpen }) => {
    // 사진이 있는 장소 중 3곳 (열 때마다 다르게)
    const picks = useMemo(() => {
        const withImg = recs.filter(r => r.imageUrl);
        return [...withImg].sort(() => Math.random() - 0.5).slice(0, 3);
    }, [recs]);
    if (!picks.length) return null;

    return (
        <div className={`flex-1 min-h-0 flex flex-col p-4 overflow-hidden ${GLASS}`}>
            <span className="shrink-0 text-[11px] font-bold tracking-[0.15em] uppercase text-emerald-300 mb-2">✨ 주변 추천 (Recomendados)</span>
            <div className="flex-1 min-h-0 flex flex-col gap-2">
                {picks.map(r => (
                    <button
                        key={r.id}
                        type="button"
                        onClick={() => onOpen(r.category)}
                        className="group flex-1 min-h-[52px] max-h-44 relative rounded-xl overflow-hidden text-left"
                    >
                        <img src={r.imageUrl} alt={r.name} loading="lazy" className={`absolute inset-0 w-full h-full object-cover ${r.imagePosition || 'object-center'} group-hover:scale-105 transition-transform duration-500`} />
                        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-transparent" />
                        <div className="relative h-full flex flex-col justify-center px-3">
                            <p className="text-sm font-bold text-white leading-tight line-clamp-1 drop-shadow">{r.name}</p>
                            {r.tags?.length > 0 && <p className="text-[10px] text-white/70 line-clamp-1">{r.tags.slice(0, 3).map(t => `#${t}`).join(' ')}</p>}
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
};

export const DesktopSidePanels: React.FC<{
    galleryMedia: GalleryMediaItem[];
    recommendations: RecommendationItem[];
    onOpenGallery: () => void;
    onOpenNews: () => void;
    onOpenRecommendations: (c: RecommendationCategory) => void;
}> = ({ galleryMedia, recommendations, onOpenGallery, onOpenNews, onOpenRecommendations }) => (
    <>
        <aside className={`${PANEL_POS} ${PANEL_W} left-6 animate-fade-in-up-fast`}>
            <PhotoSlider media={galleryMedia} onOpen={onOpenGallery} />
        </aside>
        <aside className={`${PANEL_POS} ${PANEL_W} right-6 gap-3 animate-fade-in-up-fast`}>
            <NewsPreview onOpen={onOpenNews} />
            <RecPreview recs={recommendations} onOpen={onOpenRecommendations} />
        </aside>
    </>
);

export default DesktopSidePanels;
