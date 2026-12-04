
import React, { useState, useMemo, useEffect } from 'react';
import type { House, HouseUtilities, StreetName } from '../types';
import { ArrowLeftIcon, PrinterIcon, AdjustmentsHorizontalIcon, FireIcon, DropIcon, BoltIcon, WifiIcon, PencilIcon, CloseIcon } from './icons';
import { streetLabel, compareHouses, getStreetList } from '../services/streets';

interface UtilityListProps {
    houses: House[];
    onBack: () => void;
    updateHouse?: (houseId: string, data: Partial<Omit<House, 'id'>>) => Promise<void>;
}

type UtilKey = 'gas' | 'water' | 'electricity' | 'internet';

const UTIL_ITEMS: {
    key: UtilKey;
    dateKey: keyof HouseUtilities;
    label: string;
    tableLabel: string;
    Icon: React.FC<{ className?: string }>;
    tint: string;   // 아이콘 배경/글자
    soft: string;   // 타일 배경
}[] = [
    { key: 'gas', dateKey: 'gasPaymentDate', label: 'GAS', tableLabel: 'GAS', Icon: FireIcon, tint: 'bg-orange-100 text-orange-600', soft: 'bg-orange-50/60' },
    { key: 'water', dateKey: 'waterPaymentDate', label: '수도', tableLabel: '수도 (Agua)', Icon: DropIcon, tint: 'bg-sky-100 text-sky-600', soft: 'bg-sky-50/60' },
    { key: 'electricity', dateKey: 'electricityPaymentDate', label: '전기', tableLabel: '전기 (CFE)', Icon: BoltIcon, tint: 'bg-amber-100 text-amber-600', soft: 'bg-amber-50/60' },
    { key: 'internet', dateKey: 'internetPaymentDate', label: '인터넷', tableLabel: '인터넷 (Internet)', Icon: WifiIcon, tint: 'bg-violet-100 text-violet-600', soft: 'bg-violet-50/60' },
];

const initialState: Record<UtilKey, boolean> = { gas: true, water: true, electricity: true, internet: true };

const houseName = (h: House) => `${streetLabel(h.street)} ${h.number}`;

// ───────────────────────── 주택별 수정 창 ─────────────────────────
const UtilityEditSheet: React.FC<{
    house: House;
    onClose: () => void;
    onSave: (u: HouseUtilities) => Promise<void>;
}> = ({ house, onClose, onSave }) => {
    const [form, setForm] = useState<HouseUtilities>({ ...(house.utilities || {}) });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, []);

    const set = (k: keyof HouseUtilities, v: string) => setForm(f => ({ ...f, [k]: v }));

    const dirty = UTIL_ITEMS.some(it =>
        (form[it.key] || '') !== (house.utilities?.[it.key] || '') ||
        (form[it.dateKey] || '') !== (house.utilities?.[it.dateKey] || '')
    );

    const handleSave = async () => {
        // 납부일은 1~31 숫자만 허용
        for (const it of UTIL_ITEMS) {
            const d = (form[it.dateKey] || '').trim();
            if (d && (!/^\d{1,2}$/.test(d) || Number(d) < 1 || Number(d) > 31)) {
                setError(`${it.label} 납부일은 1~31 사이 숫자로 입력해 주세요.`);
                return;
            }
        }
        const cleaned: HouseUtilities = { ...(house.utilities || {}) };
        UTIL_ITEMS.forEach(it => {
            cleaned[it.key] = (form[it.key] || '').trim();
            cleaned[it.dateKey] = (form[it.dateKey] || '').trim();
        });
        setSaving(true);
        setError('');
        try {
            await onSave(cleaned);
            onClose();
        } catch (e) {
            console.error(e);
            setError('저장하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.');
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center print:hidden" style={{ margin: 0 }}>
            <div className="absolute inset-0 bg-black/40" onClick={() => !saving && onClose()} />
            <div className="relative w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col max-h-[92vh]">
                <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-gray-100">
                    <div>
                        <div className="text-xs font-semibold text-gray-400">공과금 수정</div>
                        <div className="text-lg font-extrabold text-gray-900 flex items-center gap-2">
                            {houseName(house)}
                            {house.houseType === 'airbnb' && <span className="text-[10px] bg-[#EADFF8] text-[#5E4A84] px-2 py-0.5 rounded-full font-bold">Airbnb</span>}
                        </div>
                    </div>
                    <button onClick={onClose} disabled={saving} className="p-2 -mr-2 rounded-full hover:bg-gray-100 text-gray-500" aria-label="닫기">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                    {UTIL_ITEMS.map(it => (
                        <div key={it.key} className={`rounded-xl p-3 ${it.soft} border border-gray-100`}>
                            <div className="flex items-center gap-2 mb-2">
                                <span className={`p-1.5 rounded-full ${it.tint}`}><it.Icon className="w-4 h-4" /></span>
                                <span className="font-bold text-gray-800">{it.label}</span>
                            </div>
                            <div className="flex gap-2">
                                <label className="flex-1 min-w-0">
                                    <span className="block text-[11px] font-semibold text-gray-500 mb-1">고객번호 / 계약번호</span>
                                    <input
                                        type="text"
                                        value={form[it.key] || ''}
                                        onChange={e => set(it.key, e.target.value)}
                                        placeholder="번호 입력"
                                        className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white font-mono text-base focus:outline-none focus:ring-2 focus:ring-primary-400"
                                    />
                                </label>
                                <label className="w-24 flex-shrink-0">
                                    <span className="block text-[11px] font-semibold text-gray-500 mb-1">납부일 (매월)</span>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            value={form[it.dateKey] || ''}
                                            onChange={e => set(it.dateKey, e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
                                            placeholder="-"
                                            className="w-full h-11 pl-3 pr-7 rounded-lg border border-gray-300 bg-white text-base text-center focus:outline-none focus:ring-2 focus:ring-primary-400"
                                        />
                                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-gray-400">일</span>
                                    </div>
                                </label>
                            </div>
                        </div>
                    ))}
                    {error && <div className="text-sm text-red-600 font-semibold">{error}</div>}
                </div>

                <div className="flex gap-2 px-5 pt-3 pb-5 border-t border-gray-100" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
                    <button onClick={onClose} disabled={saving} className="flex-1 h-12 rounded-xl bg-gray-100 text-gray-700 font-bold">취소</button>
                    <button
                        onClick={handleSave}
                        disabled={saving || !dirty}
                        className="flex-[2] h-12 rounded-xl bg-primary-600 text-white font-bold disabled:opacity-40"
                    >
                        {saving ? '저장 중…' : '저장'}
                    </button>
                </div>
            </div>
        </div>
    );
};

// ───────────────────────── 메인 화면 ─────────────────────────
export const UtilityList: React.FC<UtilityListProps> = ({ houses, onBack, updateHouse }) => {
    const [filters, setFilters] = useState(initialState);
    const [showFilters, setShowFilters] = useState(false);
    const [search, setSearch] = useState('');

    const [selectedStreet, setSelectedStreet] = useState<StreetName | 'All'>('All');
    const [selectedHouseIds, setSelectedHouseIds] = useState<Set<string>>(new Set());
    const [viewSelectedOnly, setViewSelectedOnly] = useState(false);
    const [printOrientation, setPrintOrientation] = useState<'landscape' | 'portrait'>('landscape');

    const [editingHouseId, setEditingHouseId] = useState<string | null>(null);
    const [toast, setToast] = useState('');

    const editingHouse = editingHouseId ? houses.find(h => h.id === editingHouseId) || null : null;

    const streetList: StreetName[] = useMemo(() => getStreetList(houses), [houses]);

    const filteredHouses = useMemo(() => {
        let result = houses.filter(h => !h.isHidden);
        if (selectedStreet !== 'All') result = result.filter(h => h.street === selectedStreet);
        if (viewSelectedOnly) result = result.filter(h => selectedHouseIds.has(h.id));
        const q = search.trim().toLowerCase();
        if (q) result = result.filter(h => `${houseName(h)} ${h.number}`.toLowerCase().includes(q));
        return result.sort(compareHouses);
    }, [houses, selectedStreet, viewSelectedOnly, selectedHouseIds, search]);

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(''), 1600);
        return () => clearTimeout(t);
    }, [toast]);

    const toggleFilter = (key: UtilKey) => setFilters(prev => ({ ...prev, [key]: !prev[key] }));

    const toggleSelection = (id: string) => {
        setSelectedHouseIds(prev => {
            const s = new Set(prev);
            if (s.has(id)) s.delete(id); else s.add(id);
            return s;
        });
    };

    const toggleSelectAll = () => {
        const ids = filteredHouses.map(h => h.id);
        const all = ids.every(id => selectedHouseIds.has(id));
        setSelectedHouseIds(prev => {
            const s = new Set(prev);
            ids.forEach(id => (all ? s.delete(id) : s.add(id)));
            return s;
        });
    };

    const isAllSelected = filteredHouses.length > 0 && filteredHouses.every(h => selectedHouseIds.has(h.id));

    const copyNumber = async (label: string, value?: string) => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setToast(`${label} 번호를 복사했습니다`);
        } catch {
            setToast('복사하지 못했습니다');
        }
    };

    const saveUtilities = async (house: House, u: HouseUtilities) => {
        if (!updateHouse) throw new Error('updateHouse not provided');
        await updateHouse(house.id, { utilities: u });
        setToast(`${houseName(house)} 저장 완료`);
    };

    const shownItems = UTIL_ITEMS.filter(it => filters[it.key]);
    const canEdit = !!updateHouse;

    return (
        <div className="h-full flex flex-col bg-[#F6F7F5]">
            {/* 상단 바 */}
            <header className="flex items-center justify-between px-2 sm:px-4 py-2.5 bg-white border-b print:hidden flex-shrink-0">
                <div className="flex items-center gap-1">
                    <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full" aria-label="뒤로">
                        <ArrowLeftIcon className="w-6 h-6 text-gray-600" />
                    </button>
                    <h2 className="text-lg sm:text-2xl font-extrabold text-gray-800">공과금 관리</h2>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="hidden sm:flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                        {(['landscape', 'portrait'] as const).map(o => (
                            <button
                                key={o}
                                onClick={() => setPrintOrientation(o)}
                                className={`px-2 py-1 text-xs font-bold rounded transition-colors ${printOrientation === o ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-900'}`}
                            >
                                {o === 'landscape' ? '가로' : '세로'}
                            </button>
                        ))}
                    </div>
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`p-2 rounded-full transition-colors ${showFilters ? 'bg-primary-100 text-primary-600' : 'hover:bg-gray-100 text-gray-600'}`}
                        title="표시 항목 / 선택"
                        aria-label="표시 항목 설정"
                    >
                        <AdjustmentsHorizontalIcon className="w-6 h-6" />
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="hidden sm:flex items-center gap-2 px-3 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 text-sm"
                    >
                        <PrinterIcon className="w-5 h-5" />
                        <span>인쇄</span>
                    </button>
                </div>
            </header>

            {/* 검색 · 거리 · 설정 */}
            <div className="bg-white border-b print:hidden flex-shrink-0 px-3 sm:px-4 pt-2.5 pb-2 space-y-2">
                <input
                    type="search"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="호수로 찾기 (예: 415)"
                    className="w-full h-10 px-3 rounded-lg bg-gray-100 border border-transparent text-base focus:outline-none focus:bg-white focus:border-primary-300"
                />
                <div className="flex gap-1.5 overflow-x-auto -mx-3 px-3 pb-0.5" style={{ scrollbarWidth: 'none' }}>
                    <button
                        onClick={() => setSelectedStreet('All')}
                        className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-bold border ${selectedStreet === 'All' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-300'}`}
                    >
                        전체
                    </button>
                    {streetList.map(street => (
                        <button
                            key={street}
                            onClick={() => setSelectedStreet(street)}
                            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-bold border whitespace-nowrap ${selectedStreet === street ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-600 border-gray-300'}`}
                        >
                            {streetLabel(street)}
                        </button>
                    ))}
                </div>

                {showFilters && (
                    <div className="space-y-2 pt-1 animate-fade-in-down">
                        <div className="flex flex-wrap gap-1.5">
                            {UTIL_ITEMS.map(it => (
                                <button
                                    key={it.key}
                                    onClick={() => toggleFilter(it.key)}
                                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold border ${filters[it.key] ? 'bg-white border-gray-400 text-gray-800' : 'bg-gray-100 border-gray-200 text-gray-400 line-through'}`}
                                >
                                    <it.Icon className="w-3.5 h-3.5" /> {it.label}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-sm">
                            <label className="flex items-center gap-2 select-none">
                                <input
                                    type="checkbox"
                                    checked={viewSelectedOnly}
                                    onChange={e => setViewSelectedOnly(e.target.checked)}
                                    disabled={selectedHouseIds.size === 0}
                                    className="rounded text-primary-600 w-5 h-5"
                                />
                                <span className={`font-bold ${selectedHouseIds.size === 0 ? 'text-gray-400' : 'text-primary-700'}`}>
                                    선택한 주택만 ({selectedHouseIds.size})
                                </span>
                            </label>
                            <div className="flex items-center gap-3">
                                <button onClick={toggleSelectAll} className="text-xs font-bold text-gray-600 underline">
                                    {isAllSelected ? '전체 해제' : '전체 선택'}
                                </button>
                                {selectedHouseIds.size > 0 && (
                                    <button onClick={() => setSelectedHouseIds(new Set())} className="text-xs font-bold text-red-500 underline">초기화</button>
                                )}
                            </div>
                        </div>
                        <p className="text-[11px] text-gray-400">선택은 인쇄할 주택을 고를 때 씁니다. 카드 왼쪽 동그라미를 누르면 선택돼요.</p>
                    </div>
                )}
            </div>

            <div className="flex-1 overflow-auto px-3 py-3 sm:p-6 print:p-0 print:overflow-visible">
                <div className="hidden print:block text-center border-b pb-4 mb-4">
                    <h1 className="text-3xl font-extrabold text-gray-900 mb-1">늘봄 공과금 납부 현황</h1>
                    <div className="flex justify-between items-end mt-2">
                        <p className="text-sm text-gray-600">출력일: {new Date().toLocaleDateString()}</p>
                        <p className="text-sm font-bold text-gray-800">대상: {selectedStreet === 'All' ? '전체 주택' : streetLabel(selectedStreet)} {viewSelectedOnly ? `(선택 ${filteredHouses.length}건)` : ''}</p>
                    </div>
                </div>

                {/* 데스크톱 · 인쇄용 표 */}
                <div className="hidden md:block print:block overflow-hidden bg-white shadow ring-1 ring-black/5 rounded-lg print:shadow-none print:ring-0 print:rounded-none">
                    <table className="min-w-full divide-y divide-gray-300 print:border-collapse print:border print:border-gray-400">
                        <thead className="bg-gray-50 print:bg-gray-200">
                            <tr>
                                <th scope="col" className="py-3 pl-4 pr-2 w-10 print:hidden">
                                    <input type="checkbox" checked={isAllSelected} onChange={toggleSelectAll} className="rounded text-primary-600 w-4 h-4" />
                                </th>
                                <th scope="col" className="py-3 pl-2 pr-3 text-left text-sm font-bold text-gray-900 print:border print:border-gray-400">주소 (Dirección)</th>
                                {shownItems.map(it => (
                                    <th key={it.key} scope="col" className="px-3 py-3 text-left text-sm font-bold text-gray-900 print:border print:border-gray-400">{it.tableLabel}</th>
                                ))}
                                <th scope="col" className="hidden print:table-cell px-2 py-3 text-center text-sm font-bold w-24 print:border print:border-gray-400">납부 확인</th>
                                {canEdit && <th scope="col" className="w-16 print:hidden" />}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 bg-white print:divide-gray-400">
                            {filteredHouses.map(house => (
                                <tr key={house.id} className={`break-inside-avoid ${selectedHouseIds.has(house.id) ? 'bg-blue-50/40 print:bg-transparent' : ''}`}>
                                    <td className="py-2 pl-4 pr-2 print:hidden">
                                        <input type="checkbox" checked={selectedHouseIds.has(house.id)} onChange={() => toggleSelection(house.id)} className="rounded text-primary-600 w-4 h-4" />
                                    </td>
                                    <td className="whitespace-nowrap py-2 pl-2 pr-3 text-sm font-bold text-gray-900 print:border print:border-gray-400 bg-gray-50/50 print:bg-transparent">
                                        <div className="flex items-center gap-1">
                                            {houseName(house)}
                                            {house.houseType === 'airbnb' && <span className="text-[9px] bg-[#EADFF8] text-[#5E4A84] px-1.5 py-0.5 rounded-full print:border print:border-gray-600 print:bg-transparent">ABNB</span>}
                                        </div>
                                    </td>
                                    {shownItems.map(it => (
                                        <td key={it.key} className="whitespace-nowrap px-3 py-2 text-sm text-gray-700 print:border print:border-gray-400">
                                            <div className="flex flex-col">
                                                <span className="font-mono">{house.utilities?.[it.key] || '-'}</span>
                                                {house.utilities?.[it.dateKey] && <span className="text-xs text-red-600 font-semibold">납부일: {house.utilities[it.dateKey]}일</span>}
                                            </div>
                                        </td>
                                    ))}
                                    <td className="hidden print:table-cell px-2 py-2 text-center align-middle print:border print:border-gray-400">
                                        <div className="inline-block w-6 h-6 border-2 border-black" />
                                    </td>
                                    {canEdit && (
                                        <td className="pr-3 print:hidden text-right">
                                            <button onClick={() => setEditingHouseId(house.id)} className="inline-flex items-center gap-1 whitespace-nowrap px-2.5 py-1.5 rounded-lg text-xs font-bold text-primary-700 bg-primary-50 hover:bg-primary-100">
                                                <PencilIcon className="w-3.5 h-3.5" /> 수정
                                            </button>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* 휴대폰 · 태블릿 카드 */}
                <div className="md:hidden print:hidden grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredHouses.map(house => {
                        const selected = selectedHouseIds.has(house.id);
                        const isAirbnb = house.houseType === 'airbnb';
                        return (
                            <div key={house.id} className={`bg-white rounded-2xl border overflow-hidden ${selected ? 'border-primary-400 ring-2 ring-primary-200' : 'border-gray-200'}`}>
                                <div className={`flex items-center gap-2 pl-3 pr-2 py-2 ${isAirbnb ? 'bg-[#F6F1FC]' : 'bg-[#EEF8F1]'}`}>
                                    <button
                                        onClick={() => toggleSelection(house.id)}
                                        className={`w-6 h-6 flex-shrink-0 rounded-full border-2 flex items-center justify-center ${selected ? 'bg-primary-600 border-primary-600' : 'bg-white border-gray-300'}`}
                                        aria-label={selected ? '선택 해제' : '선택'}
                                    >
                                        {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                                    </button>
                                    <h3 className="flex-1 min-w-0 truncate font-extrabold text-gray-900 text-[17px]">{houseName(house)}</h3>
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isAirbnb ? 'bg-[#EADFF8] text-[#5E4A84]' : 'bg-[#DFF1E6] text-[#1E5A3A]'}`}>
                                        {isAirbnb ? 'Airbnb' : '게스트하우스'}
                                    </span>
                                    {canEdit && (
                                        <button
                                            onClick={() => setEditingHouseId(house.id)}
                                            className="flex items-center gap-1 h-9 px-3 rounded-full bg-white border border-gray-200 text-sm font-bold text-primary-700 active:bg-gray-100"
                                        >
                                            <PencilIcon className="w-4 h-4" /> 수정
                                        </button>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-px bg-gray-100">
                                    {shownItems.map(it => {
                                        const num = house.utilities?.[it.key];
                                        const day = house.utilities?.[it.dateKey];
                                        return (
                                            <button
                                                key={it.key}
                                                onClick={() => (num ? copyNumber(it.label, num) : canEdit && setEditingHouseId(house.id))}
                                                className="bg-white text-left px-3 py-2.5 active:bg-gray-50 min-w-0"
                                            >
                                                <div className="flex items-center gap-1.5">
                                                    <span className={`p-1 rounded-full ${it.tint}`}><it.Icon className="w-3.5 h-3.5" /></span>
                                                    <span className="text-xs font-bold text-gray-600">{it.label}</span>
                                                    {day && <span className="ml-auto text-[11px] font-extrabold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">매월 {day}일</span>}
                                                </div>
                                                <div className={`mt-1 font-mono text-[15px] break-all leading-snug ${num ? 'text-gray-900 font-semibold' : 'text-gray-300'}`}>
                                                    {num || '미등록'}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                    {filteredHouses.length === 0 && (
                        <div className="col-span-1 sm:col-span-2 text-center py-10 text-gray-500">해당하는 주택이 없습니다.</div>
                    )}
                    {filteredHouses.length > 0 && (
                        <p className="col-span-1 sm:col-span-2 text-center text-[11px] text-gray-400 pt-1 pb-4">번호를 누르면 복사됩니다 · 인쇄는 PC에서 할 수 있어요</p>
                    )}
                </div>
            </div>

            {editingHouse && (
                <UtilityEditSheet
                    house={editingHouse}
                    onClose={() => setEditingHouseId(null)}
                    onSave={u => saveUtilities(editingHouse, u)}
                />
            )}

            {toast && (
                <div className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[80] px-4 py-2.5 rounded-full bg-gray-900/90 text-white text-sm font-bold shadow-lg print:hidden" style={{ margin: 0 }}>
                    {toast}
                </div>
            )}

            <style>{`
                @media print {
                    @page { size: A4 ${printOrientation}; margin: 5mm; }
                    body { -webkit-print-color-adjust: exact; zoom: 1; width: 100%; }
                    table { width: 100%; font-size: 11px; border-collapse: collapse; }
                    th, td { padding: 4px 8px !important; border: 1px solid #9ca3af !important; }
                    header, button, input[type="checkbox"] { display: none !important; }
                    .overflow-hidden, .overflow-auto { overflow: visible !important; }
                    .shadow, .ring-1 { box-shadow: none !important; }
                    * { color: black !important; }
                    thead th { background-color: #e5e7eb !important; }
                }
                @keyframes fade-in-down {
                    0% { opacity: 0; transform: translateY(-10px); }
                    100% { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in-down { animation: fade-in-down 0.3s ease-out forwards; }
            `}</style>
        </div>
    );
};
