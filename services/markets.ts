// 주식 지수 · 암호화폐 시세 (늘봄 뉴스 워커 /markets 에서 10분마다 새로 받아옴)
// 개발 중에는 VITE_MARKETS_URL 로 로컬 워커 주소를 쓸 수 있음

export interface MarketIndex { symbol: string; ko: string; es: string; price: number; change: number | null; currency: string; time: number }
export interface MarketCoin { id: string; ko: string; symbol: string; usd: number; krw: number; change: number | null }
/** stocks: 주요 종목 (한국·미국 대표 대형주 + 몬테레이 본사 기업, 추천 아님) · coins: 앞 3개는 큰 칸, 나머지는 '그 밖의 코인' */
export interface Markets { ok: boolean; updated: number; indexes: MarketIndex[]; stocks?: MarketIndex[]; coins: MarketCoin[] }

const MARKETS_URL = (import.meta as any).env?.VITE_MARKETS_URL || 'https://neulbom-news.neulbom001.workers.dev/markets';
const CACHE_KEY = 'neulbom_markets_v2'; // v2: 주요 종목·코인 추가
const FRESH_MS = 10 * 60 * 1000;

export const readCachedMarkets = (): Markets | null => {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        return raw ? JSON.parse(raw) as Markets : null;
    } catch { return null; }
};

export const getMarkets = async (): Promise<Markets | null> => {
    const cached = readCachedMarkets();
    if (cached && Date.now() - cached.updated < FRESH_MS) return cached;
    try {
        const r = await fetch(MARKETS_URL);
        if (!r.ok) return cached;
        const d = await r.json() as Markets;
        if (!d?.ok) return cached;
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch { /* noop */ }
        return d;
    } catch {
        return cached;
    }
};

// 시세 그래프 (같은 워커 /history). 기간: 1w 1주 · 1m 1달 · 6m 6달 · 1y 1년, 코인은 USD/KRW
export type HistoryRange = '1w' | '1m' | '6m' | '1y';
export interface MarketHistory { ok: boolean; symbol?: string; currency?: string; points?: [number, number][]; reason?: string }
const historyMemo = new Map<string, { at: number; data: MarketHistory }>();

export const getHistory = async (symbol: string, range: HistoryRange, cur: 'USD' | 'KRW' = 'USD'): Promise<MarketHistory> => {
    const key = `${symbol}|${range}|${cur}`;
    const memo = historyMemo.get(key);
    if (memo && Date.now() - memo.at < 10 * 60 * 1000) return memo.data;
    try {
        const url = `${MARKETS_URL.replace(/\/markets$/, '/history')}?symbol=${encodeURIComponent(symbol)}&range=${range}&cur=${cur}`;
        const r = await fetch(url);
        const d = await r.json() as MarketHistory;
        if (d?.ok) historyMemo.set(key, { at: Date.now(), data: d });
        return d?.ok ? d : { ok: false, reason: d?.reason || `HTTP ${r.status}` };
    } catch (e: any) {
        return { ok: false, reason: e?.message || '연결 실패' };
    }
};
