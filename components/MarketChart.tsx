import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getHistory, type HistoryRange, type MarketHistory } from '../services/markets';
import { useLang } from '../services/lang';

// 주식·지수·코인 칸을 누르면 열리는 시세 그래프 창 (1주 · 1달 · 6달 · 1년, 코인은 달러/원화)
// 한국식 색: 오르면 빨강, 내리면 파랑

export type ChartTarget = {
    symbol: string;          // 지수·종목: Yahoo 심볼, 코인: BTC 등
    name: string;
    kind: 'index' | 'stock' | 'coin';
    currency?: string;       // 지수·종목의 통화
};

const RANGES: { key: HistoryRange; ko: string; es: string }[] = [
    { key: '1w', ko: '1주일', es: '1 sem' },
    { key: '1m', ko: '1개월', es: '1 mes' },
    { key: '6m', ko: '6개월', es: '6 meses' },
    { key: '1y', ko: '1년', es: '1 año' },
];

const fmtNum = (n: number, cur: string) => {
    if (cur === 'KRW') return n >= 1e8 ? `${(n / 1e8).toFixed(2)}억원` : `${Math.round(n).toLocaleString('en-US')}원`;
    const d = n >= 1000 ? 0 : n >= 1 ? 2 : 4;
    const s = n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return cur === 'USD' ? `$${s}` : cur === 'MXN' ? `${s} MXN` : s;
};
const fmtDate = (ms: number, withTime: boolean) => new Intl.DateTimeFormat('ko-KR', withTime
    ? { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Monterrey' }
    : { year: '2-digit', month: 'numeric', day: 'numeric', timeZone: 'America/Monterrey' }).format(new Date(ms));

const W = 640, H = 260, PAD_L = 8, PAD_R = 8, PAD_T = 16, PAD_B = 24;

const Chart: React.FC<{ points: [number, number][]; cur: string; up: boolean; withTime: boolean }> = ({ points, cur, up, withTime }) => {
    const [hover, setHover] = useState<number | null>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const { xs, ys, path, area } = useMemo(() => {
        const vals = points.map(p => p[1]);
        const min = Math.min(...vals), max = Math.max(...vals);
        const span = max - min || max * 0.01 || 1;
        const xs = points.map((_, i) => PAD_L + (i / (points.length - 1)) * (W - PAD_L - PAD_R));
        const ys = vals.map(v => PAD_T + (1 - (v - min) / span) * (H - PAD_T - PAD_B));
        const path = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join('');
        const area = `${path}L${xs[xs.length - 1].toFixed(1)},${H - PAD_B}L${xs[0].toFixed(1)},${H - PAD_B}Z`;
        return { xs, ys, path, area };
    }, [points]);
    const color = up ? '#e11d48' : '#2563eb';
    const onMove = (clientX: number) => {
        const r = svgRef.current?.getBoundingClientRect();
        if (!r) return;
        const x = ((clientX - r.left) / r.width) * W;
        let best = 0;
        xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = i; });
        setHover(best);
    };
    const h = hover !== null ? hover : null;
    const ticks = [0, Math.floor(points.length / 2), points.length - 1];
    return (
        <div className="relative select-none">
            <svg
                ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full h-[220px] sm:h-[260px] touch-none"
                preserveAspectRatio="none"
                onMouseMove={e => onMove(e.clientX)} onMouseLeave={() => setHover(null)}
                onTouchStart={e => onMove(e.touches[0].clientX)} onTouchMove={e => onMove(e.touches[0].clientX)} onTouchEnd={() => setHover(null)}
            >
                <defs>
                    <linearGradient id="mc-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.22" />
                        <stop offset="100%" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                </defs>
                {[0.25, 0.5, 0.75].map(f => <line key={f} x1={PAD_L} x2={W - PAD_R} y1={PAD_T + f * (H - PAD_T - PAD_B)} y2={PAD_T + f * (H - PAD_T - PAD_B)} stroke="#eef0f3" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
                <path d={area} fill="url(#mc-fill)" />
                <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                {h !== null && (
                    <>
                        <line x1={xs[h]} x2={xs[h]} y1={PAD_T} y2={H - PAD_B} stroke="#9ca3af" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
                        <circle cx={xs[h]} cy={ys[h]} r="4" fill={color} stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                    </>
                )}
            </svg>
            {/* 날짜 (최고·최저 값은 그래프 아래 칸에) */}
            <div className="flex justify-between text-[10px] text-gray-400 tabular-nums -mt-4 px-1">
                {ticks.map(i => <span key={i}>{fmtDate(points[i][0], withTime)}</span>)}
            </div>
            {h !== null && (
                <div
                    className="absolute top-2 -translate-x-1/2 rounded-lg bg-gray-900 text-white px-2.5 py-1.5 text-[11px] pointer-events-none whitespace-nowrap shadow-lg"
                    style={{ left: `${Math.min(85, Math.max(15, (xs[h] / W) * 100))}%` }}
                >
                    <b className="tabular-nums">{fmtNum(points[h][1], cur)}</b>
                    <span className="ml-1.5 opacity-70">{fmtDate(points[h][0], withTime)}</span>
                </div>
            )}
        </div>
    );
};

export const MarketChartModal: React.FC<{ target: ChartTarget | null; onClose: () => void }> = ({ target, onClose }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const [range, setRange] = useState<HistoryRange>('1m');
    const [cur, setCur] = useState<'USD' | 'KRW'>('USD');
    const [data, setData] = useState<MarketHistory | null>(null);

    useEffect(() => {
        if (!target) return;
        let alive = true;
        setData(null);
        getHistory(target.symbol, range, cur).then(d => { if (alive) setData(d); });
        return () => { alive = false; };
    }, [target, range, cur]);

    useEffect(() => {
        if (!target) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [target, onClose]);

    if (!target) return null;
    const isCoin = target.kind === 'coin';
    const points = data?.ok ? data.points || [] : [];
    // 지수는 통화 단위 없이 숫자만
    const curCode = target.kind === 'index' ? '' : data?.currency || (isCoin ? cur : target.currency || '');
    const first = points[0]?.[1], last = points[points.length - 1]?.[1];
    const diff = first && last ? ((last - first) / first) * 100 : null;
    const up = (diff ?? 0) >= 0;
    const hi = points.length ? Math.max(...points.map(p => p[1])) : null;
    const lo = points.length ? Math.min(...points.map(p => p[1])) : null;
    const rangeLabel = RANGES.find(r => r.key === range)!;

    return createPortal(
        <div className="fixed inset-0 z-[90] bg-black/50 flex items-end sm:items-center justify-center" onClick={onClose}>
            <div className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 max-h-[92dvh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-black tracking-wider text-gray-400">{isCoin ? t('암호화폐', 'Cripto') : target.kind === 'index' ? t('주식 지수', 'Índice') : t('주요 종목', 'Acción')} · {target.symbol}</p>
                        <h3 className="text-xl sm:text-2xl font-black text-gray-900">{target.name}</h3>
                    </div>
                    <button onClick={onClose} className="shrink-0 w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold" aria-label={t('닫기', 'Cerrar')}>✕</button>
                </div>

                <div className="mt-2 flex items-end gap-3 flex-wrap">
                    <p className="text-3xl font-black text-gray-900 tabular-nums">{last !== undefined ? fmtNum(last, curCode) : '—'}</p>
                    {diff !== null && (
                        <p className={`pb-1 font-bold tabular-nums ${up ? 'text-rose-600' : 'text-blue-600'}`}>
                            {up ? '▲' : '▼'} {Math.abs(diff).toFixed(2)}% <span className="text-xs font-medium text-gray-400">{t(`최근 ${rangeLabel.ko}`, rangeLabel.es)}</span>
                        </p>
                    )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                    <div className="inline-flex rounded-xl bg-gray-100 p-1">
                        {RANGES.map(r => (
                            <button key={r.key} onClick={() => setRange(r.key)} className={`px-3 sm:px-4 py-1.5 rounded-lg text-sm font-bold transition ${range === r.key ? 'bg-white shadow text-gray-900' : 'text-gray-500 hover:text-gray-800'}`}>
                                {t(r.ko, r.es)}
                            </button>
                        ))}
                    </div>
                    {isCoin && (
                        <div className="inline-flex rounded-xl bg-amber-50 p-1">
                            {(['USD', 'KRW'] as const).map(c => (
                                <button key={c} onClick={() => setCur(c)} className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${cur === c ? 'bg-white shadow text-amber-800' : 'text-amber-700/70 hover:text-amber-800'}`}>
                                    {c === 'USD' ? t('달러', 'USD') : t('원화', 'KRW')}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="mt-4 min-h-[240px] sm:min-h-[280px]">
                    {!data ? (
                        <div className="h-[240px] sm:h-[280px] rounded-2xl bg-gray-50 animate-pulse" />
                    ) : points.length > 1 ? (
                        <Chart key={`${target.symbol}-${range}-${cur}`} points={points} cur={curCode} up={up} withTime={range === '1w'} />
                    ) : (
                        <p className="py-20 text-center text-sm text-gray-500">{t('그래프 자료를 가져오지 못했습니다. 잠시 뒤 다시 열어 주세요.', 'No se pudo cargar la gráfica.')}</p>
                    )}
                </div>

                {hi !== null && lo !== null && (
                    <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                        <div className="rounded-xl bg-rose-50 px-3 py-2"><p className="text-[11px] text-rose-700 font-bold">{t('기간 최고', 'Máximo')}</p><p className="font-black tabular-nums">{fmtNum(hi, curCode)}</p></div>
                        <div className="rounded-xl bg-blue-50 px-3 py-2"><p className="text-[11px] text-blue-700 font-bold">{t('기간 최저', 'Mínimo')}</p><p className="font-black tabular-nums">{fmtNum(lo, curCode)}</p></div>
                    </div>
                )}
                <p className="mt-3 text-[11px] text-gray-400">
                    {t('자료: Yahoo Finance · 주식은 지연 시세', 'Fuente: Yahoo Finance')}{isCoin && cur === 'KRW' ? t(' · 원화는 달러 시세 × 그때 원/달러 환율', '') : ''} · {t('참고용이며 투자 추천이 아닙니다.', 'Solo informativo.')}
                </p>
            </div>
        </div>,
        document.body
    );
};

export default MarketChartModal;
