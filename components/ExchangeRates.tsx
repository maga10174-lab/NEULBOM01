import React, { useEffect, useState } from 'react';

import { getRates, readCachedRates, type Rates } from '../services/exchangeRates';

// 메인 화면 환율 카드 (달러·원화 → 페소). 환율은 services/exchangeRates.ts 에서 가져옴
const fmt = (n: number, digits: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const ExchangeRates: React.FC = () => {
    const [rates, setRates] = useState<Rates | null>(() => readCachedRates());
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        const load = () => {
            getRates()
                .then(r => { if (!alive) return; setRates(r); setFailed(false); })
                .catch(() => { if (alive) setFailed(true); });
        };
        load();
        const t = setInterval(load, 60 * 60 * 1000);
        return () => { alive = false; clearInterval(t); };
    }, []);

    if (!rates && failed) return null; // 불러오지 못하면 카드 자체를 숨김

    const items = rates
        ? [
            { top: '1 USD', unit: 'MXN', value: fmt(rates.mxn, 2), sub: '달러 → 페소' },
            { top: '1,000 KRW', unit: 'MXN', value: fmt((rates.mxn / rates.krw) * 1000, 2), sub: '원화 → 페소' },
            { top: '1 MXN', unit: 'KRW', value: fmt(rates.krw / rates.mxn, 1), sub: '페소 → 원화' },
        ]
        : null;

    const updated = rates ? new Date(rates.updated) : null;

    return (
        <div className="w-full max-w-md md:max-w-2xl lg:max-w-3xl mx-auto mb-1.5 sm:mb-2 px-1 sm:px-4 animate-fade-in-up-fast">
            <div className="relative bg-black/40 backdrop-blur-xl rounded-2xl border border-white/10 shadow-xl overflow-hidden px-3 py-1.5 sm:py-2.5">
                <div className="flex items-center justify-between mb-0.5 sm:mb-1.5 px-1">
                    <span className="text-[10px] sm:text-xs font-bold tracking-widest text-amber-300 uppercase">● 오늘의 환율 (Tipo de cambio)</span>
                    {updated && (
                        <span className="text-[10px] text-white/50">
                            {updated.getMonth() + 1}/{updated.getDate()} 기준
                        </span>
                    )}
                </div>
                <div className="grid grid-cols-3 divide-x divide-white/10">
                    {(items || [0, 1, 2].map(() => null)).map((it, i) => (
                        <div key={i} className="flex flex-col items-center text-center px-1">
                            {it ? (
                                <>
                                    <span className="text-[10px] sm:text-xs text-white/60 font-medium">{it.top}</span>
                                    <span className="text-white font-bold text-base sm:text-xl leading-tight tabular-nums">
                                        {it.value}
                                        <span className="text-[10px] sm:text-xs font-semibold text-white/70 ml-0.5">{it.unit}</span>
                                    </span>
                                    <span className="fit-hide hidden sm:block text-[11px] text-white/40">{it.sub}</span>
                                </>
                            ) : (
                                <span className="h-10 w-16 rounded bg-white/10 animate-pulse" />
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default ExchangeRates;
