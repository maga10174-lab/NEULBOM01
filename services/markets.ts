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
