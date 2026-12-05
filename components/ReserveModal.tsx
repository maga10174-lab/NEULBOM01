import React, { useEffect, useMemo, useState } from 'react';
import { useLang } from '../services/lang';
import { CloseIcon } from './icons';
import {
    GROUP_INFO, MEAL_INFO, isSaturday, mtyToday, shortCode, submitReservation,
    type GroupType, type MealType, type ReservationKind,
} from '../services/reservations';

// 손님용 식사 예약 · 단체 예약 신청 창 (메인화면 버튼에서 열림)

const KAKAO_URL = 'https://open.kakao.com/o/g6Ay0C4h';

const field = 'w-full h-11 rounded-xl border border-gray-200 bg-white px-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500';

const Label: React.FC<{ children: React.ReactNode; req?: boolean }> = ({ children, req }) => (
    <span className="block text-sm font-bold text-gray-700 mb-1">{children}{req && <span className="text-rose-500"> *</span>}</span>
);

const Stepper: React.FC<{ value: number; onChange: (n: number) => void; max: number }> = ({ value, onChange, max }) => (
    <div className="flex items-center gap-2">
        <button type="button" onClick={() => onChange(Math.max(1, value - 1))} className="w-11 h-11 rounded-xl bg-gray-100 text-xl font-bold hover:bg-gray-200" aria-label="-">−</button>
        <input type="number" inputMode="numeric" min={1} max={max} value={value}
            onChange={e => onChange(Math.min(max, Math.max(1, Number(e.target.value) || 1)))}
            className="w-20 h-11 rounded-xl border border-gray-200 text-center text-lg font-bold" />
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} className="w-11 h-11 rounded-xl bg-gray-100 text-xl font-bold hover:bg-gray-200" aria-label="+">+</button>
    </div>
);

const Choice: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }> = ({ on, onClick, children, disabled }) => (
    <button type="button" onClick={onClick} disabled={disabled}
        className={`rounded-xl px-3 py-2.5 text-left ring-1 transition-colors disabled:opacity-40 ${on ? 'bg-primary-50 ring-2 ring-primary-600 text-primary-900' : 'bg-white ring-gray-200 hover:bg-gray-50 text-gray-800'}`}>
        {children}
    </button>
);

export const ReserveModal: React.FC<{ kind: ReservationKind | null; onClose: () => void }> = ({ kind, onClose }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const today = mtyToday();

    // 공통
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [kakaoId, setKakaoId] = useState('');
    const [people, setPeople] = useState(1);
    const [date, setDate] = useState(today);
    const [note, setNote] = useState('');
    // 식사
    const [meal, setMeal] = useState<MealType>('dinner');
    const [staying, setStaying] = useState(false);
    // 단체
    const [groupType, setGroupType] = useState<GroupType>('stay');
    const [endDate, setEndDate] = useState('');
    const [company, setCompany] = useState('');
    const [email, setEmail] = useState('');
    const [meals, setMeals] = useState<MealType[]>([]);
    const [invoice, setInvoice] = useState(false);

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [doneId, setDoneId] = useState<string | null>(null);

    // 창을 열 때마다 처음 상태로
    useEffect(() => {
        if (!kind) return;
        setDoneId(null); setError(''); setBusy(false);
        setPeople(kind === 'group' ? 5 : 1); setDate(mtyToday()); setEndDate(''); setNote('');
        setMeal('dinner'); setGroupType('stay'); setMeals([]);
    }, [kind]);

    // 뒤로가기(휴대폰)로 닫기 · Esc
    useEffect(() => {
        if (!kind) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
    }, [kind, onClose]);

    // 토요일 특식은 토요일만
    useEffect(() => { if (meal === 'special' && !isSaturday(date)) setMeal('dinner'); }, [date, meal]);

    const withStay = groupType !== 'meal';
    const estimate = useMemo(() => (kind === 'meal' ? MEAL_INFO[meal].price * people : 0), [kind, meal, people]);

    if (!kind) return null;

    const toggleMeal = (m: MealType) => setMeals(v => (v.includes(m) ? v.filter(x => x !== m) : [...v, m]));

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!name.trim() || !phone.trim()) return setError(t('이름과 연락처를 적어 주세요.', 'Escriba su nombre y teléfono.'));
        if (date < today) return setError(t('오늘 이후 날짜를 골라 주세요.', 'Elija una fecha desde hoy.'));
        if (kind === 'group' && withStay && (!endDate || endDate <= date)) return setError(t('체크아웃 날짜를 체크인 다음 날 이후로 골라 주세요.', 'Elija la salida después de la llegada.'));
        setBusy(true);
        try {
            const id = await submitReservation(kind === 'meal'
                ? { kind, name, phone, kakaoId, people, date, meal, staying, note, lang }
                : { kind, name, phone, kakaoId, people, date, endDate: withStay ? endDate : undefined, groupType, company, email, meals: withStay ? meals : undefined, invoice, note, lang });
            setDoneId(id);
        } catch (err: any) {
            setError(t('신청을 보내지 못했어요. 잠시 후 다시 시도하거나 카카오톡으로 문의해 주세요.', 'No se pudo enviar. Intente de nuevo o escríbanos.') + (err?.code ? ` (${err.code})` : ''));
        } finally {
            setBusy(false);
        }
    };

    const isMeal = kind === 'meal';
    const head = isMeal
        ? { icon: '🍚', title: t('식사 예약', 'Reservar comida'), sub: t('조식·석식·토요일 특식을 미리 예약하세요', 'Desayuno, cena y especial del sábado'), bg: 'from-orange-500 to-amber-500' }
        : { icon: '👥', title: t('단체 예약', 'Reserva grupal'), sub: t('회사·팀 숙박, 단체 식사와 회식', 'Grupos, empresas y eventos'), bg: 'from-primary-700 to-emerald-600' };

    return (
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={onClose}>
            <div className="w-full sm:max-w-lg max-h-[94dvh] bg-gray-50 rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={head.title}>
                <div className={`relative shrink-0 bg-gradient-to-r ${head.bg} text-white px-5 pt-5 pb-4`}>
                    <p className="text-2xl font-black">{head.icon} {head.title}</p>
                    <p className="text-sm text-white/90 mt-0.5">{head.sub}</p>
                    <button onClick={onClose} className="absolute right-3 top-3 p-2 rounded-full hover:bg-white/20" aria-label={t('닫기', 'Cerrar')}><CloseIcon className="w-6 h-6" /></button>
                </div>

                {doneId ? (
                    <div className="p-6 text-center overflow-y-auto">
                        <p className="text-5xl">✅</p>
                        <p className="mt-3 text-xl font-black text-gray-900">{t('신청이 접수됐어요', 'Solicitud recibida')}</p>
                        <p className="mt-1 text-sm text-gray-600">{t('확인 후 적어 주신 연락처로 바로 연락드릴게요.', 'Le contactaremos pronto para confirmar.')}</p>
                        <div className="mt-4 inline-block rounded-2xl bg-white ring-1 ring-black/5 px-6 py-3">
                            <p className="text-xs text-gray-500">{t('접수 번호', 'Número')}</p>
                            <p className="text-2xl font-black tracking-widest text-primary-700">{shortCode(doneId)}</p>
                        </div>
                        <div className="mt-5 grid grid-cols-2 gap-2">
                            <a href={KAKAO_URL} target="_blank" rel="noopener noreferrer" className="h-12 rounded-xl bg-[#FAE100] text-[#371D1E] font-bold flex items-center justify-center">💬 {t('카톡 문의', 'Chat')}</a>
                            <button onClick={onClose} className="h-12 rounded-xl bg-gray-900 text-white font-bold">{t('확인', 'Listo')}</button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={submit} className="flex-1 overflow-y-auto p-5 space-y-4">
                        {isMeal ? (
                            <>
                                <div>
                                    <Label req>{t('날짜', 'Fecha')}</Label>
                                    <input type="date" className={field} min={today} value={date} onChange={e => setDate(e.target.value)} required />
                                </div>
                                <div>
                                    <Label req>{t('식사', 'Comida')}</Label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {(Object.keys(MEAL_INFO) as MealType[]).map(m => (
                                            <Choice key={m} on={meal === m} onClick={() => setMeal(m)} disabled={m === 'special' && !isSaturday(date)}>
                                                <p className="font-bold text-sm">{t(MEAL_INFO[m].ko, MEAL_INFO[m].es)}</p>
                                                <p className="text-[11px] text-gray-500">{m === 'special' ? t('토요일만', 'Solo sábado') : MEAL_INFO[m].time}</p>
                                                <p className="text-sm font-black text-orange-600">${MEAL_INFO[m].price}</p>
                                            </Choice>
                                        ))}
                                    </div>
                                    {meal === 'special' && <p className="mt-1 text-xs text-rose-600">{t('삼겹살 또는 소고기(Carne Asada)', 'Cerdo o carne asada')}</p>}
                                </div>
                                <div className="flex items-end justify-between gap-3">
                                    <div><Label req>{t('인원', 'Personas')}</Label><Stepper value={people} onChange={setPeople} max={60} /></div>
                                    <div className="text-right">
                                        <p className="text-xs text-gray-500">{t('예상 금액', 'Total aprox.')}</p>
                                        <p className="text-2xl font-black text-gray-900">${estimate.toLocaleString()}<span className="text-sm font-bold text-gray-500"> MXN</span></p>
                                    </div>
                                </div>
                                <label className="flex items-center gap-2 rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 cursor-pointer">
                                    <input type="checkbox" className="w-5 h-5 accent-primary-600" checked={staying} onChange={e => setStaying(e.target.checked)} />
                                    <span className="text-sm font-semibold text-gray-800">{t('늘봄에 묵고 있어요', 'Estoy hospedado en Neulbom')}</span>
                                </label>
                            </>
                        ) : (
                            <>
                                <div>
                                    <Label req>{t('예약 종류', 'Tipo')}</Label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {(Object.keys(GROUP_INFO) as GroupType[]).map(g => (
                                            <Choice key={g} on={groupType === g} onClick={() => setGroupType(g)}>
                                                <p className="text-lg">{GROUP_INFO[g].icon}</p>
                                                <p className="font-bold text-sm leading-tight">{t(GROUP_INFO[g].ko, GROUP_INFO[g].es)}</p>
                                            </Choice>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <Label>{t('회사·단체 이름', 'Empresa / grupo')}</Label>
                                    <input className={field} value={company} onChange={e => setCompany(e.target.value)} maxLength={80} placeholder={t('예: ○○산업 출장팀', 'Ej. Empresa S.A.')} />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <Label req>{withStay ? t('체크인', 'Llegada') : t('날짜', 'Fecha')}</Label>
                                        <input type="date" className={field} min={today} value={date} onChange={e => setDate(e.target.value)} required />
                                    </div>
                                    {withStay && (
                                        <div>
                                            <Label req>{t('체크아웃', 'Salida')}</Label>
                                            <input type="date" className={field} min={date} value={endDate} onChange={e => setEndDate(e.target.value)} required />
                                        </div>
                                    )}
                                </div>
                                <div><Label req>{t('인원', 'Personas')}</Label><Stepper value={people} onChange={setPeople} max={300} /></div>
                                {withStay && (
                                    <div>
                                        <Label>{t('함께 원하는 식사', 'Comidas incluidas')}</Label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {(['breakfast', 'dinner'] as MealType[]).map(m => (
                                                <Choice key={m} on={meals.includes(m)} onClick={() => toggleMeal(m)}>
                                                    <p className="font-bold text-sm">{meals.includes(m) ? '✓ ' : ''}{t(MEAL_INFO[m].ko, MEAL_INFO[m].es)} <span className="text-orange-600">${MEAL_INFO[m].price}</span></p>
                                                </Choice>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                <label className="flex items-center gap-2 rounded-xl bg-white ring-1 ring-gray-200 px-3 py-2.5 cursor-pointer">
                                    <input type="checkbox" className="w-5 h-5 accent-primary-600" checked={invoice} onChange={e => setInvoice(e.target.checked)} />
                                    <span className="text-sm font-semibold text-gray-800">{t('인보이스(CFDI) 발행이 필요해요', 'Necesito factura (CFDI)')}</span>
                                </label>
                            </>
                        )}

                        <div className="pt-1 border-t border-gray-200" />
                        <div className="grid grid-cols-2 gap-3">
                            <div className="col-span-2 sm:col-span-1">
                                <Label req>{isMeal ? t('이름', 'Nombre') : t('담당자 이름', 'Contacto')}</Label>
                                <input className={field} value={name} onChange={e => setName(e.target.value)} maxLength={60} required autoComplete="name" />
                            </div>
                            <div className="col-span-2 sm:col-span-1">
                                <Label req>{t('연락처 (전화·WhatsApp)', 'Teléfono / WhatsApp')}</Label>
                                <input className={field} type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={40} required autoComplete="tel" placeholder="+52 81 ..." />
                            </div>
                            <div className={isMeal ? 'col-span-2' : 'col-span-2 sm:col-span-1'}>
                                <Label>{t('카카오톡 ID', 'KakaoTalk ID')}</Label>
                                <input className={field} value={kakaoId} onChange={e => setKakaoId(e.target.value)} maxLength={40} />
                            </div>
                            {!isMeal && (
                                <div className="col-span-2 sm:col-span-1">
                                    <Label>{t('이메일', 'Correo')}</Label>
                                    <input className={field} type="email" value={email} onChange={e => setEmail(e.target.value)} maxLength={80} autoComplete="email" />
                                </div>
                            )}
                        </div>
                        <div>
                            <Label>{t('요청 사항', 'Comentarios')}</Label>
                            <textarea className={`${field} h-20 py-2 resize-none`} value={note} onChange={e => setNote(e.target.value)} maxLength={500}
                                placeholder={isMeal ? t('예: 매운 음식 빼 주세요, 도시락으로 원해요', 'Ej. sin picante, para llevar') : t('예: 방 배정, 공항 픽업 인원, 회식 메뉴', 'Ej. habitaciones, traslado, menú')} />
                        </div>

                        {error && <p className="rounded-xl bg-rose-50 text-rose-700 text-sm px-3 py-2">{error}</p>}

                        <button type="submit" disabled={busy}
                            className={`w-full h-13 py-3.5 rounded-2xl text-white text-lg font-black shadow-lg disabled:opacity-60 ${isMeal ? 'bg-orange-500 hover:bg-orange-600' : 'bg-primary-700 hover:bg-primary-800'}`}>
                            {busy ? t('보내는 중…', 'Enviando…') : isMeal ? t('식사 예약 신청', 'Enviar reserva') : t('단체 예약 문의 보내기', 'Enviar solicitud')}
                        </button>
                        <p className="text-center text-[11px] text-gray-400 pb-2">{t('신청 후 확인 연락을 드리면 예약이 확정돼요.', 'La reserva se confirma cuando le contactemos.')}</p>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ReserveModal;
