import React, { useEffect, useMemo, useState } from 'react';
import type { House } from '../types';
import { ArrowLeftIcon } from './icons';
import { MapImage } from './ComplexMap';
import { DEFAULT_SPOTS, isOnBakedMark, saveComplexMap, subscribeComplexMap, type MapSpot, MAP_W, MAP_H } from '../services/complexMap';
import { isHouseHidden } from '../services/streets';

const houseLabel = (h: House) => `${h.street} ${h.number}`;
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));

/** 관리자 전용: 단지 지도 사진 위 주택 위치 추가·교정 */
export const ComplexMapEditor: React.FC<{ allHouses: House[]; onClose: () => void }> = ({ allHouses, onClose }) => {
    const [draft, setDraft] = useState<MapSpot[] | null>(null);
    const [dirty, setDirty] = useState(false);
    const [activeId, setActiveId] = useState<string | null>(null); // 위치를 지정/교정 중인 주택 id
    const [placing, setPlacing] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');

    const visibleHouses = useMemo(() => allHouses.filter(h => !isHouseHidden(h)), [allHouses]);

    // 저장된 위치(없으면 기본 14채)를 한 번 불러와 주택과 연결
    useEffect(() => {
        let done = false;
        const unsub = subscribeComplexMap(list => {
            if (done) return;
            done = true;
            const byLabel = new Map(allHouses.map(h => [houseLabel(h), h]));
            setDraft(list.map(s => {
                if (s.houseId && allHouses.some(h => h.id === s.houseId)) return { ...s };
                const h = byLabel.get(s.label);
                return h ? { ...s, houseId: h.id } : { ...s };
            }));
        });
        return () => { done = true; unsub?.(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const update = (fn: (list: MapSpot[]) => MapSpot[]) => {
        setDraft(prev => (prev ? fn(prev) : prev));
        setDirty(true);
        setMessage('');
    };

    const spotIndexOf = (houseId: string) => (draft || []).findIndex(s => s.houseId === houseId);

    const rows = useMemo(() => {
        const list = visibleHouses.map(h => ({ house: h, index: draft ? draft.findIndex(s => s.houseId === h.id) : -1 }));
        // 위치 미지정(새 주택) 먼저, 나머지는 지도 번호 순
        return list.sort((a, b) => {
            if ((a.index < 0) !== (b.index < 0)) return a.index < 0 ? -1 : 1;
            return a.index - b.index;
        });
    }, [visibleHouses, draft]);

    const orphans = useMemo(
        () => (draft || []).map((s, i) => ({ s, i })).filter(({ s }) => !s.houseId || !visibleHouses.some(h => h.id === s.houseId)),
        [draft, visibleHouses],
    );
    const unplacedCount = rows.filter(r => r.index < 0).length;

    const activeHouse = activeId ? visibleHouses.find(h => h.id === activeId) || null : null;
    const activeIndex = activeId ? spotIndexOf(activeId) : -1;
    const activeSpot = activeIndex >= 0 && draft ? draft[activeIndex] : null;

    const startPlace = (h: House) => {
        setActiveId(h.id);
        setPlacing(true);
        setMessage('');
    };

    const place = (x: number, y: number) => {
        if (!placing || !activeHouse) return;
        const nx = clamp(x, MAP_W), ny = clamp(y, MAP_H);
        update(list => {
            const i = list.findIndex(s => s.houseId === activeHouse.id);
            if (i >= 0) return list.map((s, j) => (j === i ? { ...s, x: nx, y: ny, label: houseLabel(activeHouse) } : s));
            return [...list, { houseId: activeHouse.id, label: houseLabel(activeHouse), x: nx, y: ny }];
        });
        setPlacing(false);
    };

    const nudge = (dx: number, dy: number) => {
        if (activeIndex < 0) return;
        update(list => list.map((s, j) => (j === activeIndex ? { ...s, x: clamp(s.x + dx, MAP_W), y: clamp(s.y + dy, MAP_H) } : s)));
    };

    const resetBaked = () => {
        if (!activeSpot || activeSpot.bakedX === undefined) return;
        update(list => list.map((s, j) => (j === activeIndex ? { ...s, x: s.bakedX!, y: s.bakedY! } : s)));
    };

    const removeAt = (index: number) => {
        update(list => list.filter((_, j) => j !== index));
        setActiveId(null);
        setPlacing(false);
    };

    const handleSave = async () => {
        if (!draft) return;
        setSaving(true);
        setMessage('');
        try {
            // 주택 이름이 바뀌었으면 표시 이름도 최신으로
            const fresh = draft.map(s => {
                const h = s.houseId ? allHouses.find(x => x.id === s.houseId) : undefined;
                return h ? { ...s, label: houseLabel(h) } : s;
            });
            await saveComplexMap(fresh);
            setDraft(fresh);
            setDirty(false);
            setMessage('저장했습니다. 손님 화면에 바로 반영됩니다.');
        } catch (e) {
            console.error('지도 위치 저장 실패', e);
            setMessage('저장하지 못했습니다. 인터넷 연결과 관리자 로그인을 확인해 주세요.');
        } finally {
            setSaving(false);
        }
    };

    const handleClose = () => {
        if (dirty && !window.confirm('저장하지 않은 변경이 있습니다. 닫을까요?')) return;
        onClose();
    };

    const resetAll = () => {
        if (!window.confirm('사진에 인쇄된 기본 14채 위치로 되돌릴까요? (저장을 눌러야 반영됩니다)')) return;
        const byLabel = new Map(allHouses.map(h => [houseLabel(h), h]));
        update(() => DEFAULT_SPOTS.map(s => { const h = byLabel.get(s.label); return h ? { ...s, houseId: h.id } : { ...s }; }));
        setActiveId(null);
    };

    return (
        <div className="fixed inset-0 z-[80] bg-gray-50 flex flex-col">
            <header className="flex items-center justify-between gap-2 px-3 py-3 bg-white border-b shadow-sm shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <button onClick={handleClose} className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100" aria-label="뒤로">
                        <ArrowLeftIcon className="w-6 h-6" />
                    </button>
                    <div className="min-w-0">
                        <h2 className="text-lg font-bold text-gray-800 truncate">단지 지도 위치</h2>
                        <p className="text-[11px] text-gray-500 truncate">손님 화면 '게스트 하우스 위치' 사진에 표시될 주택 위치 · 관리자 전용</p>
                    </div>
                </div>
                <button
                    onClick={handleSave}
                    disabled={!dirty || saving || !draft}
                    className="shrink-0 px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-bold disabled:bg-gray-300"
                >
                    {saving ? '저장 중...' : '저장'}
                </button>
            </header>

            {message && (
                <div className={`px-4 py-2 text-sm font-bold shrink-0 ${message.startsWith('저장했습니다') ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{message}</div>
            )}

            {!draft ? (
                <div className="flex-1 flex items-center justify-center text-gray-400">불러오는 중...</div>
            ) : (
                <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                    {/* 사진 */}
                    <div className="md:flex-1 min-h-0 flex flex-col border-b md:border-b-0 md:border-r bg-black/90 h-[48vh] md:h-auto">
                        <div className="flex items-center justify-between gap-2 px-3 py-2 text-white text-xs shrink-0">
                            <span className={`font-bold ${placing ? 'text-yellow-300' : ''}`}>
                                {placing && activeHouse ? `👆 ${houseLabel(activeHouse)} 위치를 사진에서 누르세요` : activeHouse ? `${houseLabel(activeHouse)} 선택됨` : '오른쪽 목록에서 주택을 고르세요'}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                                <button className="w-8 h-8 rounded-full bg-white/20 text-lg font-bold" onClick={() => setZoom(z => Math.max(1, z - 0.5))} aria-label="축소">−</button>
                                <button className="w-8 h-8 rounded-full bg-white/20 text-lg font-bold" onClick={() => setZoom(z => Math.min(4, z + 0.5))} aria-label="확대">+</button>
                            </div>
                        </div>
                        <div className="flex-1 min-h-0 overflow-auto">
                            <div style={{ width: `${zoom * 100}%`, minWidth: '100%' }}>
                                <MapImage
                                    spots={draft}
                                    selected={activeIndex >= 0 ? activeIndex : null}
                                    placing={placing}
                                    onPlace={place}
                                    onPick={i => { const id = draft[i]?.houseId; if (id) { setActiveId(id); setPlacing(false); } }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* 목록 */}
                    <div className="md:w-[380px] min-h-0 flex-1 md:flex-none overflow-y-auto p-3 space-y-3 pb-24">
                        {activeHouse && activeSpot && !placing && (
                            <div className="rounded-xl border-2 border-yellow-400 bg-yellow-50 p-3">
                                <p className="text-sm font-bold text-gray-800 mb-2">{activeIndex + 1}번 {houseLabel(activeHouse)} · 위치 교정</p>
                                <div className="flex items-center gap-3">
                                    <div className="grid grid-cols-3 gap-1 w-28">
                                        <span />
                                        <button className="h-8 rounded bg-white border font-bold" onClick={() => nudge(0, -5)} aria-label="위로">▲</button>
                                        <span />
                                        <button className="h-8 rounded bg-white border font-bold" onClick={() => nudge(-5, 0)} aria-label="왼쪽">◀</button>
                                        <span />
                                        <button className="h-8 rounded bg-white border font-bold" onClick={() => nudge(5, 0)} aria-label="오른쪽">▶</button>
                                        <span />
                                        <button className="h-8 rounded bg-white border font-bold" onClick={() => nudge(0, 5)} aria-label="아래로">▼</button>
                                        <span />
                                    </div>
                                    <div className="flex-1 space-y-1">
                                        <button className="w-full py-1.5 rounded-lg bg-primary-600 text-white text-xs font-bold" onClick={() => setPlacing(true)}>사진에서 다시 찍기</button>
                                        {activeSpot.bakedX !== undefined && !isOnBakedMark(activeSpot) && (
                                            <button className="w-full py-1.5 rounded-lg bg-white border text-xs font-bold text-gray-700" onClick={resetBaked}>사진 원래 표시로</button>
                                        )}
                                        <button className="w-full py-1.5 rounded-lg bg-white border border-red-200 text-xs font-bold text-red-600" onClick={() => removeAt(activeIndex)}>지도에서 빼기</button>
                                    </div>
                                </div>
                                {activeSpot.bakedX !== undefined && !isOnBakedMark(activeSpot) && (
                                    <p className="text-[11px] text-gray-600 mt-2">※ 사진에 원래 인쇄된 표시는 지워지지 않고, 새 위치에 빨간 표시가 따로 그려집니다.</p>
                                )}
                            </div>
                        )}

                        {unplacedCount > 0 && (
                            <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                                새 주택 {unplacedCount}채가 아직 지도에 없습니다. '위치 지정'을 누른 뒤 사진에서 자리를 눌러 주세요.
                            </p>
                        )}

                        <div className="rounded-xl border border-gray-200 bg-white divide-y overflow-hidden">
                            {rows.map(({ house, index }) => (
                                <div key={house.id} className={`flex items-center justify-between gap-2 px-3 py-2 ${activeId === house.id ? 'bg-yellow-50' : ''}`}>
                                    <button className="min-w-0 text-left flex-1" onClick={() => { if (index >= 0) { setActiveId(house.id); setPlacing(false); } }}>
                                        <p className="text-sm font-bold text-gray-800 truncate">
                                            {index >= 0 ? <span className="text-red-600 mr-1">{index + 1}</span> : null}
                                            {houseLabel(house)}
                                        </p>
                                        <p className={`text-[11px] ${index >= 0 ? 'text-gray-500' : 'text-red-600 font-bold'}`}>
                                            {index >= 0 ? (draft[index] && isOnBakedMark(draft[index]) ? '사진 표시 위치' : '직접 지정한 위치') : '새 주택 · 위치 미지정'}
                                        </p>
                                    </button>
                                    <button
                                        onClick={() => startPlace(house)}
                                        className={`shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-bold border ${index >= 0 ? 'bg-white text-gray-700 border-gray-300' : 'bg-red-600 text-white border-red-600'}`}
                                    >
                                        {index >= 0 ? '위치 교정' : '위치 지정'}
                                    </button>
                                </div>
                            ))}
                        </div>

                        {orphans.length > 0 && (
                            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-3">
                                <p className="text-xs font-bold text-gray-600 mb-1">주택 목록에 없거나 숨긴 주택 (손님 지도에는 계속 보임)</p>
                                {orphans.map(({ s, i }) => (
                                    <div key={`${s.label}-${i}`} className="flex items-center justify-between py-1">
                                        <span className="text-sm text-gray-700">{i + 1} {s.label}</span>
                                        <button className="px-2 py-1 rounded border border-red-200 text-xs font-bold text-red-600" onClick={() => removeAt(i)}>지도에서 빼기</button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <button className="w-full py-2 text-xs text-gray-500 underline" onClick={resetAll}>사진 기본 14채로 되돌리기</button>
                    </div>
                </div>
            )}
        </div>
    );
};
