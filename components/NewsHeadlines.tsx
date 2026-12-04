import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    getHeadlines, getArticleKo, timeAgo,
    type HeadlinesResponse, type HeadlineItem, type ArticleMode, type ArticleResult,
} from '../services/newsService';

const SECTION_ORDER = ['nuevoLeon', 'mexico', 'korea'];
const SERIF = "'Noto Serif KR', 'Nanum Myeongjo', 'Times New Roman', serif";
const MASTHEAD = "'Playfair Display', 'Times New Roman', serif";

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

/** 하단 메뉴 '뉴스'를 누르면 열리는 신문 지면 (누에보 레온 / 멕시코 / 한인 소식) */
export const NewsPaper: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
    const { data, loading } = useHeadlines(isOpen);
    const [active, setActive] = useState('nuevoLeon');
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
    const visibleItems = (k: string): HeadlineItem[] =>
        (data?.sections?.[k]?.items || []).filter(it => k === 'korea' || !!it.titleKo?.trim());
    const sections = SECTION_ORDER.filter(k => visibleItems(k).length);
    const current = visibleItems(active).length ? active : sections[0];
    const items = current ? visibleItems(current) : [];
    const isSpanish = current !== 'korea';
    const [lead, ...rest] = items;

    const dateStr = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

    const open = (item: HeadlineItem) => {
        if (isSpanish) setReading(item);
        else window.open(item.link, '_blank', 'noopener,noreferrer');
    };

    const summaryOf = (item: HeadlineItem) => item.summaryKo || (!isSpanish ? item.summary : '');

    const byline = (item: HeadlineItem) => (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500">
            <span className="font-bold text-stone-700 uppercase tracking-wide">{item.source}</span>
            {item.publishedAt && <span>· {timeAgo(item.publishedAt)}</span>}
            {item.related && item.related.length > 0 && (
                <span className="text-red-800" title={`같은 소식: ${item.related.map(r => r.source).join(', ')}`}>· 외 {item.related.length}곳 보도</span>
            )}
            <span className="ml-auto flex items-center gap-3">
                {isSpanish && (
                    <button type="button" onClick={() => setReading(item)} className="font-bold text-stone-900 underline underline-offset-2 decoration-red-800 hover:text-red-800">
                        한국어로 읽기
                    </button>
                )}
                <a href={item.link} target="_blank" rel="noopener noreferrer" className="text-stone-500 hover:text-stone-900">원문 ›</a>
            </span>
        </div>
    );

    return createPortal(
        <div
            className="fixed inset-0 z-[70] flex flex-col bg-[#f4efe4] text-stone-900"
            style={{ backgroundImage: 'radial-gradient(rgba(120,100,60,0.07) 1px, transparent 1px)', backgroundSize: '4px 4px' }}
        >
            {/* 위 고정 줄 */}
            <div className="shrink-0 flex items-center justify-between px-3 sm:px-6 py-2 border-b border-stone-300 bg-[#f4efe4]/95 backdrop-blur">
                <span className="text-[11px] sm:text-xs font-bold tracking-[0.2em] uppercase text-stone-600">Neulbom · Noticias</span>
                <button onClick={onClose} className="px-3 py-1.5 rounded-full bg-stone-900 text-[#f4efe4] text-xs sm:text-sm font-bold hover:bg-stone-700" aria-label="닫기">
                    닫기 ✕
                </button>
            </div>

            <div className="flex-1 overflow-y-auto">
                <div className="w-full px-3 sm:px-6 lg:px-10 pb-10">
                    {/* 제호 */}
                    <header className="pt-4 sm:pt-6 text-center select-none">
                        <div className="flex items-center justify-between text-[10px] sm:text-xs uppercase tracking-[0.15em] text-stone-600 border-b border-stone-400 pb-1">
                            <span>Monterrey Edition</span>
                            <span className="hidden sm:inline normal-case tracking-normal" style={{ fontFamily: SERIF }}>몬테레이 한인을 위한 현지 소식</span>
                            <span className="normal-case tracking-normal">{data?.updatedAt ? `${timeAgo(data.updatedAt)} 갱신` : ''}</span>
                        </div>
                        <h1 className="mt-3 text-[2.5rem] leading-none sm:text-6xl lg:text-7xl font-black tracking-tight" style={{ fontFamily: MASTHEAD }}>
                            The Neulbom Times
                        </h1>
                        <p className="mt-1.5 text-sm sm:text-base font-bold tracking-[0.5em] text-stone-700" style={{ fontFamily: SERIF }}>늘봄신문</p>
                        <div className="mt-3 border-y-4 border-double border-stone-900 py-1.5 text-[11px] sm:text-sm font-semibold text-stone-700" style={{ fontFamily: SERIF }}>
                            {dateStr}
                        </div>
                    </header>

                    {/* 지면(섹션) 선택 */}
                    {sections.length > 0 && (
                        <nav className="mt-3 flex justify-center gap-1 sm:gap-6 border-b border-stone-300">
                            {sections.map(k => (
                                <button
                                    key={k}
                                    onClick={() => setActive(k)}
                                    className={`px-2 sm:px-3 pb-2 pt-1 text-sm sm:text-base font-bold border-b-[3px] -mb-px transition-colors ${k === current ? 'border-red-800 text-stone-900' : 'border-transparent text-stone-500 hover:text-stone-800'}`}
                                    style={{ fontFamily: SERIF }}
                                >
                                    {data!.sections[k].label}
                                </button>
                            ))}
                        </nav>
                    )}

                    {loading ? (
                        <div className="mt-8 space-y-4">
                            <div className="h-10 w-3/4 mx-auto bg-stone-300/50 rounded animate-pulse" />
                            {[0, 1, 2, 3].map(i => <div key={i} className="h-4 bg-stone-300/40 rounded animate-pulse" />)}
                        </div>
                    ) : !lead ? (
                        <p className="mt-16 text-center text-stone-600" style={{ fontFamily: SERIF }}>지금은 볼 수 있는 뉴스가 없습니다. 잠시 후 다시 열어 주세요.</p>
                    ) : (
                        <>
                            {/* 1면 머리기사 */}
                            <article className="mt-5 pb-5 border-b-2 border-stone-900 lg:grid lg:grid-cols-[3fr_2fr] lg:gap-8">
                                <div>
                                    <span className="inline-block bg-red-800 text-[#f4efe4] text-[10px] font-bold px-2 py-0.5 uppercase tracking-[0.2em]">Top Story</span>
                                    <h2
                                        onClick={() => open(lead)}
                                        className="mt-2 text-2xl sm:text-4xl lg:text-5xl font-black leading-tight cursor-pointer hover:text-red-900"
                                        style={{ fontFamily: SERIF }}
                                    >
                                        {lead.titleKo || lead.title}
                                    </h2>
                                    {lead.titleKo && <p className="mt-2 text-sm italic text-stone-500" style={{ fontFamily: MASTHEAD }}>{lead.title}</p>}
                                </div>
                                <div className="mt-3 lg:mt-0 lg:border-l lg:border-stone-400 lg:pl-6">
                                    {summaryOf(lead) && (
                                        <p
                                            className="text-[15px] sm:text-base leading-7 text-stone-800 first-letter:float-left first-letter:text-5xl first-letter:leading-[0.85] first-letter:font-black first-letter:mr-2 first-letter:mt-1"
                                            style={{ fontFamily: SERIF }}
                                        >
                                            {summaryOf(lead)}
                                        </p>
                                    )}
                                    {byline(lead)}
                                </div>
                            </article>

                            {/* 나머지 기사: 신문 단(컬럼) */}
                            <div className="mt-2 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 md:divide-x divide-stone-300">
                                {rest.map((item, i) => (
                                    <article key={`${current}-${i}`} className="py-4 md:px-5 border-b border-stone-300">
                                        <h3
                                            onClick={() => open(item)}
                                            className="text-lg sm:text-xl font-bold leading-snug cursor-pointer hover:text-red-900"
                                            style={{ fontFamily: SERIF }}
                                        >
                                            {item.titleKo || item.title}
                                        </h3>
                                        {summaryOf(item) && (
                                            <p className="mt-1.5 text-sm leading-6 text-stone-700 line-clamp-4" style={{ fontFamily: SERIF }}>
                                                {summaryOf(item)}
                                            </p>
                                        )}
                                        {byline(item)}
                                    </article>
                                ))}
                            </div>
                        </>
                    )}

                    <footer className="mt-6 pt-2 border-t-4 border-double border-stone-900 text-center text-[11px] text-stone-500">
                        출처: Bing · Google 뉴스 · 한국어 제목과 요약은 AI 자동 번역이라 틀릴 수 있습니다.
                    </footer>
                </div>
            </div>

            {reading && <ArticleReader item={reading} onClose={() => setReading(null)} />}
        </div>,
        document.body
    );
};
