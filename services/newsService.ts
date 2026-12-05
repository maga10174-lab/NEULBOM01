// 메인 화면 뉴스 헤드라인 (Cloudflare Workers 중계 서버 `news-worker/`에서 받아옴)

/** 배포한 중계 서버 주소. 비어 있으면 실제 사이트에서는 뉴스 칸을 숨깁니다. */
const PRODUCTION_NEWS_URL = 'https://neulbom-news.neulbom001.workers.dev/news';
const LOCAL_NEWS_URL = 'http://127.0.0.1:8787/news';

export const getNewsApiUrl = (): string => {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    if (host === 'localhost' || host === '127.0.0.1') {
        // 내 컴퓨터 미리보기: localStorage 'neulbom_news_local'=1 이면 로컬 중계 서버(wrangler dev), 주소를 넣으면 그 주소 사용
        try {
            const v = localStorage.getItem('neulbom_news_local');
            if (v) return v === '1' ? LOCAL_NEWS_URL : v;
        } catch { /* 없음 */ }
        return PRODUCTION_NEWS_URL || LOCAL_NEWS_URL;
    }
    return PRODUCTION_NEWS_URL;
};

/** 기사 대표 사진 (중계 서버가 원문에서 찾아 대신 전달). 내 컴퓨터 미리보기에서는 localStorage 'neulbom_thumb_base'로 바꿔 볼 수 있음 */
export const newsThumbUrl = (link: string): string => {
    let base = getNewsApiUrl().replace(/\/news$/, '');
    if (typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) {
        try { base = localStorage.getItem('neulbom_thumb_base') || base; } catch { /* 없음 */ }
    }
    return base ? `${base}/thumb?url=${encodeURIComponent(link)}` : '';
};

export type HeadlineItem = {
    title: string;
    titleKo?: string;
    /** 언론사가 제공한 1~2문장 요약 (원문) */
    summary?: string;
    /** 요약의 한국어 번역 */
    summaryKo?: string;
    source: string;
    link: string;
    publishedAt: string | null;
    /** 같은 소식을 다룬 다른 언론사 기사 (중복으로 묶여 목록에서 빠진 것) */
    related?: { source: string; link: string }[];
    /** 분야: 경제 / 문화 / 사건·사고 / 스포츠 / 그 밖 */
    category?: NewsCategory;
};

export type NewsCategory = 'economy' | 'culture' | 'incident' | 'sports' | 'other';

export type HeadlineSection = { label: string; items: HeadlineItem[] };

export type HeadlinesResponse = {
    updatedAt: string;
    translated: boolean;
    sections: Record<string, HeadlineSection>;
};

const CACHE_KEY = 'news_headlines_v2'; // v2: 분야(category)·더 많은 기사
const CACHE_DURATION = 30 * 60 * 1000; // 30분

const readCache = (): { timestamp: number; data: HeadlinesResponse } | null => {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

export const getHeadlines = async (): Promise<HeadlinesResponse | null> => {
    const url = getNewsApiUrl();
    if (!url) return null;

    const cached = readCache();
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) return cached.data;

    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: HeadlinesResponse = await res.json();
        if (!data?.sections) throw new Error('잘못된 응답');
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data }));
        } catch { /* 저장 실패해도 표시는 계속 */ }
        return data;
    } catch (error) {
        console.warn('뉴스를 가져오지 못했습니다:', error);
        return cached ? cached.data : null;
    }
};

export type ArticleMode = 'summary' | 'full';
export type ArticleResult =
    | { ok: true; mode: ArticleMode; paragraphs: string[]; truncated: boolean }
    | { ok: false; reason: string };

const articleMemo = new Map<string, ArticleResult>();

/** 기사 하나를 한국어로 (summary: 상세 요약, full: 전체 번역). 결과는 화면을 닫을 때까지 기억. */
export const getArticleKo = async (articleUrl: string, mode: ArticleMode): Promise<ArticleResult> => {
    const key = `${mode}|${articleUrl}`;
    const memo = articleMemo.get(key);
    if (memo) return memo;
    const base = getNewsApiUrl().replace(/\/news$/, '');
    if (!base) return { ok: false, reason: '뉴스 서버가 설정되지 않았습니다' };
    try {
        const res = await fetch(`${base}/article?mode=${mode}&url=${encodeURIComponent(articleUrl)}`);
        const data = (await res.json()) as ArticleResult;
        if (data.ok) articleMemo.set(key, data);
        return data;
    } catch {
        return { ok: false, reason: '인터넷 연결을 확인한 뒤 다시 시도해 주세요' };
    }
};

/** "3시간 전" 같은 상대 시간 */
export const timeAgo = (iso: string | null): string => {
    if (!iso) return '';
    const diff = Date.now() - new Date(iso).getTime();
    if (Number.isNaN(diff)) return '';
    const min = Math.floor(diff / 60000);
    if (min < 1) return '방금';
    if (min < 60) return `${min}분 전`;
    const hour = Math.floor(min / 60);
    if (hour < 24) return `${hour}시간 전`;
    return `${Math.floor(hour / 24)}일 전`;
};
