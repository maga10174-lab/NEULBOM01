import React, { useEffect, useState } from 'react';
import { getFuel, readCachedFuel, type FuelData, type FuelType } from '../services/fuel';
import { CloseIcon } from './icons';

// PC 왼쪽 메뉴 "기름값" · "교통 정보" 창

const HOME = { lat: 25.7781, lng: -100.1880, label: 'Av. Almería 302, Almería, 66626 Cdad. Apodaca, N.L.' };

export const PanelModal: React.FC<{ title: string; sub?: string; onClose: () => void; children: React.ReactNode }> = ({ title, sub, onClose, children }) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    }, [onClose]);
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div className="w-full max-w-5xl max-h-[calc(100dvh-48px)] flex flex-col rounded-3xl bg-[#F7F8F6] shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-100">
                    <div>
                        <p className="text-xl font-black text-gray-900">{title}</p>
                        {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 text-gray-500" aria-label="닫기"><CloseIcon className="w-6 h-6" /></button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-6">{children}</div>
            </div>
        </div>
    );
};

// ───────── 기름값 ─────────
const FUEL_LABEL: Record<FuelType, [string, string, string]> = {
    regular: ['일반 (Magna)', 'Regular', 'bg-emerald-600'],
    premium: ['고급 (Premium)', 'Premium', 'bg-rose-600'],
    diesel: ['경유 (Diésel)', 'Diésel', 'bg-gray-800'],
};
const peso = (n?: number) => (typeof n === 'number' ? `$${n.toFixed(2)}` : '—');
const timeLabel = (ms: number) => new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Monterrey' }).format(new Date(ms));

export const FuelPanel: React.FC = () => {
    const [data, setData] = useState<FuelData | null>(() => readCachedFuel());
    const [failed, setFailed] = useState(false);
    const [type, setType] = useState<FuelType>('regular');
    useEffect(() => { getFuel().then(d => (d ? setData(d) : setFailed(true))); }, []);

    if (!data) {
        return failed
            ? <p className="py-16 text-center text-gray-500">기름값 자료를 가져오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>
            : <div className="grid grid-cols-3 gap-4">{[0, 1, 2].map(i => <div key={i} className="h-36 rounded-2xl bg-white animate-pulse" />)}</div>;
    }

    const list = data.near[type] || [];
    return (
        <div>
            <div className="grid grid-cols-3 gap-4">
                {(Object.keys(FUEL_LABEL) as FuelType[]).map(k => {
                    const st = data.metro[k];
                    const [ko, , tone] = FUEL_LABEL[k];
                    return (
                        <button key={k} onClick={() => setType(k)} className={`text-left rounded-2xl bg-white p-5 ring-2 transition ${type === k ? 'ring-primary-500 shadow-md' : 'ring-transparent hover:ring-gray-200'}`}>
                            <span className={`inline-block text-[11px] font-black text-white rounded-full px-2.5 py-0.5 ${tone}`}>{ko}</span>
                            <p className="mt-3 text-[11px] font-bold text-gray-400">몬테레이 도시권 평균 · 1리터</p>
                            <p className="text-4xl font-black text-gray-900 tabular-nums">{st ? peso(st.avg) : '—'}<span className="text-base font-bold text-gray-400 ml-1">MXN</span></p>
                            {st && <p className="mt-1 text-xs text-gray-500 tabular-nums">최저 {peso(st.min)} · 최고 {peso(st.max)} · 주유소 {st.count}곳</p>}
                        </button>
                    );
                })}
            </div>

            <div className="mt-6 rounded-2xl bg-white p-5">
                <div className="flex items-center justify-between">
                    <p className="font-black text-gray-900">⛽ 늘봄 근처 싼 주유소 <span className="text-sm font-bold text-gray-400">· {FUEL_LABEL[type][0]} 기준 · 6km 안</span></p>
                    <div className="flex gap-1">
                        {(Object.keys(FUEL_LABEL) as FuelType[]).map(k => (
                            <button key={k} onClick={() => setType(k)} className={`px-3 py-1.5 rounded-full text-xs font-bold ${type === k ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{FUEL_LABEL[k][1]}</button>
                        ))}
                    </div>
                </div>
                {list.length === 0 ? <p className="py-8 text-center text-sm text-gray-400">근처에 이 기름을 파는 주유소 정보가 없습니다.</p> : (
                    <table className="mt-3 w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-400 border-b">
                                <th className="py-2 font-bold w-8">#</th><th className="py-2 font-bold">주유소</th><th className="py-2 font-bold text-right">거리</th>
                                <th className="py-2 font-bold text-right">일반</th><th className="py-2 font-bold text-right">고급</th><th className="py-2 font-bold text-right">경유</th><th className="py-2" />
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {list.map((s, i) => (
                                <tr key={`${s.name}-${s.lat}`} className="hover:bg-gray-50">
                                    <td className="py-2.5 font-black text-gray-400">{i + 1}</td>
                                    <td className="py-2.5 font-bold text-gray-800 max-w-[260px] truncate" title={s.name}>{s.name}</td>
                                    <td className="py-2.5 text-right text-gray-500 tabular-nums">{s.km.toFixed(1)}km</td>
                                    {(['regular', 'premium', 'diesel'] as FuelType[]).map(k => (
                                        <td key={k} className={`py-2.5 text-right tabular-nums ${k === type ? 'font-black text-gray-900' : 'text-gray-500'}`}>{peso(s[k])}</td>
                                    ))}
                                    <td className="py-2.5 text-right">
                                        <a href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(HOME.label)}&destination=${s.lat},${s.lng}&travelmode=driving`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-primary-700 hover:underline whitespace-nowrap">길찾기 ›</a>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
            <p className="mt-3 text-[11px] text-gray-400">
                출처: 멕시코 에너지규제위원회(CRE) 공개 자료 · 주유소가 신고한 가격이라 실제와 조금 다를 수 있어요 · {timeLabel(data.updated)} 기준 (6시간마다 갱신)
            </p>
        </div>
    );
};

// ───────── 교통 정보 ─────────
const DESTS: { ko: string; q: string }[] = [
    { ko: '✈️ 몬테레이 공항', q: 'Aeropuerto Internacional de Monterrey' },
    { ko: '🏙 시내 (Macroplaza)', q: 'Macroplaza, Monterrey' },
    { ko: '🏢 산페드로 (Valle Oriente)', q: 'Valle Oriente, San Pedro Garza García' },
    { ko: '🏭 기아 공장 (Pesquería)', q: 'KIA Motors México, Pesquería' },
    { ko: '🛒 한인 마트 (Apodaca)', q: 'mercado coreano Apodaca' },
];

export const TrafficPanel: React.FC = () => {
    const [center, setCenter] = useState<'home' | 'city'>('home');
    const c = center === 'home' ? { lat: HOME.lat, lng: HOME.lng, zoom: 13 } : { lat: 25.6866, lng: -100.3161, zoom: 12 };
    const waze = `https://embed.waze.com/iframe?zoom=${c.zoom}&lat=${c.lat}&lon=${c.lng}&ct=livemap`;
    return (
        <div className="grid grid-cols-12 gap-5">
            <div className="col-span-8 rounded-2xl bg-white p-3">
                <div className="flex items-center justify-between px-1 pb-2">
                    <p className="font-black text-gray-900">🚗 실시간 교통 지도 <span className="text-xs font-bold text-gray-400">Waze · 빨간 길 = 막힘</span></p>
                    <div className="flex gap-1">
                        <button onClick={() => setCenter('home')} className={`px-3 py-1.5 rounded-full text-xs font-bold ${center === 'home' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'}`}>늘봄 주변</button>
                        <button onClick={() => setCenter('city')} className={`px-3 py-1.5 rounded-full text-xs font-bold ${center === 'city' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600'}`}>몬테레이 전체</button>
                    </div>
                </div>
                <iframe key={waze} src={waze} title="Waze 실시간 교통" className="w-full h-[480px] rounded-xl border-0 bg-gray-100" loading="lazy" allowFullScreen />
            </div>
            <div className="col-span-4 space-y-4">
                <div className="rounded-2xl bg-white p-5">
                    <p className="font-black text-gray-900">⏱ 지금 몇 분 걸릴까?</p>
                    <p className="text-xs text-gray-500 mt-0.5">누르면 늘봄에서 출발하는 구글 지도 길찾기가 열리고, 지금 교통 상황을 반영한 시간이 나와요.</p>
                    <div className="mt-3 space-y-2">
                        {DESTS.map(d => (
                            <a key={d.q} href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(HOME.label)}&destination=${encodeURIComponent(d.q)}&travelmode=driving`} target="_blank" rel="noopener noreferrer"
                                className="flex items-center justify-between rounded-xl bg-gray-50 hover:bg-primary-50 px-3 py-2.5 text-sm font-bold text-gray-800">
                                {d.ko}<span className="text-primary-700 text-xs">길찾기 ›</span>
                            </a>
                        ))}
                    </div>
                </div>
                <div className="rounded-2xl bg-white p-5">
                    <p className="font-black text-gray-900">🗺 큰 지도로 보기</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <a href={`https://www.google.com/maps/@${c.lat},${c.lng},${c.zoom}z/data=!5m1!1e1`} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-gray-900 hover:bg-black text-white text-sm font-bold text-center py-2.5">구글 교통 지도</a>
                        <a href={`https://www.waze.com/live-map/?ll=${c.lat},${c.lng}&zoom=${c.zoom}`} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-bold text-center py-2.5">Waze 열기</a>
                    </div>
                    <p className="mt-3 text-[11px] text-gray-400 leading-relaxed">몬테레이는 누구나 볼 수 있는 공개 교통 CCTV가 없어, 실시간 사용자 제보로 만드는 Waze 지도를 보여 드립니다. 출퇴근 시간(7~9시, 18~20시)에는 Av. Miguel Alemán·Carretera a Laredo가 특히 막혀요.</p>
                </div>
            </div>
        </div>
    );
};
