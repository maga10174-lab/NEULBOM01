import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    getHeadlines, getArticleKo, timeAgo, newsThumbUrl,
    type HeadlinesResponse, type HeadlineItem, type NewsCategory, type ArticleMode, type ArticleResult,
} from '../services/newsService';

const SECTION_ORDER = ['nuevoLeon', 'mexico', 'korea'];
const SERIF = "'Noto Serif KR', 'Nanum Myeongjo', 'Times New Roman', serif";

/** 기사를 한국어로 읽는 창: 먼저 '상세 요약', 버튼으로 '전체 번역' */
const ArticleReader: React.FC<{ item: HeadlineItem; onClose: () => void }> = ({ item, onClose }) => {
    const [mode, setMode] = useState<ArticleMode>('summary');
    const [results, setResults] = useState<Partial<Record<ArticleMode, ArticleResult>>>({});
    const [loadingMode, setLoadingMode] = useState<ArticleMode | null>(null);

    const load = async (m: ArticleMode) => {
        setMode(m);
        if (results[m]?.ok) return;
        setLoadingMode(m);
        const r = await getArticleKo(item.link, m);
        setResults(prev => ({ ...prev, [m]: r }));
        setLoadingMode(null);
    };

    useEffect(() => {
        load('summary');
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const result = results[mode];
    const isLoading = loadingMode === mode;

    return createPortal(
        <div className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center" onClick={onClose}>
            <div
                className="bg-[#fbf8f1] w-full sm:max-w-xl max-h-[92dvh] rounded-t-2xl sm:rounded-xl shadow-2xl flex flex-col text-left"
                onClick={e => e.stopPropagation()}
            >
                {/* 머리 */}
                <div className="p-4 border-b border-stone-300 shrink-0">
                    <div className="flex items-start gap-3">
                        <h2 className="flex-1 text-lg sm:text-xl font-bold text-stone-900 leading-snug" style={{ fontFamily: SERIF }}>{item.titleKo || item.title}</h2>
                        <button onClick={onClose} className="shrink-0 -mr-1 -mt-1 p-1.5 rounded-full text-stone-500 hover:bg-stone-200" aria-label="닫기">✕</button>
                    </div>
                    <p className="mt-1 text-xs text-stone-500">{item.source}{item.publishedAt ? ` · ${timeAgo(item.publishedAt)}` : ''}</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                            onClick={() => load('summary')}
                            className={`py-2 rounded-lg text-sm font-bold ${mode === 'summary' ? 'bg-stone-900 text-[#fbf8f1]' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'}`}
                        >
                            상세 요약
                        </button>
                        <button
                            onClick={() => load('full')}
                            className={`py-2 rounded-lg text-sm font-bold ${mode === 'full' ? 'bg-stone-900 text-[#fbf8f1]' : 'bg-stone-200 text-stone-700 hover:bg-stone-300'}`}
                        >
                            전체 번역 보기
                        </button>
                    </div>
                </div>

                {/* 본문 */}
                <div className="flex-1 overflow-y-auto p-4">
                    {isLoading || !result ? (
                        <div className="py-10 text-center">
                            <div className="mx-auto w-8 h-8 border-4 border-stone-300 border-t-red-800 rounded-full animate-spin" />
                            <p className="mt-4 text-sm font-medium text-stone-700">
                                AI가 기사를 읽고 {mode === 'full' ? '번역' : '정리'}하고 있습니다…
                            </p>
                            <p className="mt-1 text-xs text-stone-500">처음 여는 기사는 5~20초 정도 걸립니다</p>
                        </div>
                    ) : result.ok ? (
                        <div className="space-y-3">
                            {result.paragraphs.map((p, i) => (
                                <p key={i} className="text-[15px] leading-7 text-stone-800" style={{ fontFamily: SERIF }}>{p}</p>
                            ))}
                            {result.truncated && mode === 'full' && (
                                <p className="text-xs text-stone-500">※ 기사가 길어 앞부분만 번역했습니다. 나머지는 원문에서 확인해 주세요.</p>
                            )}
                        </div>
                    ) : (
                        <div className="py-6 text-center">
                            <p className="text-sm font-bold text-stone-800">이 기사는 한국어로 읽어올 수 없습니다</p>
                            <p className="mt-1 text-xs text-stone-500">{result.reason}</p>
                            {item.summaryKo && (
                                <div className="mt-4 p-3 bg-stone-100 rounded-lg text-left">
                                    <p className="text-xs font-bold text-stone-500 mb-1">기사 요약 (번역)</p>
                                    <p className="text-sm leading-6 text-stone-800">{item.summaryKo}</p>
                                </div>
                            )}
                            <p className="mt-4 text-xs text-stone-500">원문 기사를 연 뒤 브라우저의 '번역' 기능을 이용해 주세요.</p>
                        </div>
                    )}
                </div>

                {/* 아래 */}
                <div className="p-3 border-t border-stone-300 shrink-0 flex items-center gap-2">
                    <p className="flex-1 text-[11px] leading-snug text-stone-500">
                        AI 자동 {mode === 'full' ? '번역' : '요약'}이라 틀릴 수 있습니다. 정확한 내용은 원문을 확인하세요. 출처: {item.source}
                    </p>
                    <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 px-3 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold hover:bg-stone-700"
                    >
                        원문 기사 ›
                    </a>
                </div>
            </div>
        </div>,
        document.body
    );
};

/** 뉴스 데이터 (열려 있는 동안 30분마다 갱신) */
export const useHeadlines = (enabled: boolean) => {
    const [data, setData] = useState<HeadlinesResponse | null>(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        const load = async () => {
            const result = await getHeadlines();
            if (cancelled) return;
            setData(result);
            setLoading(false);
        };
        load();
        const timer = setInterval(load, 30 * 60 * 1000);
        return () => { cancelled = true; clearInterval(timer); };
    }, [enabled]);
    return { data, loading };
};

// 지역별 색 (사진이 없을 때 카드 바탕)
const SEC_STYLE: Record<string, { from: string; to: string; icon: string }> = {
    nuevoLeon: { from: '#0f766e', to: '#14b8a6', icon: '🏔' },
    mexico: { from: '#9f1239', to: '#f43f5e', icon: '🇲🇽' },
    korea: { from: '#1e3a8a', to: '#3b82f6', icon: '🇰🇷' },
};

type Story = HeadlineItem & { sec: string };

/** 기사 사진: 원문 대표 사진, 없으면 지역 색 + 언론사 이름 카드 */
const NewsThumb: React.FC<{ item: Story; className?: string; small?: boolean }> = ({ item, className = '', small }) => {
    const [state, setState] = useState<'loading' | 'ok' | 'none'>('loading');
    const st = SEC_STYLE[item.sec] || SEC_STYLE.mexico;
    const src = newsThumbUrl(item.link);
    return (
        <div className={`overflow-hidden ${className}`} style={{ background: `linear-gradient(135deg, ${st.from}, ${st.to})` }}>
            {state !== 'ok' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white/95 text-center px-3 pb-8">
                    <span className={small ? 'text-xl' : 'text-3xl'}>{st.icon}</span>
                    <b className={`mt-1 leading-tight ${small ? 'text-xs' : 'text-base'}`}>{item.source}</b>
                </div>
            )}
            {src && state !== 'none' && (
                <img
                    src={src}
                    alt=""
                    loading="lazy"
                    onLoad={() => setState('ok')}
                    onError={() => setState('none')}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${state === 'ok' ? 'opacity-100' : 'opacity-0'}`}
                />
            )}
        </div>
    );
};


// 분야 (뉴스 서버가 붙여 줌. 없으면 '그 밖')
const CAT_META: Record<NewsCategory, { label: string; icon: string; chip: string; badge: string }> = {
    economy: { label: '경제', icon: '💼', chip: 'bg-emerald-600 text-white', badge: 'bg-emerald-500' },
    culture: { label: '문화', icon: '🎭', chip: 'bg-violet-600 text-white', badge: 'bg-violet-500' },
    incident: { label: '사건·사고', icon: '🚨', chip: 'bg-red-600 text-white', badge: 'bg-red-500' },
    sports: { label: '스포츠', icon: '⚽', chip: 'bg-sky-600 text-white', badge: 'bg-sky-500' },
    other: { label: '정치·생활', icon: '📌', chip: 'bg-gray-700 text-white', badge: 'bg-gray-500' },
};
const CAT_ORDER: NewsCategory[] = ['economy', 'culture', 'incident', 'sports', 'other'];
const catOf = (it: HeadlineItem): NewsCategory => (it.category && CAT_META[it.category] ? it.category : 'other');

const NEWS_CSS = `
@keyframes nb-rise { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
@keyframes nb-ticker { from { transform: translateX(0) } to { transform: translateX(-50%) } }
@keyframes nb-bar { from { width: 0 } to { width: 100% } }
@keyframes nb-kenburns { from { transform: scale(1.02) } to { transform: scale(1.12) } }
.nb-rise { animation: nb-rise .5s cubic-bezier(.2,.7,.2,1) both }
.nb-ticker { animation: nb-ticker 60s linear infinite }
.nb-ticker:hover { animation-play-state: paused }
.nb-kb img { animation: nb-kenburns 8s ease-out both }
`;

const HERO_MS = 7000;

/** 머리기사 넘김 (7초마다, 마우스를 올리면 멈춤) */
const HeroCarousel: React.FC<{ items: Story[]; open: (s: Story) => void; label: (k: string) => string }> = ({ items, open, label }) => {
    const [i, setI] = useState(0);
    const [paused, setPaused] = useState(false);
    const n = items.length;
    useEffect(() => {
        if (n < 2 || paused) return;
        const id = setTimeout(() => setI(x => (x + 1) % n), HERO_MS);
        return () => clearTimeout(id);
    }, [i, n, paused]);
    const it = items[Math.min(i, n - 1)];
    if (!it) return null;
    const c = CAT_META[catOf(it)];
    return (
        <div
            className="relative h-[300px] sm:h-[420px] rounded-3xl overflow-hidden bg-gray-900 cursor-pointer group shadow-lg"
            onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
            onClick={() => open(it)}
        >
            <div key={it.link} className="absolute inset-0 nb-kb"><NewsThumb item={it} className="absolute inset-0" /></div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-black/10" />
            <div key={`t-${it.link}`} className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-white nb-rise">
                <div className="flex items-center gap-1.5">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${c.badge}`}>{c.icon} {c.label}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/20 backdrop-blur">{label(it.sec)}</span>
                </div>
                <h3 className="mt-2.5 text-xl sm:text-[28px] font-black leading-tight line-clamp-3 group-hover:underline decoration-2 underline-offset-4">{it.titleKo || it.title}</h3>
                {(it.summaryKo || (it.sec === 'korea' && it.summary)) && (
                    <p className="mt-2 text-sm sm:text-[15px] text-white/80 line-clamp-2 max-w-3xl">{it.summaryKo || it.summary}</p>
                )}
                <p className="mt-2 text-[11px] sm:text-xs text-white/60"><b>{it.source}</b>{it.publishedAt ? ` · ${timeAgo(it.publishedAt)}` : ''}{it.related?.length ? ` · 외 ${it.related.length}곳 보도` : ''}</p>
            </div>
            {n > 1 && (
                <>
                    <div className="absolute top-4 left-5 right-5 flex gap-1.5" onClick={e => e.stopPropagation()}>
                        {items.map((_, k) => (
                            <button key={k} onClick={() => setI(k)} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden" aria-label={`${k + 1}번째 기사`}>
                                <span
                                    key={k === i ? `on-${i}-${paused}` : `off-${k}`}
                                    className="block h-full bg-white rounded-full"
                                    style={k < i ? { width: '100%' } : k === i ? (paused ? { width: '100%', opacity: .6 } : { animation: `nb-bar ${HERO_MS}ms linear both` }) : { width: 0 }}
                                />
                            </button>
                        ))}
                    </div>
                    <button onClick={e => { e.stopPropagation(); setI((i - 1 + n) % n); }} className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition" aria-label="이전">‹</button>
                    <button onClick={e => { e.stopPropagation(); setI((i + 1) % n); }} className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition" aria-label="다음">›</button>
                </>
            )}
        </div>
    );
};

/** 사진 카드 (가로 줄·격자 공용) */
const StoryCard: React.FC<{ item: Story; open: (s: Story) => void; label: (k: string) => string; className?: string; delay?: number; big?: boolean }> = ({ item, open, label, className = '', delay = 0, big }) => {
    const c = CAT_META[catOf(item)];
    return (
        <article
            onClick={() => open(item)}
            style={{ animationDelay: `${Math.min(delay, 12) * 40}ms` }}
            className={`nb-rise group relative rounded-2xl overflow-hidden cursor-pointer bg-gray-800 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-[transform,box-shadow] duration-300 ${className}`}
        >
            <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-110"><NewsThumb item={item} className="absolute inset-0" small={!big} /></div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
            <span className={`absolute left-2.5 top-2.5 text-[10px] font-bold text-white px-1.5 py-0.5 rounded ${c.badge}`}>{c.icon} {c.label}</span>
            <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                <p className="text-[10px] font-bold opacity-75">{label(item.sec)}</p>
                <h4 className={`${big ? 'text-lg sm:text-xl font-black line-clamp-3' : 'text-[13px] sm:text-[14px] font-bold line-clamp-3'} leading-snug group-hover:underline`}>{item.titleKo || item.title}</h4>
                <p className="mt-0.5 text-[10px] sm:text-[11px] text-white/65 truncate">{item.source}{item.publishedAt ? ` · ${timeAgo(item.publishedAt)}` : ''}</p>
            </div>
        </article>
    );
};

/** 하단 메뉴 '뉴스'를 누르면 열리는 소식 화면: 지역 × 분야로 골라 보기 */
export const NewsPaper: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { data, loading } = useHeadlines(isOpen);
    const [region, setRegion] = useState<string>('all');
    const [cat, setCat] = useState<NewsCategory | 'all'>('all');
    const [reading, setReading] = useState<HeadlineItem | null>(null);
    const scroller = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || reading) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, reading, onClose]);

    // 지역별 기사 (스페인어 기사는 한국어 제목이 있는 것만)
    const byRegion = useMemo(() => {
        const m: Record<string, Story[]> = {};
        SECTION_ORDER.forEach(k => {
            m[k] = (data?.sections?.[k]?.items || []).filter(it => k === 'korea' || !!it.titleKo?.trim()).map(it => ({ ...it, sec: k }));
        });
        return m;
    }, [data]);
    const sections = SECTION_ORDER.filter(k => byRegion[k]?.length);
    const curRegion = region === 'all' || byRegion[region]?.length ? region : 'all';

    // 지역 고른 결과 (전체면 누에보 레온을 앞세워 세 지역을 섞음: 누에보 레온 2건마다 다른 지역 1건)
    const regionItems = useMemo<Story[]>(() => {
        if (curRegion !== 'all') return byRegion[curRegion] || [];
        const nl = byRegion.nuevoLeon || [], mx = byRegion.mexico || [], kr = byRegion.korea || [];
        const out: Story[] = [];
        for (let i = 0; i < Math.max(Math.ceil(nl.length / 2), mx.length, kr.length); i++) {
            [nl[i * 2], nl[i * 2 + 1], mx[i], kr[i]].forEach(x => { if (x) out.push(x); });
        }
        return out;
    }, [byRegion, curRegion]);

    const counts = useMemo(() => {
        const c: Record<string, number> = { all: regionItems.length };
        regionItems.forEach(it => { const k = catOf(it); c[k] = (c[k] || 0) + 1; });
        return c;
    }, [regionItems]);
    const items = cat === 'all' ? regionItems : regionItems.filter(it => catOf(it) === cat);

    useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [curRegion, cat]);

    if (!isOpen) return null;

    const label = (k: string) => data?.sections?.[k]?.label || k;
    const open = (item: Story) => {
        if (item.sec !== 'korea') setReading(item);
        else window.open(item.link, '_blank', 'noopener,noreferrer');
    };

    // 머리기사: 사진이 잘 나오는 앞쪽 기사 5건 / 여러 언론이 다룬 기사
    const hero = items.slice(0, 5);
    const hot = [...regionItems].filter(it => (it.related?.length || 0) > 0).sort((a, b) => (b.related?.length || 0) - (a.related?.length || 0)).slice(0, 5);
    const ticker = [...regionItems].sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || '')).slice(0, 10);

    const regionTabs = [{ key: 'all', label: '전체', icon: '🌎', n: Object.values(byRegion).reduce((s, l) => s + l.length, 0) }, ...sections.map(k => ({ key: k, label: label(k), icon: SEC_STYLE[k]?.icon || '', n: byRegion[k].length }))];
    const catTabs: { key: NewsCategory | 'all'; label: string; icon: string }[] = [{ key: 'all', label: '모든 분야', icon: '🗞' }, ...CAT_ORDER.map(k => ({ key: k, label: CAT_META[k].label, icon: CAT_META[k].icon }))];

    return createPortal(
        <div className="fixed inset-0 z-[70] flex flex-col bg-neutral-100 text-gray-900">
            <style>{NEWS_CSS}</style>
            {/* 위 고정 줄 */}
            <div className="shrink-0 bg-gray-950 text-white">
                <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-3 pb-2 flex items-end justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-black tracking-[0.25em] text-rose-400">TODAY IN MONTERREY</p>
                        <h2 className="text-xl sm:text-2xl font-black leading-tight">
                            오늘의 소식 <span className="text-xs font-medium text-white/50">{data?.updatedAt ? `${timeAgo(data.updatedAt)} 갱신 · ${regionTabs[0].n}건` : ''}</span>
                        </h2>
                    </div>
                    <button onClick={onClose} className="shrink-0 px-3 py-1.5 rounded-full bg-white text-gray-900 text-xs sm:text-sm font-bold hover:bg-gray-200" aria-label="닫기">
                        닫기 ✕
                    </button>
                </div>
                {sections.length > 0 && (
                    <nav className="max-w-6xl mx-auto px-3 sm:px-6 pb-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                        {regionTabs.map(tb => (
                            <button
                                key={tb.key}
                                onClick={() => setRegion(tb.key)}
                                className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm font-bold transition-all ${tb.key === curRegion ? 'bg-white text-gray-900 shadow' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                            >
                                {tb.icon} {tb.label} <span className="opacity-50 text-xs">{tb.n}</span>
                            </button>
                        ))}
                    </nav>
                )}
                {/* 속보 띠 */}
                {ticker.length > 0 && (
                    <div className="border-t border-white/10 bg-rose-600/95">
                        <div className="max-w-6xl mx-auto flex items-center text-[13px]">
                            <span className="shrink-0 px-3 sm:px-6 py-1.5 font-black bg-rose-700 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />최신</span>
                            <div className="flex-1 overflow-hidden whitespace-nowrap">
                                <div className="nb-ticker inline-flex">
                                    {[0, 1].map(rep => (
                                        <span key={rep} className="inline-flex">
                                            {ticker.map((it, k) => (
                                                <button key={`${rep}-${k}`} onClick={() => open(it)} className="px-4 py-1.5 font-semibold hover:underline">
                                                    {CAT_META[catOf(it)].icon} {it.titleKo || it.title} <span className="text-white/60 text-[11px]">{it.publishedAt ? timeAgo(it.publishedAt) : ''}</span>
                                                </button>
                                            ))}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
            {/* 분야 고르기 */}
            {sections.length > 0 && (
                <div className="shrink-0 bg-white border-b border-gray-200">
                    <nav className="max-w-6xl mx-auto px-3 sm:px-6 py-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                        {catTabs.map(tb => {
                            const on = tb.key === cat;
                            const n = counts[tb.key] || 0;
                            return (
                                <button
                                    key={tb.key}
                                    onClick={() => setCat(tb.key)}
                                    disabled={tb.key !== 'all' && n === 0}
                                    className={`shrink-0 px-3 py-1.5 rounded-xl text-sm font-bold transition-all disabled:opacity-35 ${on ? (tb.key === 'all' ? 'bg-gray-900 text-white' : CAT_META[tb.key].chip) + ' shadow-md scale-[1.03]' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                                >
                                    {tb.icon} {tb.label} <span className={`text-xs ${on ? 'opacity-70' : 'text-gray-400'}`}>{n}</span>
                                </button>
                            );
                        })}
                    </nav>
                </div>
            )}

            <div ref={scroller} className="flex-1 overflow-y-auto">
                <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 pb-10">
                    {loading ? (
                        <div className="space-y-3">
                            <div className="h-[300px] sm:h-[420px] rounded-3xl bg-gray-200 animate-pulse" />
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[0, 1, 2, 3].map(i => <div key={i} className="h-44 rounded-2xl bg-gray-200 animate-pulse" />)}</div>
                        </div>
                    ) : items.length === 0 ? (
                        <p className="mt-16 text-center text-gray-500">{regionItems.length ? '이 분야에는 지금 기사가 없습니다.' : '지금은 볼 수 있는 뉴스가 없습니다. 잠시 후 다시 열어 주세요.'}</p>
                    ) : (
                        <>
                            {/* 머리기사 넘김 + 많이 보도된 소식 */}
                            <div className="grid lg:grid-cols-3 gap-3">
                                <div className="lg:col-span-2"><HeroCarousel key={`${curRegion}-${cat}`} items={hero} open={open} label={label} /></div>
                                <aside className="rounded-3xl bg-white ring-1 ring-black/5 p-4 sm:p-5 flex flex-col">
                                    <p className="font-black flex items-center gap-1.5">🔥 많이 보도된 소식</p>
                                    <p className="text-[11px] text-gray-400">여러 언론사가 함께 다룬 기사</p>
                                    <ol className="mt-2 flex-1 divide-y divide-gray-100">
                                        {(hot.length ? hot : regionItems.slice(5, 10)).map((it, k) => (
                                            <li key={it.link} onClick={() => open(it)} className="py-2.5 flex gap-3 cursor-pointer group nb-rise" style={{ animationDelay: `${k * 60}ms` }}>
                                                <span className="text-2xl font-black text-rose-500/80 w-6 shrink-0 leading-none tabular-nums">{k + 1}</span>
                                                <div className="min-w-0">
                                                    <p className="text-[14px] font-bold leading-snug line-clamp-2 group-hover:text-rose-600">{it.titleKo || it.title}</p>
                                                    <p className="text-[11px] text-gray-400 mt-0.5">{CAT_META[catOf(it)].icon} {CAT_META[catOf(it)].label} · {it.source}{it.related?.length ? ` 외 ${it.related.length}곳` : ''}</p>
                                                </div>
                                            </li>
                                        ))}
                                    </ol>
                                </aside>
                            </div>

                            {cat === 'all' ? (
                                // 분야별 가로 줄
                                CAT_ORDER.filter(k => counts[k]).map(k => {
                                    const list = regionItems.filter(it => catOf(it) === k);
                                    const m = CAT_META[k];
                                    return (
                                        <section key={k} className="mt-6">
                                            <div className="flex items-center justify-between">
                                                <h3 className="text-lg font-black flex items-center gap-2"><span className={`w-1.5 h-5 rounded-full ${m.badge}`} />{m.icon} {m.label} <span className="text-sm font-bold text-gray-400">{list.length}</span></h3>
                                                <button onClick={() => setCat(k)} className="text-sm font-bold text-gray-500 hover:text-gray-900">모두 보기 ›</button>
                                            </div>
                                            <div className="mt-2 -mx-3 sm:mx-0 px-3 sm:px-0 flex gap-3 overflow-x-auto snap-x [scrollbar-width:none] pb-1">
                                                {list.slice(0, 12).map((it, i) => (
                                                    <StoryCard key={it.link} item={it} open={open} label={label} delay={i} className="shrink-0 snap-start w-[62%] sm:w-[260px] h-[190px] sm:h-[210px]" />
                                                ))}
                                            </div>
                                        </section>
                                    );
                                })
                            ) : (
                                // 한 분야: 크기가 섞인 사진 격자
                                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 auto-rows-[160px] sm:auto-rows-[200px] gap-3 [grid-auto-flow:dense]">
                                    {items.slice(hero.length > 0 ? 5 : 0).map((it, i) => (
                                        <StoryCard key={it.link} item={it} open={open} label={label} delay={i} big={i % 7 === 0}
                                            className={i % 7 === 0 ? 'col-span-2 row-span-2' : i % 7 === 4 ? 'md:col-span-2' : ''} />
                                    ))}
                                </div>
                            )}
                            <p className="mt-6 text-center text-xs text-gray-400">스페인어 기사는 누르면 한국어 요약·번역으로, 한국 기사는 원문으로 열립니다.</p>
                        </>
                    )}

                    <footer className="mt-6 pt-3 border-t border-gray-200 text-center text-[11px] text-gray-400">
                        출처: Bing · Google 뉴스 · 사진: 각 언론사 · 한국어 제목·요약과 분야 나누기는 AI 자동이라 틀릴 수 있습니다.
                    </footer>
                </div>
            </div>

            {reading && <ArticleReader item={reading} onClose={() => setReading(null)} />}
        </div>,
        document.body
    );
};
