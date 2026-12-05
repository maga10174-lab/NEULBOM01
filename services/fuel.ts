// 몬테레이 기름값 (늘봄 뉴스 워커 /fuel — 멕시코 에너지규제위원회 CRE 공개 자료, 6시간마다 갱신)
// 개발 중에는 VITE_FUEL_URL 로 로컬 워커 주소를 쓸 수 있음

export type FuelType = 'regular' | 'premium' | 'diesel';
export interface FuelStat { avg: number; min: number; max: number; count: number }
export interface FuelStation { name: string; lat: number; lng: number; km: number; regular?: number; premium?: number; diesel?: number }
export interface FuelData {
    ok: boolean;
    updated: number;
    metro: Record<FuelType, FuelStat | null> & { stations: number };
    near: Record<FuelType, FuelStation[]> & { stations: number };
}

const FUEL_URL = (import.meta as any).env?.VITE_FUEL_URL || 'https://neulbom-news.neulbom001.workers.dev/fuel';
const CACHE_KEY = 'neulbom_fuel_v2';
const FRESH_MS = 3 * 3600 * 1000;

export const readCachedFuel = (): FuelData | null => {
    try { const raw = localStorage.getItem(CACHE_KEY); return raw ? JSON.parse(raw) as FuelData : null; } catch { return null; }
};

export const getFuel = async (): Promise<FuelData | null> => {
    const cached = readCachedFuel();
    if (cached && Date.now() - cached.updated < FRESH_MS) return cached;
    try {
        const r = await fetch(FUEL_URL);
        const d = await r.json() as FuelData;
        if (!d?.ok) return cached;
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch { /* noop */ }
        return d;
    } catch {
        return cached;
    }
};
