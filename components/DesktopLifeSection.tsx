import React, { useEffect, useMemo, useState } from 'react';
import { getRates, readCachedRates, type Rates } from '../services/exchangeRates';
import { subscribeHomeContent, type HomeContent } from '../services/homeContent';
import { useLang } from '../services/lang';
import type { RecommendationItem } from '../types';
import { KoreaCallCard, HolidayContactCard, TodayPhotoCard, GuestRequestCard } from './DesktopLifeExtraCards';
import { MarketsCard } from './MarketsCard';

// PC 첫 화면 아래 "몬테레이 생활" 카드 모음 (가로 1024px 이상에서만 보임)
// ① 오늘의 스페인어 ② 환율 계산기 ③ 5일 날씨 ④ 늘봄에서 출발하면 ⑥ 손님 후기 ⑦ 이번 주 몬테레이

const CARD = 'rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] p-6';
const ORIGIN = 'Av. Almería 302, Almería, 66626 Cdad. Apodaca, N.L.';

const mexicoToday = () => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

// ---------- ① 오늘의 스페인어 ----------
const PHRASES: [string, string, string, string][] = [
    ['¿Cuánto cuesta?', '꾸안또 꾸에스따?', '이거 얼마예요?', '가게·시장에서 가장 많이 쓰는 말'],
    ['La cuenta, por favor', '라 꾸엔따, 뽀르 파보르', '계산서 주세요', '식당에서 손을 살짝 들고 말하면 돼요'],
    ['¿Dónde está el baño?', '돈데 에스따 엘 바뇨?', '화장실이 어디예요?', '멕시코에선 sanitario 라고도 해요'],
    ['Sin picante, por favor', '신 삐깐떼, 뽀르 파보르', '안 맵게 해 주세요', '몬테레이 살사는 생각보다 매워요'],
    ['Lléneme el tanque', '예네메 엘 땅께', '기름 가득 넣어 주세요', '주유소는 직원이 넣어 줘요. 팁 10~20페소'],
    ['¿Me da factura?', '메 다 팍뚜라?', '영수증(세금계산서) 주세요', '회사 경비 처리할 때 꼭 필요해요'],
    ['Mucho gusto', '무초 구스또', '만나서 반가워요', '처음 인사할 때 악수와 함께'],
    ['¿Acepta tarjeta?', '아쎕따 따르헤따?', '카드 되나요?', '작은 가게는 현금만 받는 곳이 많아요'],
    ['Para llevar', '빠라 예바르', '포장해 주세요', '먹고 갈 땐 "para comer aquí"'],
    ['¿Me puede ayudar?', '메 뿌에데 아유다르?', '좀 도와주시겠어요?', '정중하게 부탁할 때'],
    ['No hablo español', '노 아블로 에스빠뇰', '스페인어를 못 해요', '천천히: "más despacio, por favor"'],
    ['Buenos días', '부에노스 디아스', '좋은 아침이에요', '오후엔 Buenas tardes, 밤엔 Buenas noches'],
    ['¿A qué hora abre?', '아 께 오라 아브레?', '몇 시에 열어요?', '닫는 시간은 "¿A qué hora cierra?"'],
    ['Aquí está bien', '아끼 에스따 비엔', '여기서 내려 주세요', '택시·우버에서 내릴 때'],
    ['Una mesa para dos', '우나 메사 빠라 도스', '두 명 자리 주세요', '숫자만 바꿔서: tres(3), cuatro(4)'],
    ['¿Tiene otra talla?', '띠에네 오뜨라 따야?', '다른 사이즈 있어요?', '쇼핑몰에서 옷 살 때'],
    ['Está muy rico', '에스따 무이 리꼬', '정말 맛있어요', '식당 직원이 아주 좋아하는 말'],
    ['¿Dónde hay un cajero?', '돈데 아이 운 까헤로?', 'ATM 어디 있어요?', '은행 안 ATM이 더 안전해요'],
    ['Me duele aquí', '메 두엘레 아끼', '여기가 아파요', '약국은 Farmacia, 병원은 Hospital'],
    ['Con permiso', '꼰 뻬르미소', '실례합니다 (지나갈게요)', '사람 사이를 지나갈 때'],
    ['De nada', '데 나다', '천만에요', 'Gracias(고마워요) 에 대한 대답'],
    ['¿Qué me recomienda?', '께 메 레꼬미엔다?', '뭘 추천하세요?', '메뉴 고르기 어려울 때'],
    ['Todo bien', '또도 비엔', '다 괜찮아요', '안부 인사에 대한 가장 흔한 대답'],
    ['¿Cuánto tiempo tarda?', '꾸안또 띠엠뽀 따르다?', '얼마나 걸려요?', '음식·수리·이동 시간 물을 때'],
    ['Quiero cambiar dólares', '끼에로 깜비아르 돌라레스', '달러를 바꾸고 싶어요', '환전소는 Casa de cambio'],
    ['¿Hay estacionamiento?', '아이 에스따시오나미엔또?', '주차장 있어요?', '대형마트는 대부분 무료 주차'],
    ['Nos vemos mañana', '노스 베모스 마냐나', '내일 봐요', '회사 동료와 퇴근할 때'],
    ['¡Salud!', '살룻!', '건배! / (재채기 후) 몸조심!', '두 가지 뜻으로 써요'],
    ['¿Me lo envuelve?', '메 로 엔부엘베?', '포장(선물 포장) 해 주세요', '백화점에서 선물 살 때'],
    ['Que le vaya bien', '께 레 바야 비엔', '잘 가세요 / 좋은 하루 되세요', '헤어질 때 정중한 인사'],
];

const dayOfYear = () => {
    const [y, m, d] = mexicoToday().split('-').map(Number);
    return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
};

const SpanishCard: React.FC = () => {
    const [i, setI] = useState(() => dayOfYear() % PHRASES.length);
    const [es, pron, ko, tip] = PHRASES[i];
    const speak = () => {
        if (!('speechSynthesis' in window)) return;
        const u = new SpeechSynthesisUtterance(es);
        u.lang = 'es-MX';
        u.rate = 0.85;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
    };
    return (
        <div className={`${CARD} col-span-4 flex flex-col`}>
            <div className="flex items-center justify-between">
                <p className="font-black text-gray-900">🗣 오늘의 스페인어 한마디</p>
                <span className="text-xs text-gray-400">{i + 1} / {PHRASES.length}</span>
            </div>
            <div className="mt-5 flex-1 rounded-2xl bg-amber-50 p-5">
                <p className="text-[28px] font-black text-gray-900 leading-tight">{es}</p>
                <p className="mt-1 text-sm text-amber-700 font-bold">{pron}</p>
                <p className="mt-3 text-gray-700">{ko}</p>
                <p className="mt-1 text-xs text-gray-500">💡 {tip}</p>
            </div>
            <div className="mt-4 flex gap-2">
                <button onClick={speak} className="flex-1 h-10 rounded-xl bg-gray-900 hover:bg-black text-white text-sm font-bold">🔊 발음 듣기</button>
                <button onClick={() => setI(v => (v + 1) % PHRASES.length)} className="flex-1 h-10 rounded-xl border border-gray-300 hover:bg-gray-50 text-sm font-bold">다음 표현 ›</button>
            </div>
        </div>
    );
};

// ---------- ② 환율 계산기 ----------
// 숫자에 1,000 단위 콤마 (소수점 아래는 2자리까지)
const withCommas = (v: string) => {
    const clean = v.replace(/[^\d.]/g, '');
    const [int, ...rest] = clean.split('.');
    const intPart = int.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return rest.length ? `${intPart || '0'}.${rest.join('').slice(0, 2)}` : intPart;
};
const fmtCalc = (n: number, digits: number) => n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });

const CalcCard: React.FC = () => {
    const [rates, setRates] = useState<Rates | null>(() => readCachedRates());
    const [mxn, setMxn] = useState<number | null>(500);
    const [edit, setEdit] = useState<{ k: 'mxn' | 'krw' | 'usd'; v: string } | null>(null);
    useEffect(() => { getRates().then(setRates).catch(() => {}); }, []);

    // rates.mxn = 1 USD 당 페소, rates.krw = 1 USD 당 원
    const toVal = (k: 'mxn' | 'krw' | 'usd') => {
        if (edit?.k === k) return edit.v;
        if (mxn === null || !rates) return '';
        if (k === 'mxn') return fmtCalc(mxn, 2);
        if (k === 'krw') return fmtCalc(Math.round((mxn / rates.mxn) * rates.krw), 0);
        return (mxn / rates.mxn).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    const onChange = (k: 'mxn' | 'krw' | 'usd', v: string) => {
        const shown = withCommas(v);
        setEdit({ k, v: shown });
        const n = parseFloat(shown.replace(/,/g, ''));
        if (!rates || !isFinite(n)) { setMxn(null); return; }
        setMxn(k === 'mxn' ? n : k === 'krw' ? (n / rates.krw) * rates.mxn : n * rates.mxn);
    };
    const row = (k: 'mxn' | 'krw' | 'usd', label: string) => (
        <label className="flex items-center gap-3 rounded-2xl bg-gray-50 focus-within:ring-2 focus-within:ring-primary-300 px-4 py-3">
            <span className="w-24 shrink-0 font-bold text-gray-500 whitespace-nowrap">{label}</span>
            <input
                type="text" inputMode="decimal"
                value={toVal(k)}
                onChange={e => onChange(k, e.target.value)}
                onBlur={() => setEdit(null)}
                className="flex-1 min-w-0 w-full bg-transparent text-2xl font-black text-right outline-none tabular-nums"
            />
        </label>
    );
    return (
        <div className={`${CARD} col-span-4 flex flex-col`}>
            <p className="font-black text-gray-900">🧮 환율 계산기</p>
            <p className="text-xs text-gray-400 mt-0.5">가게에서 가격 볼 때 바로 계산</p>
            {rates ? (
                <div className="mt-5 space-y-3">
                    {row('mxn', '페소 MXN')}
                    {row('krw', '원화 KRW')}
                    {row('usd', '달러 USD')}
                </div>
            ) : <div className="mt-5 flex-1 rounded-2xl bg-gray-50 animate-pulse" />}
            <p className="mt-3 text-[11px] text-gray-400">어느 칸에 숫자를 넣어도 나머지가 바뀝니다 · 오늘 환율 기준</p>
        </div>
    );
};

// ---------- ③ 5일 날씨 ----------
type Forecast = { time: string[]; code: number[]; max: number[]; min: number[]; rain: (number | null)[] };
const wmo = (c: number): [string, string] =>
    c === 0 ? ['☀️', '맑음'] : c <= 2 ? ['🌤', '구름 조금'] : c === 3 ? ['☁️', '흐림'] : c <= 48 ? ['🌫', '안개']
        : c <= 67 ? ['🌧', '비'] : c <= 77 ? ['🌨', '눈'] : c <= 82 ? ['🌦', '소나기'] : ['⛈', '뇌우'];
const FC_KEY = 'neulbom_forecast_v1';

const ForecastCard: React.FC = () => {
    const [fc, setFc] = useState<Forecast | null>(() => {
        try {
            const c = JSON.parse(localStorage.getItem(FC_KEY) || 'null');
            return c && Date.now() - c.at < 3 * 3600 * 1000 ? c.fc : null;
        } catch { return null; }
    });
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        if (fc) return;
        fetch('https://api.open-meteo.com/v1/forecast?latitude=25.7781&longitude=-100.1880&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FMonterrey&forecast_days=5')
            .then(r => r.json())
            .then(d => {
                const D = d.daily;
                const next: Forecast = { time: D.time, code: D.weathercode, max: D.temperature_2m_max, min: D.temperature_2m_min, rain: D.precipitation_probability_max };
                setFc(next);
                try { localStorage.setItem(FC_KEY, JSON.stringify({ at: Date.now(), fc: next })); } catch { /* noop */ }
            })
            .catch(() => setFailed(true));
    }, [fc]);
    const wd = ['일', '월', '화', '수', '목', '금', '토'];
    const tip = useMemo(() => {
        if (!fc) return '';
        const lo = Math.round(Math.min(...fc.min)), hi = Math.round(Math.max(...fc.max));
        const rain = Math.max(...fc.rain.map(x => x || 0));
        return `👕 이번 주 ${lo}°~${hi}° · ${lo < 10 ? '아침저녁 쌀쌀해요, 겉옷 챙기세요' : hi >= 33 ? '많이 더워요, 물 자주 드세요' : '낮엔 반팔도 괜찮아요'}${rain >= 50 ? ' · ☔ 우산 준비' : ''}`;
    }, [fc]);
    if (failed && !fc) return null;
    return (
        <div className={`${CARD} col-span-4 flex flex-col`}>
            <div className="flex items-center justify-between">
                <p className="font-black text-gray-900">🌤 몬테레이 5일 날씨</p>
                <a href="https://www.google.com/search?q=Monterrey+weather" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-primary-700 hover:underline">자세히 ›</a>
            </div>
            <div className="mt-5 grid grid-cols-5 gap-2 text-center">
                {fc ? fc.time.map((t, i) => {
                    const [ic, txt] = wmo(fc.code[i]);
                    const day = new Date(`${t}T12:00:00`).getDay();
                    return (
                        <div key={t} title={txt} className={`rounded-2xl py-3 ${i === 0 ? 'bg-primary-50 ring-1 ring-primary-200' : 'bg-gray-50'}`}>
                            <p className={`text-xs font-bold ${i === 0 ? 'text-primary-700' : 'text-gray-500'}`}>{i === 0 ? '오늘' : wd[day]}</p>
                            <p className="text-2xl my-1">{ic}</p>
                            <p className="text-sm font-black">{Math.round(fc.max[i])}°</p>
                            <p className="text-xs text-gray-400">{Math.round(fc.min[i])}°</p>
                            <p className="text-[10px] text-sky-600 mt-1">☔ {fc.rain[i] ?? 0}%</p>
                        </div>
                    );
                }) : [0, 1, 2, 3, 4].map(i => <div key={i} className="h-32 rounded-2xl bg-gray-50 animate-pulse" />)}
            </div>
            {tip && <div className="mt-4 rounded-xl bg-sky-50 text-sky-800 text-sm px-4 py-3">{tip}</div>}
        </div>
    );
};

// ---------- ④ 늘봄에서 출발하면 ----------
const ROUTES: [string, string, string, string, string][] = [
    ['✈️', '몬테레이 국제공항', 'Aeropuerto (MTY)', '15~20분', 'Aeropuerto Internacional de Monterrey'],
    ['🏭', '기아 자동차 멕시코', 'Kia Motors Mexico', '25~35분', 'Av. Kia 777, 66679 Kía Motors, N.L.'],
    ['🏭', '현대 모비스', 'Hyundai Mobis', '20~30분', 'Hyundai Mobis Mexico'],
    ['🏗', '아포다카 산업단지', 'Parque Industrial Apodaca', '15~20분', 'Parque Industrial Apodaca'],
    ['🏙', '몬테레이 센트로', 'Macroplaza', '30~40분', 'Macroplaza Monterrey'],
];
const RoutesCard: React.FC<{ wide: boolean }> = ({ wide }) => (
    <div className={`${CARD} ${wide ? 'col-span-12' : 'col-span-5'}`}>
        <div className="flex items-center justify-between">
            <p className="font-black text-gray-900">🚗 늘봄에서 출발하면</p>
            <span className="text-[11px] text-gray-400">누르면 구글 지도 실시간 길찾기</span>
        </div>
        <ul className={`mt-3 ${wide ? 'grid grid-cols-5 gap-3' : 'divide-y divide-gray-100'}`}>
            {ROUTES.map(([ic, name, sub, time, q]) => (
                <li key={name}>
                    <a
                        href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(ORIGIN)}&destination=${encodeURIComponent(q)}&travelmode=driving`}
                        target="_blank" rel="noopener noreferrer"
                        className={wide
                            ? 'flex flex-col gap-1 rounded-2xl px-4 py-3 bg-gray-50 hover:bg-gray-100 h-full'
                            : 'flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-gray-50'}
                    >
                        <span className={wide ? 'text-2xl' : 'text-xl w-8 text-center'}>{ic}</span>
                        <span className="flex-1 min-w-0">
                            <span className="block font-bold text-sm text-gray-800 truncate">{name}</span>
                            <span className="block text-[11px] text-gray-400 truncate">{sub}</span>
                        </span>
                        <span className={`font-black text-gray-800 whitespace-nowrap ${wide ? 'text-lg' : 'text-sm'}`}>{time}{wide && <span className="ml-1 text-xs font-bold text-primary-700">길찾기 ›</span>}</span>
                        {!wide && <span className="text-gray-300">›</span>}
                    </a>
                </li>
            ))}
        </ul>
    </div>
);

// ---------- ⑥ 손님 후기 ----------
const ReviewsCard: React.FC<{ reviews: HomeContent['reviews']; span: string }> = ({ reviews, span }) => {
    const [i, setI] = useState(0);
    useEffect(() => {
        if (reviews.length < 2) return;
        const t = setInterval(() => setI(v => (v + 1) % reviews.length), 7000);
        return () => clearInterval(t);
    }, [reviews.length]);
    const r = reviews[i % reviews.length];
    if (!r) return null;
    return (
        <div className={`${CARD} ${span} flex flex-col`}>
            <p className="font-black text-gray-900">💬 묵어 본 손님 이야기</p>
            <div className="mt-4 flex-1 rounded-2xl bg-gray-50 p-5">
                <p className="text-amber-400 text-lg tracking-wider">{'★'.repeat(Math.max(1, Math.min(5, r.stars || 5)))}</p>
                <p className="mt-2 text-[17px] leading-relaxed text-gray-800" style={{ fontFamily: "'Noto Serif KR', serif" }}>“{r.text}”</p>
                {r.who && <p className="mt-3 text-xs text-gray-500">{r.who}</p>}
            </div>
            {reviews.length > 1 && (
                <div className="mt-3 flex items-center gap-1">
                    {reviews.map((x, k) => (
                        <button key={x.id} onClick={() => setI(k)} aria-label={`후기 ${k + 1}`} className={`h-1.5 rounded-full transition-all ${k === i % reviews.length ? 'w-5 bg-gray-700' : 'w-1.5 bg-gray-300'}`} />
                    ))}
                </div>
            )}
        </div>
    );
};

// ---------- ⑦ 이번 주 몬테레이 ----------
const EventsCard: React.FC<{ events: HomeContent['events']; span: string }> = ({ events, span }) => {
    const today = mexicoToday();
    const list = events.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    if (!list.length) return null;
    const wd = ['일', '월', '화', '수', '목', '금', '토'];
    return (
        <div className={`${CARD} ${span}`}>
            <p className="font-black text-gray-900">📅 다가오는 몬테레이 일정</p>
            <ul className="mt-4 space-y-3">
                {list.map(e => {
                    const d = new Date(`${e.date}T12:00:00`);
                    const isToday = e.date === today;
                    return (
                        <li key={e.id} className="flex gap-3">
                            <div className={`w-12 shrink-0 rounded-xl text-center py-1.5 ${isToday ? 'bg-primary-700 text-white' : 'bg-primary-50 text-primary-700'}`}>
                                <p className="text-[10px] font-bold">{isToday ? '오늘' : `${d.getMonth() + 1}월 ${wd[d.getDay()]}`}</p>
                                <p className="text-lg font-black leading-none">{d.getDate()}</p>
                            </div>
                            <div className="min-w-0">
                                <p className="font-bold text-sm text-gray-800">{e.title}</p>
                                {e.detail && <p className="text-xs text-gray-500 mt-0.5">{e.detail}</p>}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export const DesktopLifeSection: React.FC<{ onBook?: () => void; recommendations?: RecommendationItem[] }> = ({ recommendations = [] }) => {
    const { lang } = useLang();
    const [content, setContent] = useState<HomeContent>({ reviews: [], events: [] });
    useEffect(() => subscribeHomeContent(setContent), []);

    const today = mexicoToday();
    const hasReviews = content.reviews.length > 0;
    const hasEvents = content.events.some(e => e.date >= today);

    return (
        <section id="monterrey-life" className="px-5 xl:px-7 pt-2 pb-14 scroll-mt-14">
            <div className="mb-5">
                <p className="text-xs font-bold tracking-[0.25em] text-primary-700">VIDA EN MONTERREY</p>
                <h2 className="mt-1 text-3xl font-black text-gray-900">
                    {lang === 'es' ? 'Vida en Monterrey' : '몬테레이 생활'} <span className="text-lg text-gray-400 font-bold">{lang === 'es' ? 'se actualiza a diario' : '매일 바뀌는 정보'}</span>
                </h2>
            </div>
            <div className="grid grid-cols-12 gap-5 xl:gap-6">
                <SpanishCard />
                <CalcCard />
                <ForecastCard />
                <MarketsCard />
                <KoreaCallCard />
                <HolidayContactCard />
                <TodayPhotoCard recommendations={recommendations} />
                <GuestRequestCard />
                <RoutesCard wide />
                {hasReviews && <ReviewsCard reviews={content.reviews} span={hasEvents ? 'col-span-7' : 'col-span-12'} />}
                {hasEvents && <EventsCard events={content.events} span={hasReviews ? 'col-span-5' : 'col-span-12'} />}
            </div>
        </section>
    );
};

export default DesktopLifeSection;
