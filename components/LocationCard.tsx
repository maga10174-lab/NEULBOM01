import React from 'react';
import { useLang } from '../services/lang';

// 메인화면 "게스트하우스 위치" 카드: 위성 지도 + 주요 목적지까지 시간 + 길찾기/단지 안내도
// - 지도는 미리보기라 손으로 움직이지 않게 막고, 누르면 위치 화면(위성 지도 + 단지 안내도)이 열림

const MAP_EMBED = 'https://maps.google.com/maps?q=Retamar+420,+Almer%C3%ADa,+66626+Apodaca,+N.L.&z=15&t=k&output=embed';
const DIRECTIONS_URL = 'https://www.google.com/maps/dir/?api=1&destination=Retamar%20420%2C%20Almer%C3%ADa%2C%2066626%20Apodaca%2C%20N.L.';

const DEST: { icon: string; ko: string; es: string; time: string }[] = [
    { icon: '✈️', ko: '공항', es: 'Aeropuerto', time: '15~20분' },
    { icon: '🏭', ko: 'KIA', es: 'KIA', time: '25~35분' },
    { icon: '🏙', ko: '센트로', es: 'Centro', time: '30~40분' },
];

export const LocationCard: React.FC<{
    onOpenMap: () => void;      // 단지 안내도 · 위성 지도 크게
    onOpenRoutes: () => void;   // 목적지별 실시간 길찾기 화면
    pc?: boolean;
}> = ({ onOpenMap, onOpenRoutes, pc }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const min = (s: string) => (lang === 'es' ? s.replace('분', ' min') : s);

    const mapBtn = (cls: string) => (
        <button onClick={onOpenMap} className={`relative block bg-gray-200 ${cls}`} aria-label={t('게스트하우스 위치 크게 보기', 'Ver ubicación')}>
            <iframe src={MAP_EMBED} title={t('늘봄 게스트하우스 위치', 'Ubicación de Neulbom')} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                className="absolute inset-0 w-full h-full pointer-events-none" style={{ border: 0 }} tabIndex={-1} />
            <span className="absolute left-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-gray-800 shadow">
                📍 {t('게스트하우스 위치', 'Ubicación')}
            </span>
            <span className="absolute right-2.5 bottom-2.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                {t('크게 보기 ›', 'Ampliar ›')}
            </span>
        </button>
    );
    const buttons = (
        <div className="grid grid-cols-2 gap-2">
            <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer"
                className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-center py-2 text-sm font-bold whitespace-nowrap">🧭 {t('길찾기', 'Ir')}</a>
            <button onClick={onOpenMap} className="rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 text-sm font-bold whitespace-nowrap">🗺 {t('안내도', 'Mapa')}</button>
        </div>
    );

    // PC: 지도 왼쪽 + 정보 오른쪽 (메인 첫 화면 아래 줄)
    if (pc) return (
        <div className="h-full min-h-0 rounded-3xl bg-white ring-1 ring-black/5 shadow-sm overflow-hidden flex">
            {mapBtn('w-1/2 h-full shrink-0')}
            <div className="flex-1 min-w-0 p-3 xl:p-4 flex flex-col">
                <p className="text-[11px] font-black tracking-wider text-rose-500">LOCATION</p>
                <p className="text-sm font-bold text-gray-900 leading-tight">Almería · Apodaca, N.L.</p>
                <button onClick={onOpenRoutes} className="mt-2 w-full space-y-1 text-left min-h-0 overflow-hidden">
                    {DEST.map(d => (
                        <span key={d.ko} className="flex items-center justify-between rounded-lg bg-slate-50 hover:bg-slate-100 px-2 py-1 text-[13px]">
                            <span className="text-gray-600 whitespace-nowrap">{d.icon} {t(d.ko, d.es)}</span>
                            <b className="text-gray-900 whitespace-nowrap">{min(d.time)}</b>
                        </span>
                    ))}
                </button>
                <div className="mt-auto pt-2">{buttons}</div>
            </div>
        </div>
    );

    // 휴대폰: 지도 위 + 정보 아래
    return (
        <div className="rounded-3xl bg-white ring-1 ring-black/5 shadow-sm overflow-hidden">
            {mapBtn('w-full h-40')}
            <div className="p-3">
                <p className="text-sm font-bold text-gray-900 truncate">Almería 5{t('단지', '')} · Apodaca, N.L.</p>
                <button onClick={onOpenRoutes} className="mt-2 w-full flex gap-1.5 text-center">
                    {DEST.map(d => (
                        <span key={d.ko} className="flex-1 rounded-lg bg-slate-50 hover:bg-slate-100 px-1 py-1.5">
                            <span className="block text-[11px] text-gray-500 whitespace-nowrap">{d.icon} {t(d.ko, d.es)}</span>
                            <b className="text-[13px] text-gray-900 whitespace-nowrap">{min(d.time)}</b>
                        </span>
                    ))}
                </button>
                <div className="mt-2">{buttons}</div>
            </div>
        </div>
    );
};

export default LocationCard;
