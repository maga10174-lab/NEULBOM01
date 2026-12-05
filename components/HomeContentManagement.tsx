import React, { useEffect, useState } from 'react';
import { ArrowLeftIcon, TrashIcon, PencilIcon } from './icons';
import { subscribeHomeContent, saveHomeContent, newId, type HomeContent, type HomeReview, type HomeEvent } from '../services/homeContent';
import { showToast } from '../services/toast';

// 관리자: PC 첫 화면 "몬테레이 생활"에 나오는 손님 후기 · 몬테레이 일정 관리
// 저장 위치: public_info/home_content (누구나 볼 수 있으므로 손님 실명·연락처는 쓰지 마세요)

const mexicoToday = () => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

const emptyReview = (): HomeReview => ({ id: '', text: '', who: '', stars: 5 });
const emptyEvent = (): HomeEvent => ({ id: '', date: mexicoToday(), title: '', detail: '' });

export const HomeContentManagement: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const [content, setContent] = useState<HomeContent | null>(null);
    const [review, setReview] = useState<HomeReview>(emptyReview());
    const [event, setEvent] = useState<HomeEvent>(emptyEvent());
    const [saving, setSaving] = useState(false);

    useEffect(() => subscribeHomeContent(setContent), []);

    const save = async (next: HomeContent, msg: string) => {
        setSaving(true);
        try {
            await saveHomeContent(next);
            showToast(msg, 'success');
            return true;
        } catch (e) {
            console.error(e);
            showToast('저장하지 못했습니다. 다시 시도해 주세요.', 'error');
            return false;
        } finally {
            setSaving(false);
        }
    };

    const submitReview = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!content || !review.text.trim()) return;
        const r = { ...review, text: review.text.trim(), who: review.who.trim(), id: review.id || newId() };
        const reviews = review.id ? content.reviews.map(x => (x.id === review.id ? r : x)) : [r, ...content.reviews];
        if (await save({ ...content, reviews }, review.id ? '후기를 수정했습니다.' : '후기를 추가했습니다.')) setReview(emptyReview());
    };

    const submitEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!content || !event.title.trim() || !event.date) return;
        const ev = { ...event, title: event.title.trim(), detail: event.detail.trim(), id: event.id || newId() };
        const events = (event.id ? content.events.map(x => (x.id === event.id ? ev : x)) : [...content.events, ev])
            .sort((a, b) => a.date.localeCompare(b.date));
        if (await save({ ...content, events }, event.id ? '일정을 수정했습니다.' : '일정을 추가했습니다.')) setEvent(emptyEvent());
    };

    const removeReview = (id: string) => {
        if (!content || !window.confirm('이 후기를 삭제할까요?')) return;
        save({ ...content, reviews: content.reviews.filter(r => r.id !== id) }, '후기를 삭제했습니다.');
    };
    const removeEvent = (id: string) => {
        if (!content || !window.confirm('이 일정을 삭제할까요?')) return;
        save({ ...content, events: content.events.filter(r => r.id !== id) }, '일정을 삭제했습니다.');
    };
    const removePastEvents = () => {
        if (!content) return;
        const today = mexicoToday();
        const events = content.events.filter(e => e.date >= today);
        if (events.length === content.events.length) { showToast('지난 일정이 없습니다.'); return; }
        save({ ...content, events }, `지난 일정 ${content.events.length - events.length}개를 정리했습니다.`);
    };

    const today = mexicoToday();
    const input = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-300 focus:border-primary-400 outline-none';

    return (
        <div className="max-w-5xl mx-auto px-3 sm:px-4 py-4">
            <div className="flex items-center gap-2 mb-4">
                <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 hover:text-gray-800"><ArrowLeftIcon className="w-6 h-6" /></button>
                <div>
                    <h2 className="text-xl font-bold text-gray-800">첫 화면 후기·일정 <span className="text-sm font-normal text-gray-400">(Reseñas y eventos)</span></h2>
                    <p className="text-xs text-gray-500">PC 첫 화면 아래 "몬테레이 생활"에 보입니다. 누구나 볼 수 있으니 손님 실명·연락처는 쓰지 마세요 (예: 김○○님).</p>
                </div>
            </div>

            {!content ? <p className="text-center text-gray-400 py-10">불러오는 중…</p> : (
                <div className="grid lg:grid-cols-2 gap-5">
                    {/* 후기 */}
                    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                        <h3 className="font-bold text-gray-800">💬 손님 후기 <span className="text-sm text-gray-400 font-normal">{content.reviews.length}개 · 7초마다 돌아가며 보임</span></h3>
                        <form onSubmit={submitReview} className="mt-3 space-y-2 bg-gray-50 rounded-xl p-3">
                            <textarea value={review.text} onChange={e => setReview({ ...review, text: e.target.value })} rows={3} maxLength={300} placeholder="후기 내용 (예: 한 달 출장이었는데 매일 한식 저녁 덕분에 버텼습니다.)" className={input} required />
                            <div className="flex gap-2">
                                <input value={review.who} onChange={e => setReview({ ...review, who: e.target.value })} maxLength={60} placeholder="쓴 사람 (예: 기아 협력사 출장 · 김○○님 · 2026년 11월)" className={input} />
                                <select value={review.stars} onChange={e => setReview({ ...review, stars: Number(e.target.value) })} className="border border-gray-300 rounded-lg px-2 text-sm">
                                    {[5, 4, 3].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}
                                </select>
                            </div>
                            <div className="flex justify-end gap-2">
                                {review.id && <button type="button" onClick={() => setReview(emptyReview())} className="px-3 py-1.5 text-sm border rounded-lg">취소</button>}
                                <button disabled={saving} className="px-4 py-1.5 text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 rounded-lg disabled:opacity-50">{review.id ? '수정 저장' : '후기 추가'}</button>
                            </div>
                        </form>
                        <ul className="mt-3 divide-y divide-gray-100">
                            {content.reviews.length === 0 && <li className="py-6 text-center text-sm text-gray-400">아직 후기가 없습니다. 후기가 없으면 첫 화면에 후기 칸이 보이지 않습니다.</li>}
                            {content.reviews.map(r => (
                                <li key={r.id} className="py-3 flex gap-2">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-amber-400 text-xs">{'★'.repeat(r.stars || 5)}</p>
                                        <p className="text-sm text-gray-800">“{r.text}”</p>
                                        {r.who && <p className="text-xs text-gray-500 mt-0.5">{r.who}</p>}
                                    </div>
                                    <button onClick={() => setReview(r)} className="p-1.5 h-fit text-gray-400 hover:text-blue-600" title="수정"><PencilIcon className="w-4 h-4" /></button>
                                    <button onClick={() => removeReview(r.id)} className="p-1.5 h-fit text-gray-400 hover:text-red-600" title="삭제"><TrashIcon className="w-4 h-4" /></button>
                                </li>
                            ))}
                        </ul>
                    </section>

                    {/* 일정 */}
                    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-gray-800">📅 몬테레이 일정 <span className="text-sm text-gray-400 font-normal">오늘 이후 4개까지 보임</span></h3>
                            <button onClick={removePastEvents} className="text-xs text-gray-500 hover:text-gray-800 underline">지난 일정 정리</button>
                        </div>
                        <form onSubmit={submitEvent} className="mt-3 space-y-2 bg-gray-50 rounded-xl p-3">
                            <div className="flex gap-2">
                                <input type="date" value={event.date} onChange={e => setEvent({ ...event, date: e.target.value })} className="border border-gray-300 rounded-lg px-2 text-sm" required />
                                <input value={event.title} onChange={e => setEvent({ ...event, title: e.target.value })} maxLength={60} placeholder="제목 (예: ⚽ Rayados vs Tigres)" className={input} required />
                            </div>
                            <input value={event.detail} onChange={e => setEvent({ ...event, detail: e.target.value })} maxLength={80} placeholder="설명 (예: BBVA 경기장 · 19:00 · 시내 교통 혼잡 주의)" className={input} />
                            <div className="flex justify-end gap-2">
                                {event.id && <button type="button" onClick={() => setEvent(emptyEvent())} className="px-3 py-1.5 text-sm border rounded-lg">취소</button>}
                                <button disabled={saving} className="px-4 py-1.5 text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 rounded-lg disabled:opacity-50">{event.id ? '수정 저장' : '일정 추가'}</button>
                            </div>
                        </form>
                        <ul className="mt-3 divide-y divide-gray-100">
                            {content.events.length === 0 && <li className="py-6 text-center text-sm text-gray-400">등록된 일정이 없습니다. 오늘 이후 일정이 없으면 첫 화면에 일정 칸이 보이지 않습니다.</li>}
                            {content.events.map(ev => (
                                <li key={ev.id} className={`py-3 flex gap-3 items-start ${ev.date < today ? 'opacity-40' : ''}`}>
                                    <span className="text-xs font-bold text-primary-700 bg-primary-50 rounded-lg px-2 py-1 whitespace-nowrap">{ev.date.slice(5).replace('-', '/')}</span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-bold text-gray-800">{ev.title}{ev.date < today && <span className="ml-1 text-[10px] text-gray-500">(지남)</span>}</p>
                                        {ev.detail && <p className="text-xs text-gray-500">{ev.detail}</p>}
                                    </div>
                                    <button onClick={() => setEvent(ev)} className="p-1.5 text-gray-400 hover:text-blue-600" title="수정"><PencilIcon className="w-4 h-4" /></button>
                                    <button onClick={() => removeEvent(ev.id)} className="p-1.5 text-gray-400 hover:text-red-600" title="삭제"><TrashIcon className="w-4 h-4" /></button>
                                </li>
                            ))}
                        </ul>
                    </section>

                </div>
            )}
        </div>
    );
};

export default HomeContentManagement;
