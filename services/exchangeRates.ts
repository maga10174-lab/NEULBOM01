// 환율 (1 USD 기준) — 메인 화면 환율 카드와 인보이스 화면이 함께 사용
// - 무료·키 없는 공개 환율 API 사용 (1순위 open.er-api.com, 실패 시 frankfurter.dev)
// - 브라우저에 3시간 저장해 두고 재사용 (매번 요청하지 않음)
export type Rates = { mxn: number; krw: number; updated: number }; // updated = ms

const CACHE_KEY = 'neulbom_fx_v1';
const CACHE_MS = 3 * 60 * 60 * 1000;

export const readCachedRates = (): Rates | null => {
    try {
        const r = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (r && r.mxn > 0 && r.krw > 0 && Date.now() - r.savedAt < CACHE_MS) return r;
    } catch { /* 저장소 사용 불가 */ }
    return null;
};

const writeCache = (r: Rates) => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...r, savedAt: Date.now() })); } catch { /* 무시 */ }
};

const fetchFromApi = async (): Promise<Rates> => {
    try {
        const res = await fetch('https://open.er-api.com/v6/latest/USD');
        const d = await res.json();
        if (d?.result === 'success' && d.rates?.MXN && d.rates?.KRW) {
            return { mxn: d.rates.MXN, krw: d.rates.KRW, updated: (d.time_last_update_unix || Date.now() / 1000) * 1000 };
        }
    } catch { /* 다음 출처로 */ }
    const res = await fetch('https://api.frankfurter.dev/v1/latest?from=USD&to=MXN,KRW');
    const d = await res.json();
    if (!d?.rates?.MXN || !d?.rates?.KRW) throw new Error('no rates');
    return { mxn: d.rates.MXN, krw: d.rates.KRW, updated: d.date ? new Date(d.date + 'T12:00:00Z').getTime() : Date.now() };
};

/** 저장된 값이 3시간 이내면 그 값을, 아니면 새로 받아 저장. 실패 시 예외. */
export const getRates = async (): Promise<Rates> => {
    const cached = readCachedRates();
    if (cached) return cached;
    const r = await fetchFromApi();
    writeCache(r);
    return r;
};
