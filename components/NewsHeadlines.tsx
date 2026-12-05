import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    getHeadlines, getArticleKo, timeAgo, newsThumbUrl,
    type HeadlinesResponse, type HeadlineItem, type ArticleMode, type ArticleResult,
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

/** 하단 메뉴 '뉴스'를 누르면 열리는 소식 화면 (사진 카드 매거진형) */
export const NewsPaper: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { data, loading } = useHeadlines(isOpen);
    const [active, setActive] = useState<string>('all');
    const [reading, setReading] = useState<HeadlineItem | null>(null);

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

    if (!isOpen) return null;

    // 스페인어 기사는 한국어 제목 번역이 된 것만 (한국 관련은 원래 한국어)
    const visibleItems = (k: string): Story[] =>
        (data?.sections?.[k]?.items || []).filter(it => k === 'korea' || !!it.titleKo?.trim()).map(it => ({ ...it, sec: k }));
    const sections = SECTION_ORDER.filter(k => visibleItems(k).length);
    const current = active === 'all' || visibleItems(active).length ? active : 'all';
    // 전체: 세 지역을 번갈아 섞음
    const items: Story[] = current === 'all'
        ? (() => {
            const lists = sections.map(visibleItems);
            const out: Story[] = [];
            for (let i = 0; i < Math.max(0, ...lists.map(l => l.length)); i++) lists.forEach(l => { if (l[i]) out.push(l[i]); });
            return out;
        })()
        : visibleItems(current);
    const [lead, ...rest] = items;
    const label = (k: string) => data?.sections?.[k]?.label || k;

    const open = (item: Story) => {
        if (item.sec !== 'korea') setReading(item);
        else window.open(item.link, '_blank', 'noopener,noreferrer');
    };
    const titleOf = (item: Story) => item.titleKo || item.title;
    const summaryOf = (item: Story) => item.summaryKo || (item.sec === 'korea' ? item.summary : '');
    const byline = (item: Story, cls = 'text-white/75') => (
        <p className={`mt-1.5 text-[11px] ${cls}`}>
            <b>{item.source}</b>{item.publishedAt ? ` · ${timeAgo(item.publishedAt)}` : ''}
            {item.related && item.related.length > 0 ? ` · 외 ${item.related.length}곳 보도` : ''}
        </p>
    );

    const tabs: { key: string; label: string }[] = [{ key: 'all', label: '전체' }, ...sections.map(k => ({ key: k, label: label(k) }))];

    return createPortal(
        <div className="fixed inset-0 z-[70] flex flex-col bg-neutral-50 text-gray-900">
            {/* 위 고정 줄 */}
            <div className="shrink-0 border-b border-gray-200 bg-white/95 backdrop-blur">
                <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-3 pb-2 flex items-end justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-black tracking-[0.2em] text-rose-500">TODAY IN MEXICO</p>
                        <h2 className="text-xl sm:text-2xl font-black leading-tight">
                            오늘의 소식 <span className="text-xs font-medium text-gray-400">{data?.updatedAt ? `${timeAgo(data.updatedAt)} 갱신` : ''}</span>
                        </h2>
                    </div>
                    <button onClick={onClose} className="shrink-0 px-3 py-1.5 rounded-full bg-gray-900 text-white text-xs sm:text-sm font-bold hover:bg-gray-700" aria-label="닫기">
                        닫기 ✕
                    </button>
                </div>
                {sections.length > 0 && (
                    <nav className="max-w-6xl mx-auto px-3 sm:px-6 pb-2.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
                        {tabs.map(tb => (
                            <button
                                key={tb.key}
                                onClick={() => setActive(tb.key)}
                                className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm font-bold transition-colors ${tb.key === current ? 'bg-gray-900 text-white' : 'bg-white ring-1 ring-gray-200 text-gray-600 hover:bg-gray-100'}`}
                            >
                                {tb.key !== 'all' && SEC_STYLE[tb.key] ? `${SEC_STYLE[tb.key].icon} ` : ''}{tb.label}
                            </button>
                        ))}
                    </nav>
                )}
            </div>

            <div className="flex-1 overflow-y-auto">
                <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 pb-10">
                    {loading ? (
                        <div className="grid grid-cols-2 md:grid-cols-4 auto-rows-[150px] sm:auto-rows-[190px] gap-3">
                            <div className="col-span-2 row-span-2 rounded-2xl bg-gray-200 animate-pulse" />
                            {[0, 1, 2, 3].map(i => <div key={i} className="rounded-2xl bg-gray-200 animate-pulse" />)}
                        </div>
                    ) : !lead ? (
                        <p className="mt-16 text-center text-gray-500">지금은 볼 수 있는 뉴스가 없습니다. 잠시 후 다시 열어 주세요.</p>
                    ) : (
                        <>
                            {/* 머리기사 + 사진 카드 */}
                            <div className="grid grid-cols-2 md:grid-cols-4 auto-rows-[140px] sm:auto-rows-[190px] gap-3 [grid-auto-flow:dense]">
                                <article
                                    onClick={() => open(lead)}
                                    className="group relative col-span-2 row-span-2 rounded-2xl overflow-hidden cursor-pointer bg-gray-800"
                                >
                                    <NewsThumb item={lead} className="absolute inset-0" />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                                        <span className="text-[11px] font-bold bg-rose-600 px-2 py-0.5 rounded">{label(lead.sec)}</span>
                                        <h3 className="mt-2 text-xl sm:text-2xl font-black leading-tight group-hover:underline decoration-2 underline-offset-4">{titleOf(lead)}</h3>
                                        {summaryOf(lead) && <p className="mt-2 text-sm text-white/85 line-clamp-2 sm:line-clamp-3">{summaryOf(lead)}</p>}
                                        <div className="flex items-end justify-between gap-2">
                                            {byline(lead)}
                                            <span className="shrink-0 text-xs font-bold bg-white/20 rounded-full px-2.5 py-1">{lead.sec === 'korea' ? '기사 보기 ›' : '한국어로 읽기 ›'}</span>
                                        </div>
                                    </div>
                                </article>
                                {rest.map((item, i) => (
                                    <article
                                        key={`${item.sec}-${item.link}-${i}`}
                                        onClick={() => open(item)}
                                        className="group relative rounded-2xl overflow-hidden cursor-pointer bg-gray-800"
                                    >
                                        <NewsThumb item={item} className="absolute inset-0" small />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                                        <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3 text-white">
                                            <p className="text-[10px] font-bold opacity-80">{label(item.sec)}</p>
                                            <h4 className="text-[13px] sm:text-[15px] font-bold leading-snug line-clamp-3 sm:line-clamp-2 group-hover:underline">{titleOf(item)}</h4>
                                            <p className="hidden sm:block mt-0.5 text-[11px] text-white/70 truncate">{item.source}{item.publishedAt ? ` · ${timeAgo(item.publishedAt)}` : ''}</p>
                                        </div>
                                    </article>
                                ))}
                            </div>
                            <p className="mt-4 text-center text-xs text-gray-400">스페인어 기사는 누르면 한국어 요약·번역으로, 한국 기사는 원문으로 열립니다.</p>
                        </>
                    )}

                    <footer className="mt-6 pt-3 border-t border-gray-200 text-center text-[11px] text-gray-400">
                        출처: Bing · Google 뉴스 · 사진: 각 언론사 · 한국어 제목과 요약은 AI 자동 번역이라 틀릴 수 있습니다.
                    </footer>
                </div>
            </div>

            {reading && <ArticleReader item={reading} onClose={() => setReading(null)} />}
        </div>,
        document.body
    );
};
