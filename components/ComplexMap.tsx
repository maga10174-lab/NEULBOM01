import React, { useEffect, useState } from 'react';
import { MAP_W, MAP_H, DEFAULT_SPOTS, isOnBakedMark, subscribeComplexMap, type MapSpot } from '../services/complexMap';

// 단지 사진 + 주택 표시. 사진에 인쇄된 14채는 그 표시를 그대로 쓰고,
// 새로 추가했거나 위치를 옮긴 주택은 앱이 빨간 표시와 이름표를 직접 그림.
export const MapImage: React.FC<{
    spots: MapSpot[];
    selected: number | null;            // spots 배열 index
    onPick?: (index: number) => void;
    onPlace?: (x: number, y: number) => void; // 관리자: 사진을 누른 자리(사진 픽셀 좌표)
    placing?: boolean;
}> = ({ spots, selected, onPick, onPlace, placing }) => (
    <div
        className={`relative w-full ${placing ? 'cursor-crosshair' : ''}`}
        style={{ aspectRatio: `${MAP_W} / ${MAP_H}`, containerType: 'inline-size' } as React.CSSProperties}
        onClick={e => {
            if (!onPlace) return;
            const r = e.currentTarget.getBoundingClientRect();
            onPlace(((e.clientX - r.left) / r.width) * MAP_W, ((e.clientY - r.top) / r.height) * MAP_H);
        }}
    >
        <img src="/complex-map.jpg" alt="늘봄 숙소 단지 지도" className="absolute inset-0 w-full h-full select-none" draggable={false} />
        {spots.map((s, i) => {
            const on = selected === i;
            const own = !isOnBakedMark(s);
            const left = `${(s.x / MAP_W) * 100}%`;
            const top = `${(s.y / MAP_H) * 100}%`;
            return (
                <React.Fragment key={`${s.houseId || s.label}-${i}`}>
                    {own && (
                        <div className="absolute pointer-events-none" style={{ left, top }}>
                            <span className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-red-600 bg-white/30 flex items-center justify-center" style={{ width: '2.8cqw', height: '2.8cqw', minWidth: 12, minHeight: 12, borderWidth: 'max(2px, 0.3cqw)' }}>
                                <span className="rounded-full bg-red-600" style={{ width: '0.8cqw', height: '0.8cqw', minWidth: 4, minHeight: 4 }} />
                            </span>
                            <span className="absolute -translate-y-1/2 whitespace-nowrap bg-white border-red-600 text-red-700 font-extrabold leading-tight" style={{ left: '2cqw', fontSize: 'max(8px, 1.45cqw)', padding: '0 0.4cqw', borderWidth: 'max(1.5px, 0.2cqw)' }}>
                                {i + 1} {s.label}
                            </span>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={e => { if (placing) return; e.stopPropagation(); onPick?.(i); }}
                        aria-label={`${i + 1}번 ${s.label}`}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${placing ? 'pointer-events-none' : ''}`}
                        style={{ left, top, width: '7%', aspectRatio: '1' }}
                    >
                        {on && (
                            <>
                                <span className="absolute inset-0 rounded-full bg-yellow-300/60 animate-ping" />
                                <span className="absolute inset-0 rounded-full border-4 border-yellow-300 shadow-[0_0_0_3px_rgba(0,0,0,0.5)]" />
                            </>
                        )}
                    </button>
                </React.Fragment>
            );
        })}
    </div>
);

export const ComplexMap: React.FC<{ className?: string }> = ({ className = 'mb-6' }) => {
    const [spots, setSpots] = useState<MapSpot[]>(DEFAULT_SPOTS);
    const [selected, setSelected] = useState<number | null>(null);
    const [full, setFull] = useState(false);
    const [zoom, setZoom] = useState(1);

    useEffect(() => subscribeComplexMap(list => setSpots(list)), []);

    const spot = selected !== null ? spots[selected] : null;
    const pick = (i: number) => setSelected(prev => (prev === i ? null : i));

    return (
        <div className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden ${className}`}>
            <div className="px-4 pt-4 pb-2">
                <h3 className="text-lg font-bold text-gray-800">숙소 단지 지도 (Mapa de Casas)</h3>
                <p className="text-gray-500 text-xs mt-0.5">내 숙소 번호를 누르면 지도에 노란 원으로 표시됩니다. 지도를 누르면 크게 볼 수 있어요.</p>
            </div>

            <div className="px-3 pb-2 flex flex-wrap gap-1.5">
                {spots.map((s, i) => (
                    <button
                        key={`${s.houseId || s.label}-${i}`}
                        type="button"
                        onClick={() => pick(i)}
                        className={`px-2 py-1 rounded-full text-[11px] sm:text-xs font-bold border whitespace-nowrap ${selected === i ? 'bg-red-600 text-white border-red-600' : 'bg-white text-gray-700 border-gray-300'}`}
                    >
                        {i + 1} {s.label}
                    </button>
                ))}
            </div>

            <div className="cursor-zoom-in" onClick={() => { setZoom(1); setFull(true); }}>
                <MapImage spots={spots} selected={selected} onPick={pick} />
            </div>

            {spot && (
                <div className="p-3 bg-red-50 border-t border-red-100 text-sm text-red-900">
                    <b>{(selected ?? 0) + 1}번 · {spot.label}</b> 이 선택되었습니다.
                </div>
            )}

            {full && (
                <div className="fixed inset-0 z-[100] bg-black flex flex-col">
                    <div className="flex items-center justify-between px-3 py-2 text-white shrink-0">
                        <span className="text-sm font-bold">{spot ? `${(selected ?? 0) + 1}번 ${spot.label}` : '숙소 단지 지도'}</span>
                        <div className="flex items-center gap-2">
                            <button className="w-9 h-9 rounded-full bg-white/20 text-xl font-bold" onClick={() => setZoom(z => Math.max(1, z - 0.5))} aria-label="축소">−</button>
                            <button className="w-9 h-9 rounded-full bg-white/20 text-xl font-bold" onClick={() => setZoom(z => Math.min(3, z + 0.5))} aria-label="확대">+</button>
                            <button className="px-3 h-9 rounded-full bg-white text-black text-sm font-bold" onClick={() => setFull(false)}>닫기</button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-auto" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
                        <div style={{ width: `${zoom * 100}%`, minWidth: '100%' }}>
                            <MapImage spots={spots} selected={selected} onPick={pick} />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
