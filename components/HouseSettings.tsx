import React, { useEffect, useMemo, useState } from 'react';
import type { House, HouseType } from '../types';
import { ArrowLeftIcon, PlusIcon, PencilIcon, EyeIcon, EyeSlashIcon, HomeModernIcon } from './icons';
import { Modal } from './Modal';
import { streetLabel, getStreetList, isHouseHidden } from '../services/streets';
import { ComplexMapEditor } from './ComplexMapEditor';
import { subscribeComplexMap, type MapSpot } from '../services/complexMap';
import { showToast } from '../services/toast';

type HouseInfoInput = {
    street: string;
    streetKo?: string;
    number: string;
    rooms: number;
    capacity: number;
    houseType: HouseType;
};

interface HouseSettingsProps {
    allHouses: House[];
    addHouse: (info: HouseInfoInput) => Promise<void>;
    updateHouseInfo: (houseId: string, info: HouseInfoInput) => Promise<void>;
    setHouseHidden: (houseId: string, hidden: boolean) => Promise<void>;
    onBack: () => void;
}

const NEW_STREET = '__new__';

const guestCount = (h: House) => (h.guests || []).reduce((sum, g) => sum + (Number(g.numberOfGuests) || 1), 0);

// ---------- 추가/수정 모달 ----------
const HouseFormModal: React.FC<{
    house: House | null; // null이면 새 주택
    allHouses: House[];
    onClose: () => void;
    onSubmit: (info: HouseInfoInput) => Promise<void>;
}> = ({ house, allHouses, onClose, onSubmit }) => {
    // 거리 선택 목록: 지금 보이는 주택이 있는 거리 (+ 수정 중인 주택의 거리)
    const streets = useMemo(() => {
        const list = getStreetList(allHouses.filter(h => !isHouseHidden(h)));
        if (house && !list.includes(house.street)) list.push(house.street);
        return list;
    }, [allHouses, house]);

    const [streetChoice, setStreetChoice] = useState<string>(house?.street || streets[0] || NEW_STREET);
    const [newStreet, setNewStreet] = useState('');
    const [streetKo, setStreetKo] = useState(house ? streetLabel(house.street) : '');
    const [number, setNumber] = useState(house?.number || '');
    const [rooms, setRooms] = useState<number>(house?.rooms || 3);
    const [capacity, setCapacity] = useState<number>(house?.capacity || 5);
    const [houseType, setHouseType] = useState<HouseType>(house?.houseType || 'guesthouse');
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState('');

    const isNewStreet = streetChoice === NEW_STREET;
    const street = isNewStreet ? newStreet.trim() : streetChoice;

    const handleStreetChange = (value: string) => {
        setStreetChoice(value);
        setStreetKo(value === NEW_STREET ? '' : streetLabel(value));
    };

    const streetChanged = !!house && (house.street !== street || house.number !== number.trim());

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!street) return setError('거리 이름을 입력해 주세요.');
        if (!number.trim()) return setError('호수를 입력해 주세요.');
        if (rooms < 1 || capacity < 1) return setError('방 수와 수용 인원은 1 이상이어야 합니다.');

        // 한글 이름이 영문과 같으면 따로 저장하지 않음
        const ko = streetKo.trim();
        setIsSaving(true);
        try {
            await onSubmit({
                street,
                streetKo: ko && ko !== street ? ko : '',
                number: number.trim(),
                rooms,
                capacity,
                houseType,
            });
            onClose();
        } catch (err: any) {
            setError(err?.message || '저장 중 오류가 발생했습니다.');
        } finally {
            setIsSaving(false);
        }
    };

    const inputClass = 'mt-1 block w-full rounded-md border border-gray-300 p-2 text-sm focus:border-primary-500 focus:ring-primary-500';

    return (
        <Modal isOpen={true} onClose={() => !isSaving && onClose()} title={house ? '주택 정보 수정' : '새 주택 추가'} size="md">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700">거리 (Calle)</label>
                    <select value={streetChoice} onChange={e => handleStreetChange(e.target.value)} className={inputClass}>
                        {streets.map(s => (
                            <option key={s} value={s}>{streetLabel(s)} ({s})</option>
                        ))}
                        <option value={NEW_STREET}>+ 새 거리 직접 입력</option>
                    </select>
                </div>

                {isNewStreet && (
                    <div>
                        <label className="block text-sm font-medium text-gray-700">새 거리 이름 (영문/스페인어)</label>
                        <input value={newStreet} onChange={e => setNewStreet(e.target.value)} placeholder="예: Almeria" className={inputClass} />
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium text-gray-700">거리 한글 이름 <span className="text-gray-400 font-normal">(화면 표시용)</span></label>
                    <input value={streetKo} onChange={e => setStreetKo(e.target.value)} placeholder="예: 알메리아" className={inputClass} />
                    <p className="mt-1 text-xs text-gray-400">바꾸면 같은 거리의 모든 주택에 함께 적용됩니다.</p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">호수</label>
                        <input value={number} onChange={e => setNumber(e.target.value)} placeholder="예: 415" className={inputClass} />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">방 수</label>
                        <input type="number" min={1} value={rooms} onChange={e => setRooms(parseInt(e.target.value, 10) || 0)} className={inputClass} />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">수용 인원</label>
                        <input type="number" min={1} value={capacity} onChange={e => setCapacity(parseInt(e.target.value, 10) || 0)} className={inputClass} />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700">유형</label>
                    <div className="mt-1 flex gap-4 text-sm">
                        <label className="flex items-center gap-2">
                            <input type="radio" checked={houseType === 'guesthouse'} onChange={() => setHouseType('guesthouse')} /> 게스트하우스
                        </label>
                        <label className="flex items-center gap-2">
                            <input type="radio" checked={houseType === 'airbnb'} onChange={() => setHouseType('airbnb')} /> 에어비앤비
                        </label>
                    </div>
                </div>

                {streetChanged && (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                        거리·호수를 바꾸면 이 주택에 배정된 예약의 표시 정보도 함께 바뀝니다. 지난 숙박 이력과 이미 발행한 인보이스는 예전 이름 그대로 남습니다.
                    </p>
                )}

                {error && <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>}

                <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={onClose} disabled={isSaving} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                        취소
                    </button>
                    <button type="submit" disabled={isSaving} className="px-4 py-2 rounded-lg bg-primary-600 text-white font-bold hover:bg-primary-700 disabled:bg-gray-400">
                        {isSaving ? '저장 중...' : '저장'}
                    </button>
                </div>
            </form>
        </Modal>
    );
};

// ---------- 숨김/복원 확인 모달 ----------
const HideConfirmModal: React.FC<{
    house: House;
    hide: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void>;
}> = ({ house, hide, onClose, onConfirm }) => {
    const [isSaving, setIsSaving] = useState(false);
    const people = guestCount(house);
    const name = `${streetLabel(house.street)} ${house.number}호`;

    const handleConfirm = async () => {
        setIsSaving(true);
        try {
            await onConfirm();
            onClose();
        } catch (err: any) {
            showToast(err?.message || '저장 중 오류가 발생했습니다.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Modal isOpen={true} onClose={() => !isSaving && onClose()} title={hide ? '주택 삭제 (숨김)' : '주택 복원'} size="sm">
            <div className="space-y-4">
                {hide ? (
                    <>
                        <p className="text-gray-700"><span className="font-bold">{name}</span>을(를) 모든 화면에서 삭제(숨김)하시겠습니까?</p>
                        <p className="text-sm text-gray-500">주택 정보는 지워지지 않으며, 이 화면에서 언제든 다시 복원할 수 있습니다.</p>
                        {people > 0 && (
                            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-2">
                                ⚠️ 현재 이 주택에 게스트 {house.guests.length}건({people}명)이 배정되어 있습니다. 숨기면 객실 현황·대시보드 등에서 보이지 않습니다. 먼저 다른 주택으로 이동하거나 퇴실 처리하는 것을 권장합니다.
                            </p>
                        )}
                    </>
                ) : (
                    <p className="text-gray-700"><span className="font-bold">{name}</span>을(를) 다시 모든 화면에 표시하시겠습니까?</p>
                )}
                <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={onClose} disabled={isSaving} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50">취소</button>
                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={isSaving}
                        className={`px-4 py-2 rounded-lg text-white font-bold disabled:bg-gray-400 ${hide ? 'bg-red-600 hover:bg-red-700' : 'bg-primary-600 hover:bg-primary-700'}`}
                    >
                        {isSaving ? '저장 중...' : hide ? '삭제 (숨김)' : '복원'}
                    </button>
                </div>
            </div>
        </Modal>
    );
};

// ---------- 메인 화면 ----------
export const HouseSettings: React.FC<HouseSettingsProps> = ({ allHouses, addHouse, updateHouseInfo, setHouseHidden, onBack }) => {
    const [editing, setEditing] = useState<House | 'new' | null>(null);
    const [hideTarget, setHideTarget] = useState<{ house: House; hide: boolean } | null>(null);
    const [mapOpen, setMapOpen] = useState(false);
    const [mapSpots, setMapSpots] = useState<MapSpot[] | null>(null);
    useEffect(() => subscribeComplexMap(list => setMapSpots(list)), []);

    const visible = allHouses.filter(h => !isHouseHidden(h));
    const hidden = allHouses.filter(h => isHouseHidden(h));

    // 단지 지도에 아직 위치가 없는 주택 수 (새로 추가한 주택)
    const unplacedOnMap = mapSpots
        ? visible.filter(h => !mapSpots.some(s => s.houseId === h.id || (!s.houseId && s.label === `${h.street} ${h.number}`))).length
        : 0;

    const grouped = useMemo(() => {
        return getStreetList(visible).map(street => ({
            street,
            houses: visible.filter(h => h.street === street),
        }));
    }, [visible]);

    const HouseRow: React.FC<{ house: House; isHidden: boolean }> = ({ house, isHidden }) => {
        const people = guestCount(house);
        return (
            <div className={`flex items-center justify-between gap-3 px-4 py-3 ${isHidden ? 'bg-gray-50' : 'bg-white'}`}>
                <div className="min-w-0">
                    <p className={`font-bold ${isHidden ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                        {streetLabel(house.street)} {house.number}호
                        {house.houseType === 'airbnb' && <span className="ml-2 text-[10px] font-bold text-white bg-purple-600 border border-purple-600 rounded px-1.5 py-0.5 align-middle">Airbnb</span>}
                    </p>
                    <p className="text-xs text-gray-500">
                        {house.street} · 방 {house.rooms}개 · 수용 {house.capacity}명
                        {people > 0 && <span className="ml-1 text-blue-600 font-semibold">· 현재 {people}명 배정</span>}
                    </p>
                </div>
                <div className="flex shrink-0 gap-1">
                    {!isHidden && (
                        <button onClick={() => setEditing(house)} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-100" title="수정">
                            <PencilIcon className="w-4 h-4" /> 수정
                        </button>
                    )}
                    {isHidden ? (
                        <button onClick={() => setHideTarget({ house, hide: false })} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-primary-700 border border-primary-300 rounded-lg hover:bg-primary-50" title="복원">
                            <EyeIcon className="w-4 h-4" /> 복원
                        </button>
                    ) : (
                        <button onClick={() => setHideTarget({ house, hide: true })} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 border border-red-200 rounded-lg hover:bg-red-50" title="삭제(숨김)">
                            <EyeSlashIcon className="w-4 h-4" /> 삭제
                        </button>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="h-full flex flex-col bg-gray-50">
            <header className="flex items-center justify-between gap-4 px-4 py-4 bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm shrink-0">
                <div className="flex items-center gap-3">
                    <button onClick={onBack} className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100" aria-label="뒤로가기">
                        <ArrowLeftIcon className="w-6 h-6" />
                    </button>
                    <div>
                        <h2 className="text-xl font-bold text-gray-800">주택 관리 (Casas)</h2>
                        <p className="text-xs text-gray-500">거리·호수 추가, 수정, 삭제(숨김) · 사용 중 {visible.length}채 / 숨김 {hidden.length}채</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => setMapOpen(true)} className="relative flex items-center gap-1 px-3 py-2 bg-white text-gray-700 text-sm font-bold rounded-lg border border-gray-300 hover:bg-gray-50 shadow-sm">
                        지도 위치
                        {unplacedOnMap > 0 && <span className="absolute -top-2 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center" title="지도에 위치가 없는 주택">{unplacedOnMap}</span>}
                    </button>
                    <button onClick={() => setEditing('new')} className="flex items-center gap-1 px-3 py-2 bg-primary-600 text-white text-sm font-bold rounded-lg hover:bg-primary-700 shadow-sm">
                        <PlusIcon className="w-4 h-4" /> 주택 추가
                    </button>
                </div>
            </header>

            <div className="flex-1 overflow-y-auto p-4 pb-32 space-y-6">
                {grouped.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-48 text-gray-400">
                        <HomeModernIcon className="w-12 h-12 mb-2 opacity-20" />
                        <p>등록된 주택이 없습니다.</p>
                    </div>
                )}

                {grouped.map(group => (
                    <section key={group.street}>
                        <h3 className="text-sm font-bold text-gray-600 mb-2">{streetLabel(group.street)} <span className="font-normal text-gray-400">({group.street}) · {group.houses.length}채</span></h3>
                        <div className="rounded-xl border border-gray-200 overflow-hidden divide-y divide-gray-100 shadow-sm">
                            {group.houses.map(h => <HouseRow key={h.id} house={h} isHidden={false} />)}
                        </div>
                    </section>
                ))}

                {hidden.length > 0 && (
                    <section>
                        <h3 className="text-sm font-bold text-gray-500 mb-2">삭제(숨김)된 주택 <span className="font-normal text-gray-400">· 모든 화면에서 보이지 않음</span></h3>
                        <div className="rounded-xl border border-dashed border-gray-300 overflow-hidden divide-y divide-gray-100">
                            {hidden.map(h => <HouseRow key={h.id} house={h} isHidden={true} />)}
                        </div>
                    </section>
                )}
            </div>

            {editing && (
                <HouseFormModal
                    house={editing === 'new' ? null : editing}
                    allHouses={allHouses}
                    onClose={() => setEditing(null)}
                    onSubmit={info => editing === 'new' ? addHouse(info) : updateHouseInfo(editing.id, info)}
                />
            )}

            {mapOpen && <ComplexMapEditor allHouses={allHouses} onClose={() => setMapOpen(false)} />}

            {hideTarget && (
                <HideConfirmModal
                    house={hideTarget.house}
                    hide={hideTarget.hide}
                    onClose={() => setHideTarget(null)}
                    onConfirm={() => setHouseHidden(hideTarget.house.id, hideTarget.hide)}
                />
            )}
        </div>
    );
};
