import React, { useEffect, useMemo, useState } from 'react';
import type { RecommendationItem, RecommendationCategory } from '../types';
import { CloseIcon } from './icons';
import { useLang } from '../services/lang';

// 주변 추천 화면 (2026-12 개편)
// 위: 상황별 추천 줄(가로로 넘겨 보기) · 아래: 분류 탭 + 검색 + 정보 카드(거리·가격대·사장님 한마디·길찾기/전화/공유)

export const REC_SITUATIONS: { key: string; ko: string; es: string; sub: string }[] = [
    { key: 'missKorean', ko: '🍲 한국 음식이 그리울 때', es: 'Comida coreana', sub: '출장 며칠째, 김치찌개 생각날 때' },
    { key: 'business', ko: '🤝 출장 회식 · 접대', es: 'Cenas de negocios', sub: '협력사 분들과 분위기 있게' },
    { key: 'mustTry', ko: '🌮 몬테레이에 왔으면 꼭', es: 'Imperdibles', sub: '현지 사람들이 추천하는 맛' },
    { key: 'family', ko: '👨‍👩‍👧 주말 가족 나들이', es: 'Plan familiar', sub: '아이와 함께 하루 코스' },
    { key: 'groceries', ko: '🛒 장 보러 가기', es: 'Supermercados', sub: '한국 식재료 · 생필품' },
    { key: 'dayTrip', ko: '🏞 하루 시간이 난다면', es: 'Excursiones', sub: '차로 1시간 안팎 자연 명소' },
];

// 관리자가 아직 상황을 하나도 정하지 않았을 때 쓰는 기본 묶음 (이름 앞부분으로 찾음)
const DEFAULT_SITUATIONS: Record<string, string[]> = {
    missKorean: ['골목식당', '명가', '민속촌', '중국성', '꼬꼬리꼬', '갈비스', '우리 식당'],
    business: ['La Nacional', 'Sonora Grill', 'Prime Steak', 'Mochomos', '갈비스', '이자카야'],
    mustTry: ['El Gran Pastor', 'El Rey del Cabrito', 'Tacos Orinoco', 'La Casa Grande', 'Los Arcos', 'Gallo 71'],
    family: ['Bioparque', 'Parque Fundidora', 'Paseo Santa', 'Chipinque', 'Grutas', 'Hot Springs'],
    groceries: ['오마트', 'M-MART', '킴스마트', 'Citadel', 'Paseo La Fe'],
    dayTrip: ['Cola de Caballo', 'Grutas', 'Chipinque', 'Mirador', 'Macroplaza', 'Hot Springs'],
};

// 관리자 화면용: 이 장소가 기본으로 들어가는 상황들
export const defaultSituationsFor = (name: string) =>
    Object.entries(DEFAULT_SITUATIONS).filter(([, names]) => names.some(n => name.startsWith(n))).map(([k]) => k);

export interface RecCategoryMeta { id: RecommendationCategory; title: string; sub: string; emoji: string }

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=60&w=600&auto=format&fit=crop';
const Img: React.FC<{ src: string; alt: string; className?: string }> = ({ src, alt, className = '' }) => (
    <img src={src || FALLBACK_IMG} alt={alt} loading="lazy" referrerPolicy="no-referrer" className={className}
        onError={e => { if (e.currentTarget.src !== FALLBACK_IMG) e.currentTarget.src = FALLBACK_IMG; }} />
);

const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;

const share = async (it: RecommendationItem) => {
    const text = `${it.name} — ${it.description}`;
    try {
        if (navigator.share) { await navigator.share({ title: it.name, text, url: it.mapUrl }); return; }
        await navigator.clipboard.writeText(`${text}\n${it.mapUrl}`);
        alert('주소를 복사했어요. 카카오톡에 붙여 넣으세요.');
    } catch { /* 사용자가 취소 */ }
};

const Meta: React.FC<{ it: RecommendationItem; cat?: RecCategoryMeta }> = ({ it, cat }) => {
    const parts = [cat ? `${cat.emoji} ${cat.title}` : '', it.driveMin ? `🚗 늘봄에서 ${it.driveMin}분` : '', it.priceLevel || ''].filter(Boolean);
    return <p className="text-[11px] text-gray-500 truncate">{parts.join(' · ')}</p>;
};

const Actions: React.FC<{ it: RecommendationItem; big?: boolean }> = ({ it, big }) => {
    const { t } = useLang();
    const cls = `flex-1 text-center rounded-lg font-bold ${big ? 'py-2.5 text-sm' : 'py-1.5 text-xs'}`;
    return (
        <div className="flex gap-1.5">
            <a href={it.mapUrl} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className={`${cls} bg-primary-600 hover:bg-primary-700 text-white`}>{t('길찾기', 'Cómo llegar')}</a>
            {it.phone && <a href={telHref(it.phone)} onClick={e => e.stopPropagation()} className={`${cls} bg-gray-100 hover:bg-gray-200 text-gray-700`}>{t('전화', 'Llamar')}</a>}
            <button type="button" onClick={e => { e.stopPropagation(); share(it); }} className={`${cls} bg-gray-100 hover:bg-gray-200 text-gray-700`}>{t('공유', 'Compartir')}</button>
        </div>
    );
};

const PlaceCard: React.FC<{ it: RecommendationItem; cat?: RecCategoryMeta; onOpen: () => void }> = ({ it, cat, onOpen }) => (
    <div onClick={onOpen} className="bg-white rounded-2xl p-3 md:p-4 flex gap-3 md:gap-4 ring-1 ring-gray-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
        <div className="w-24 h-24 md:w-36 md:h-36 shrink-0 rounded-xl overflow-hidden bg-gray-100 relative">
            <Img src={it.imageUrl} alt={it.name} className={`w-full h-full object-cover ${it.imagePosition || 'object-center'}`} />
            {it.priceLevel && <span className="absolute top-1.5 left-1.5 text-[10px] font-black bg-white/95 rounded-md px-1.5 py-0.5">{it.priceLevel}</span>}
        </div>
        <div className="min-w-0 flex-1 flex flex-col">
            <p className="font-black text-[15px] md:text-lg text-gray-900 leading-tight line-clamp-1">{it.name}</p>
            <Meta it={it} cat={cat} />
            <p className="text-xs md:text-sm text-gray-600 mt-1 line-clamp-2">{it.description}</p>
            {it.hours && <p className="mt-1 text-[11px] text-gray-500 truncate">🕒 {it.hours}</p>}
            {it.tip && <p className="mt-1.5 text-xs bg-amber-50 text-amber-800 rounded-lg px-2 py-1 w-fit max-w-full truncate">💬 {it.tip}</p>}
            <div className="mt-auto pt-2"><Actions it={it} /></div>
        </div>
    </div>
);

const Detail: React.FC<{ it: RecommendationItem; cat?: RecCategoryMeta; onClose: () => void }> = ({ it, cat, onClose }) => (
    <div className="fixed inset-0 z-[70] bg-black/50 flex items-end md:items-center justify-center md:p-6" onClick={onClose}>
        <div className="w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-3xl overflow-hidden max-h-[90dvh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="relative h-56 md:h-64 shrink-0 bg-gray-100">
                <Img src={it.imageUrl} alt={it.name} className={`w-full h-full object-cover ${it.imagePosition || 'object-center'}`} />
                <button onClick={onClose} className="absolute top-3 right-3 p-2 rounded-full bg-black/50 text-white" aria-label="닫기"><CloseIcon className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto pb-[max(20px,env(safe-area-inset-bottom))]">
                <p className="text-2xl font-black text-gray-900">{it.name}</p>
                <Meta it={it} cat={cat} />
                <p className="mt-3 text-[15px] text-gray-700 leading-relaxed">{it.description}</p>
                {(it.address || it.hours || it.phone || it.website) && (
                    <dl className="mt-4 space-y-1.5 text-sm text-gray-700">
                        {it.address && <div className="flex gap-2"><dt className="shrink-0">📍</dt><dd>{it.address}</dd></div>}
                        {it.hours && <div className="flex gap-2"><dt className="shrink-0">🕒</dt><dd>{it.hours}</dd></div>}
                        {it.phone && <div className="flex gap-2"><dt className="shrink-0">📞</dt><dd><a href={telHref(it.phone)} className="text-primary-700 font-bold">{it.phone}</a></dd></div>}
                        {it.website && <div className="flex gap-2"><dt className="shrink-0">🔗</dt><dd className="min-w-0 truncate"><a href={it.website} target="_blank" rel="noopener noreferrer" className="text-primary-700 font-bold">{it.website.replace(/^https?:\/\//, '')}</a></dd></div>}
                    </dl>
                )}
                {it.tip && <p className="mt-3 text-sm bg-amber-50 text-amber-900 rounded-xl px-3 py-2">💬 <b>사장님 한마디</b> · {it.tip}</p>}
                {it.tags?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{it.tags.map(tg => <span key={tg} className="text-[11px] bg-gray-100 text-gray-600 rounded-full px-2 py-0.5">#{tg}</span>)}</div>}
                <div className="mt-5"><Actions it={it} big /></div>
            </div>
        </div>
    </div>
);

export const RecommendationsView: React.FC<{
    items: RecommendationItem[];
    categories: RecCategoryMeta[];
    tab: RecommendationCategory | null;
    onTab: (c: RecommendationCategory | null) => void;
    onClose: () => void;
}> = ({ items, categories, tab, onTab, onClose }) => {
    const { t } = useLang();
    const [q, setQ] = useState('');
    const [sort, setSort] = useState<'default' | 'near' | 'tip'>('default');
    const [open, setOpen] = useState<RecommendationItem | null>(null);
    const catOf = (it: RecommendationItem) => categories.find(c => c.id === it.category);

    useEffect(() => { if (sort === 'near' && !items.some(i => i.driveMin)) setSort('default'); }, [items, sort]);

    // 상황별 줄: 그 상황을 관리자가 한 곳이라도 정했으면 정한 곳만, 아니면 기본 묶음
    const shelves = useMemo(() => REC_SITUATIONS.map(s => {
        const chosen = items.filter(i => i.situations?.includes(s.key));
        const list = chosen.length ? chosen
            : DEFAULT_SITUATIONS[s.key].map(n => items.find(i => i.name.startsWith(n) && !i.situations)).filter((x): x is RecommendationItem => !!x);
        return { ...s, list };
    }).filter(s => s.list.length >= 2), [items]);

    const list = useMemo(() => {
        const kw = q.trim().toLowerCase();
        let l = items.filter(i => (!tab || i.category === tab) && (!kw || `${i.name} ${i.description} ${i.address || ''} ${(i.tags || []).join(' ')}`.toLowerCase().includes(kw)));
        if (sort === 'near') l = [...l].sort((a, b) => (a.driveMin || 999) - (b.driveMin || 999));
        if (sort === 'tip') l = l.filter(i => i.tip);
        return l;
    }, [items, tab, q, sort]);

    const hasDrive = items.some(i => i.driveMin);
    const hasTip = items.some(i => i.tip);
    const showShelves = !tab && !q.trim() && shelves.length > 0;

    return (
        <div className="h-full flex flex-col bg-gray-50">
            {/* 머리말 */}
            <div className="bg-white px-4 md:px-8 pt-4 pb-3 border-b border-gray-100 shrink-0">
                <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-xl md:text-2xl font-black text-gray-900">{t('주변 추천', 'Recomendaciones')}</h2>
                        <p className="text-xs text-gray-500 truncate">{t(`늘봄 손님들이 실제로 많이 가는 곳 ${items.length}곳`, `${items.length} lugares favoritos de nuestros huéspedes`)}</p>
                    </div>
                    <button onClick={onClose} className="p-2 -mr-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100" aria-label="닫기"><CloseIcon className="w-6 h-6" /></button>
                </div>
                <label className="mt-3 flex items-center gap-2 bg-gray-100 rounded-xl px-3 py-2.5">
                    <span className="text-gray-400">🔍</span>
                    <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('식당·마트·관광지 이름으로 찾기', 'Buscar restaurante, súper, lugar…')} className="flex-1 min-w-0 bg-transparent outline-none text-sm text-gray-800 placeholder:text-gray-400" />
                    {q && <button onClick={() => setQ('')} className="text-gray-400 text-sm">✕</button>}
                </label>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                {/* 상황별 추천 줄 */}
                {showShelves && (
                    <div className="bg-stone-900 text-white px-4 md:px-8 py-5 space-y-6">
                        {shelves.map(s => (
                            <section key={s.key}>
                                <div className="flex items-baseline gap-2">
                                    <h3 className="text-base md:text-lg font-black whitespace-nowrap">{t(s.ko, s.es)}</h3>
                                    <p className="text-[11px] text-stone-400 truncate">{s.sub}</p>
                                </div>
                                <div className="mt-2.5 -mx-4 md:-mx-8 px-4 md:px-8 flex gap-3 overflow-x-auto overflow-y-hidden no-scrollbar">
                                    {s.list.map(it => (
                                        <button key={it.id} onClick={() => setOpen(it)} className="w-36 md:w-52 shrink-0 text-left group">
                                            <div className="h-24 md:h-32 rounded-xl overflow-hidden bg-stone-700 relative">
                                                <Img src={it.imageUrl} alt={it.name} className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${it.imagePosition || 'object-center'}`} />
                                                {it.driveMin ? <span className="absolute bottom-1.5 left-1.5 text-[10px] font-bold bg-black/60 rounded-md px-1.5 py-0.5">🚗 {it.driveMin}분</span> : null}
                                            </div>
                                            <p className="mt-1.5 text-sm font-bold truncate">{it.name}</p>
                                            <p className="text-[11px] text-stone-400 truncate">{it.tip || it.description}</p>
                                        </button>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                )}

                {/* 분류 탭 + 정렬 */}
                <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-gray-100">
                    <div className="px-2 md:px-6 flex overflow-x-auto no-scrollbar">
                        {[{ id: null as RecommendationCategory | null, label: `✨ ${t('전체', 'Todo')}` }, ...categories.map(c => ({ id: c.id as RecommendationCategory | null, label: `${c.emoji} ${c.title}` }))].map(c => (
                            <button key={c.id || 'all'} onClick={() => onTab(c.id)}
                                className={`px-3 md:px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 ${tab === c.id ? 'border-primary-600 text-primary-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>{c.label}</button>
                        ))}
                    </div>
                </div>
                {(hasDrive || hasTip) && (
                    <div className="px-4 md:px-8 pt-3 flex gap-2">
                        {[['default', t('기본 순', 'Todos')], ...(hasDrive ? [['near', t('가까운 순', 'Más cerca')]] : []), ...(hasTip ? [['tip', t('사장님 한마디', 'Con tip')]] : [])].map(([k, label]) => (
                            <button key={k} onClick={() => setSort(k as any)} className={`px-3 py-1.5 rounded-full text-xs font-bold ${sort === k ? 'bg-gray-900 text-white' : 'bg-white ring-1 ring-gray-200 text-gray-600'}`}>{label}</button>
                        ))}
                    </div>
                )}

                {/* 정보 카드 */}
                <div className="p-3 md:px-8 md:py-4 pb-10 grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3 md:gap-4">
                    {list.length ? list.map(it => <PlaceCard key={it.id} it={it} cat={catOf(it)} onOpen={() => setOpen(it)} />)
                        : <p className="col-span-full py-16 text-center text-sm text-gray-400">{t('찾는 곳이 없어요. 다른 이름으로 검색해 보세요.', 'Sin resultados.')}</p>}
                </div>
            </div>

            {open && <Detail it={open} cat={catOf(open)} onClose={() => setOpen(null)} />}
        </div>
    );
};

export default RecommendationsView;
