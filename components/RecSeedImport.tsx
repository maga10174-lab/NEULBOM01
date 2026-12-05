import React, { useMemo, useState } from 'react';
import type { RecommendationItem } from '../types';
import { Modal } from './Modal';
import { REC_SEED_NEW, REC_SEED_UPDATES, type RecSeedUpdate } from '../services/recSeed';
import { defaultSituationsFor } from './RecommendationsView';

// 관리자: 조사해 둔 새 추천 장소를 골라서 한 번에 추가 + 기존 장소 빈 칸 채우기
// (사장님 계정으로 저장 · 이미 있는 이름은 건너뜀 · 이미 입력한 값은 덮어쓰지 않음)

const base = (name: string) => name.split(' (')[0].replace(/[⭐·]/g, '').trim().toLowerCase();
const CAT_KO: Record<string, string> = { korean: '한인', food: '현지 맛집', shopping: '쇼핑', tour: '관광' };

export const RecSeedImport: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    recommendations: RecommendationItem[];
    addRecommendation: (item: Omit<RecommendationItem, 'id' | 'imageUrl' | 'imagePath'>, imageFile?: File, imageUrlStr?: string) => Promise<void>;
    updateRecommendation: (id: string, data: Partial<Omit<RecommendationItem, 'id'>>, imageFile?: File) => Promise<void>;
}> = ({ isOpen, onClose, recommendations, addRecommendation, updateRecommendation }) => {
    const existing = useMemo(() => new Set(recommendations.map(r => base(r.name))), [recommendations]);
    const fresh = useMemo(() => REC_SEED_NEW.filter(n => !existing.has(base(n.name))), [existing]);
    const [picked, setPicked] = useState<Set<string>>(() => new Set(REC_SEED_NEW.map(n => n.name)));
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState<string | null>(null);

    // 기존 장소에 채울 값 (비어 있는 칸만)
    const updates = useMemo(() => recommendations.map(r => {
        const key = Object.keys(REC_SEED_UPDATES).find(k => r.name.startsWith(k));
        const src: RecSeedUpdate = key ? REC_SEED_UPDATES[key] : {};
        const patch: Partial<RecommendationItem> = {};
        (Object.keys(src) as (keyof RecSeedUpdate)[]).forEach(f => {
            const cur = r[f];
            if ((cur === undefined || cur === null || cur === '') && src[f] !== undefined && src[f] !== null) (patch as any)[f] = src[f];
        });
        // 상황별 줄: 아직 안 정했으면 지금 보이는 기본 묶음 그대로 저장 (새 장소가 들어와도 기존 묶음 유지)
        if (!r.situations) patch.situations = defaultSituationsFor(r.name);
        return { r, patch };
    }).filter(u => Object.keys(u.patch).length > 0), [recommendations]);
    const fillCount = updates.filter(u => Object.keys(u.patch).some(k => k !== 'situations')).length;

    const toggle = (name: string) => setPicked(p => { const n = new Set(p); n.has(name) ? n.delete(name) : n.add(name); return n; });

    const apply = async () => {
        const chosen = fresh.filter(n => picked.has(n.name));
        if (!window.confirm(`새 장소 ${chosen.length}곳을 추가하고, 기존 장소 ${fillCount}곳의 빈 정보를 채울까요?\n손님 화면에 바로 보입니다.`)) return;
        setBusy(true);
        let added = 0, filled = 0, failed = 0;
        for (const u of updates) {
            try { await updateRecommendation(u.r.id, u.patch); filled++; } catch { failed++; }
        }
        for (const n of chosen) {
            const { imageUrl, ...rest } = n;
            try { await addRecommendation(rest, undefined, imageUrl); added++; } catch { failed++; }
        }
        setBusy(false);
        setDone(`새 장소 ${added}곳 추가 · 기존 ${filled}곳 정보 보강${failed ? ` · 실패 ${failed}건` : ''}`);
    };

    return (
        <Modal isOpen={isOpen} onClose={busy ? () => {} : onClose} title="📥 새 추천 장소 받기" size="lg">
            {done ? (
                <div className="py-10 text-center">
                    <p className="text-4xl">✅</p>
                    <p className="mt-3 font-bold text-gray-900">{done}</p>
                    <p className="mt-1 text-sm text-gray-500">사진·한마디는 각 장소의 ✏️ 수정에서 언제든 바꿀 수 있어요.</p>
                    <button onClick={onClose} className="mt-6 rounded-lg bg-primary-600 text-white font-bold px-6 py-2.5">닫기</button>
                </div>
            ) : (
                <div className="space-y-4">
                    <p className="text-sm text-gray-600 leading-relaxed">
                        미쉐린 가이드·한인 업소 정보·박물관 공식 안내 등을 조사해 정리한 장소입니다.
                        <b> 차로 몇 분</b>은 늘봄에서 막히지 않을 때 기준이고, <b>사진</b>은 관광지만 실제 사진(위키미디어)이며 식당은 비슷한 분위기 사진이니 실제 사진으로 바꿔 주세요.
                    </p>

                    <div>
                        <p className="text-sm font-bold text-gray-900 mb-2">새로 추가할 장소 ({fresh.filter(n => picked.has(n.name)).length}/{fresh.length})</p>
                        {fresh.length === 0 ? <p className="text-sm text-gray-400">이미 모두 추가되어 있어요.</p> : (
                            <ul className="max-h-[42vh] overflow-y-auto divide-y rounded-xl ring-1 ring-gray-200">
                                {fresh.map(n => (
                                    <li key={n.name}>
                                        <label className="flex items-center gap-3 p-2.5 cursor-pointer hover:bg-gray-50">
                                            <input type="checkbox" checked={picked.has(n.name)} onChange={() => toggle(n.name)} className="w-4 h-4 text-primary-600" />
                                            <img src={n.imageUrl} alt="" referrerPolicy="no-referrer" className="w-12 h-12 rounded-lg object-cover bg-gray-100 shrink-0" />
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-bold text-gray-900 truncate">{n.name} <span className="text-[11px] font-medium text-gray-400">{CAT_KO[n.category]}</span></p>
                                                <p className="text-xs text-gray-500 truncate">{[n.driveMin ? `🚗 ${n.driveMin}분` : '', n.priceLevel || '', n.hours ? `🕒 ${n.hours}` : '', n.description].filter(Boolean).join(' · ')}</p>
                                            </div>
                                        </label>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <p className="text-sm text-gray-700 bg-emerald-50 rounded-xl px-3 py-2">
                        ➕ 기존 장소 <b>{fillCount}곳</b>에 가격대·차로 몇 분·주소·영업시간 중 <b>비어 있는 칸만</b> 채웁니다. 이미 입력하신 값은 그대로 둡니다.
                    </p>

                    <div className="flex justify-end gap-3 pt-3 border-t">
                        <button type="button" onClick={onClose} disabled={busy} className="rounded-lg border border-gray-300 bg-white py-2 px-4 text-sm font-medium text-gray-700">취소</button>
                        <button type="button" onClick={apply} disabled={busy || (fresh.filter(n => picked.has(n.name)).length === 0 && updates.length === 0)}
                            className="rounded-lg bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white py-2 px-4 text-sm font-bold">
                            {busy ? '저장 중…' : '선택한 장소 추가하기'}
                        </button>
                    </div>
                </div>
            )}
        </Modal>
    );
};

export default RecSeedImport;
