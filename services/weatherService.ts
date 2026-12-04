// 서울·몬테레이 현재 날씨 (Open-Meteo: 무료, API 키 불필요)
// https://open-meteo.com/en/docs

export type CityWeather = { temp: number; weather: string };
export type WeatherInfo = { seoul: CityWeather; monterrey: CityWeather };

const CACHE_KEY = 'weather_info_v2';
const CACHE_DURATION = 30 * 60 * 1000; // 30분

const CITIES = [
    { key: 'seoul', lat: 37.5665, lon: 126.978 },
    { key: 'monterrey', lat: 25.6866, lon: -100.3161 },
] as const;

/** WMO 날씨 코드 → 짧은 한글 설명 (Dashboard의 아이콘 선택에 사용) */
const describeWeatherCode = (code: number): string => {
    if (code === 0) return '맑음';
    if (code === 1) return '대체로 맑음';
    if (code === 2) return '구름 조금';
    if (code === 3) return '흐림';
    if (code === 45 || code === 48) return '안개';
    if (code >= 51 && code <= 57) return '이슬비';
    if (code >= 61 && code <= 67) return '비';
    if (code >= 71 && code <= 77) return '눈';
    if (code >= 80 && code <= 82) return '소나기 비';
    if (code === 85 || code === 86) return '눈';
    if (code >= 95) return '뇌우 비';
    return '구름';
};

const readCache = (): { timestamp: number; data: WeatherInfo } | null => {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

export const getWeatherInfo = async (): Promise<WeatherInfo | null> => {
    const cached = readCache();
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) return cached.data;

    const url =
        'https://api.open-meteo.com/v1/forecast' +
        `?latitude=${CITIES.map(c => c.lat).join(',')}` +
        `&longitude=${CITIES.map(c => c.lon).join(',')}` +
        '&current=temperature_2m,weather_code&timezone=auto';

    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.json();
        // 여러 지점을 요청하면 배열로, 한 지점이면 객체로 옵니다.
        const list = Array.isArray(body) ? body : [body];
        if (list.length < CITIES.length) throw new Error('응답 지점 수가 부족합니다');

        const toCity = (item: any): CityWeather => ({
            temp: Math.round(Number(item.current.temperature_2m)),
            weather: describeWeatherCode(Number(item.current.weather_code)),
        });
        const data: WeatherInfo = { seoul: toCity(list[0]), monterrey: toCity(list[1]) };

        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data }));
        } catch { /* 저장 공간이 막혀 있어도 표시는 계속 */ }
        return data;
    } catch (error) {
        console.warn('날씨 정보를 가져오지 못했습니다:', error);
        // 실패하면 예전 값이라도 표시
        return cached ? cached.data : null;
    }
};
