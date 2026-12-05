import React, { useEffect, useState } from 'react';
import { getMarkets, readCachedMarkets, type Markets, type MarketIndex } from '../services/markets';
import { useLang } from '../services/lang';
import { MarketChartModal, type ChartTarget } from './MarketChart';

// 주식 지수 · 암호화폐 시세 카드 (PC "몬테레이 생활" + 휴대폰 첫 화면)
// 한국식 색: 오르면 빨강 ▲, 내리면 파랑 ▼
// 칸을 누르면 시세 그래프 창(1주·1달·6달·1년)이 열림

const fmt = (n: number, digits = 2) => n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const fmtUsd = (n: number) => `$${n >= 100 ? fmt(n, 0) : n >= 1 ? fmt(n, 2) : fmt(n, 4)}`;
const fmtKrw = (n: number) => n >= 1e8 ? `${fmt(n / 1e8, 2)}억원` : n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString('en-US')}만원` : `${Math.round(n).toLocaleString('en-US')}원`;

const Change: React.FC<{ v: number | null; className?: string }> = ({ v, className = '' }) => {
    if (v === null || !isFinite(v)) return <span className={`text-gray-400 ${className}`}>-</span>;
    const up = v > 0, flat = Math.abs(v) < 0.005;
    return (
        <span className={`font-bold tabular-nums whitespace-nowrap ${flat ? 'text-gray-500' : up ? 'text-rose-600' : 'text-blue-600'} ${className}`}>
            {flat ? '' : up ? '▲' : '▼'} {Math.abs(v).toFixed(2)}%
        </span>
    );
};

const useMarkets = () => {
    const [data, setData] = useState<Markets | null>(() => readCachedMarkets());
    useEffect(() => {
        let alive = true;
        const load = () => getMarkets().then(d => { if (alive && d) setData(d); });
        load();
        const t = setInterval(load, 10 * 60 * 1000);
        return () => { alive = false; clearInterval(t); };
    }, []);
    return data;
};

const updatedLabel = (ms: number) => new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Monterrey' }).format(new Date(ms));

export const MarketsCard: React.FC<{ size?: 'pc' | 'mobile' }> = ({ size = 'pc' }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const data = useMarkets();
    const pc = size === 'pc';
    const [chart, setChart] = useState<ChartTarget | null>(null);
    const closeChart = React.useCallback(() => setChart(null), []);
    const tap = 'text-left transition hover:ring-2 hover:ring-gray-300 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer';

    const header = (
        <div className="flex items-center justify-between gap-2">
            <p className="font-black text-gray-900 whitespace-nowrap">📈 {t('주식 · 코인 시세', 'Bolsa y cripto')}</p>
            <span className="text-[11px] text-gray-400 truncate">
                {data ? `${t('몬테레이', 'MTY')} ${updatedLabel(data.updated)} ${t('기준', '')}` : ''}{pc && ` · ${t('주식은 지연 시세', 'bolsa con retraso')}`}
            </span>
        </div>
    );

    if (!data) {
        return (
            <div className={`rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] ${pc ? 'col-span-12 p-6' : 'p-4'}`}>
                {header}
                <div className={`mt-4 rounded-2xl bg-gray-50 animate-pulse ${pc ? 'h-24' : 'h-20'}`} />
            </div>
        );
    }

    const indexTiles = data.indexes.map(i => (
        <button type="button" key={i.symbol} onClick={() => setChart({ symbol: i.symbol, name: lang === 'es' ? i.es : i.ko, kind: 'index', currency: '' })} className={`${tap} rounded-2xl bg-gray-50 ${pc ? 'px-4 py-3' : 'px-3 py-2.5 w-32 shrink-0'}`}>
            <p className="text-[11px] font-bold text-gray-500 whitespace-nowrap">{lang === 'es' ? i.es : i.ko}</p>
            <p className={`${pc ? 'text-xl' : 'text-base'} font-black text-gray-900 tabular-nums leading-tight whitespace-nowrap`}>{fmt(i.price, 2)}</p>
            <Change v={i.change} className="text-xs" />
        </button>
    ));
    // 주요 종목 · 그 밖의 코인: 이름 / 가격 / 변동 한 줄짜리 작은 칸
    const fmtStock = (s: MarketIndex) => s.currency === 'KRW' ? `${Math.round(s.price).toLocaleString('en-US')}원`
        : s.currency === 'USD' ? `$${fmt(s.price, 2)}` : `${fmt(s.price, 2)} ${s.currency === 'MXN' ? 'MXN' : s.currency}`;
    const miniRow = (key: string, name: string, price: string, change: number | null, tone: string, onOpen: () => void, sub?: string) => (
        <button type="button" key={key} onClick={onOpen} className={`${tap} rounded-xl ${tone} px-3 py-2 ${pc ? '' : 'w-36 shrink-0'}`}>
            <div className="flex items-baseline justify-between gap-1.5">
                <p className="text-[12px] font-bold text-gray-700 truncate">{name}</p>
                <Change v={change} className="text-[11px]" />
            </div>
            <p className="text-[14px] font-black text-gray-900 tabular-nums whitespace-nowrap">{price}</p>
            {sub && <p className="text-[11px] text-gray-500 tabular-nums whitespace-nowrap">{sub}</p>}
        </button>
    );
    const stocks = data.stocks || [];
    const stockRows = stocks.map(s => miniRow(s.symbol, lang === 'es' ? s.es : s.ko, fmtStock(s), s.change, 'bg-gray-50',
        () => setChart({ symbol: s.symbol, name: lang === 'es' ? s.es : s.ko, kind: 'stock', currency: s.currency })));
    const mainCoins = data.coins.slice(0, 3);
    const moreCoins = data.coins.slice(3);
    const coinRows = moreCoins.map(c => miniRow(c.id, t(c.ko, c.symbol), c.usd > 0 ? fmtUsd(c.usd) : fmtKrw(c.krw), c.change, 'bg-amber-50/70',
        () => setChart({ symbol: c.symbol, name: `${t(c.ko, c.symbol)} (${c.symbol})`, kind: 'coin' }), c.usd > 0 && c.krw > 0 ? fmtKrw(c.krw) : undefined));
    const coinTiles = mainCoins.map(c => (
        <button type="button" key={c.id} onClick={() => setChart({ symbol: c.symbol, name: `${t(c.ko, c.symbol)} (${c.symbol})`, kind: 'coin' })} className={`${tap} rounded-2xl bg-amber-50 ${pc ? 'px-4 py-3' : 'px-3 py-2.5 w-36 shrink-0'}`}>
            <p className="text-[11px] font-bold text-amber-700 whitespace-nowrap">{t(c.ko, c.symbol)} <span className="text-amber-500">{c.symbol}</span></p>
            <p className={`${pc ? 'text-xl' : 'text-base'} font-black text-gray-900 tabular-nums leading-tight whitespace-nowrap`}>{c.usd > 0 ? fmtUsd(c.usd) : fmtKrw(c.krw)}</p>
            <p className="text-[11px] text-gray-500 tabular-nums whitespace-nowrap">{fmtKrw(c.krw)} · <Change v={c.change} /></p>
        </button>
    ));

    if (pc) {
        return (
            <div className="rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] p-6 col-span-12">
                <MarketChartModal target={chart} onClose={closeChart} />
                {header}
                <div className="mt-4 grid grid-cols-8 gap-3">
                    <div className="col-span-5">
                        <p className="text-xs font-bold text-gray-400 mb-2">{t('주식 지수', 'Índices')}</p>
                        <div className="grid grid-cols-5 gap-3">{indexTiles}</div>
                        {stockRows.length > 0 && (
                            <>
                                <p className="text-xs font-bold text-gray-400 mt-4 mb-2">{t('주요 종목', 'Acciones destacadas')} <span className="font-medium">· {t('한국·미국 대표 대형주와 몬테레이 본사 기업', 'grandes empresas de Corea, EE. UU. y Monterrey')}</span></p>
                                <div className="grid grid-cols-3 gap-2">{stockRows}</div>
                            </>
                        )}
                    </div>
                    <div className="col-span-3">
                        <p className="text-xs font-bold text-gray-400 mb-2">{t('암호화폐 (24시간 변동)', 'Cripto (24 h)')}</p>
                        <div className="grid grid-cols-3 gap-3">{coinTiles}</div>
                        {coinRows.length > 0 && (
                            <>
                                <p className="text-xs font-bold text-gray-400 mt-4 mb-2">{t('그 밖의 코인', 'Otras cripto')} <span className="font-medium">· {t('시가총액 상위', 'mayor capitalización')}</span></p>
                                <div className="grid grid-cols-3 gap-2">{coinRows}</div>
                            </>
                        )}
                    </div>
                </div>
                <p className="mt-3 text-[11px] text-gray-400">{t('칸을 누르면 1주·1달·6달·1년 그래프를 볼 수 있어요. 참고용 시세이며 투자 추천이 아닙니다.', 'Solo informativo, no es recomendación de inversión.')}</p>
            </div>
        );
    }

    return (
        <div className="rounded-3xl bg-white shadow-sm ring-1 ring-black/[0.04] p-4">
            <MarketChartModal target={chart} onClose={closeChart} />
            {header}
            <div className="mt-3 -mx-4 px-4 flex gap-2 overflow-x-auto overflow-y-hidden no-scrollbar">
                {coinTiles}
                {indexTiles}
            </div>
            {(stockRows.length > 0 || coinRows.length > 0) && (
                <>
                    <p className="mt-3 text-[11px] font-bold text-gray-400">{t('주요 종목 · 그 밖의 코인', 'Acciones y otras cripto')}</p>
                    <div className="mt-1.5 -mx-4 px-4 flex gap-2 overflow-x-auto overflow-y-hidden no-scrollbar">
                        {stockRows}
                        {coinRows}
                    </div>
                </>
            )}
            <p className="mt-2 text-[10px] text-gray-400">{t('옆으로 밀어서 더 보기 · 누르면 그래프 · 주식은 지연 시세 · 참고용이며 투자 추천이 아닙니다', 'Desliza para ver más · solo informativo')}</p>
        </div>
    );
};

export default MarketsCard;
