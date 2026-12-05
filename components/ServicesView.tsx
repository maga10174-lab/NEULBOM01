import React from 'react';
import { useLang } from '../services/lang';
import { CloseIcon } from './icons';
import { MEAL_INFO, type ReservationKind } from '../services/reservations';

// 서비스 안내 화면 (매거진형): 큰 사진 모자이크 → 숙박 포함 / 늘봄 식당 / 출장자 도움
// 숙소 사진·뉴스 화면과 같은 느낌. 식당·단체 칸에서 바로 예약 신청

const IMG = '/services/';

const INCLUDED: [string, string, string, string, string][] = [
    ['✈️', '공항 픽업', '도착하실 때 무료', 'Traslado aeropuerto', 'Gratis a su llegada'],
    ['🧹', '청소·세탁', '월·화·목·금·토\n수·일은 쉬어요', 'Limpieza y lavandería', 'Lun·Mar·Jue·Vie·Sáb\nMié y Dom no'],
    ['📶', '초고속 Wi-Fi', '집마다 공유기', 'Wi-Fi rápido', 'Router en cada casa'],
    ['🔥', '바베큐장', '공용 공간·그릴', 'Área de asador', 'Espacio común'],
    ['🎉', '주말 바베큐 파티', '토요일 저녁', 'Carne asada', 'Sábado por la noche'],
    ['🛡', '안전한 단지', 'Almería 5단지 · 경비', 'Fraccionamiento seguro', 'Almería · vigilancia'],
];
const BIZ: [string, string, string, string, string][] = [
    ['🤝', '현지 업무 지원', '출장 일정·관공서 안내', 'Apoyo local', 'Trámites y agenda'],
    ['🛠', '장비 렌트·업체 연결', '공구·차량·현지 업체', 'Renta y proveedores', 'Equipo y contactos'],
    ['💱', '환전·귀국 선물', '대행해 드려요', 'Cambio y regalos', 'Lo hacemos por usted'],
    ['🗣', '통역·가이드', '요청 시 주선', 'Intérprete / guía', 'Bajo solicitud'],
];

const Tile: React.FC<{ src: string; label: string; className?: string }> = ({ src, label, className = '' }) => (
    <div className={`relative rounded-2xl overflow-hidden bg-gray-200 ${className}`}>
        <img src={IMG + src} alt={label} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
        <span className="absolute left-2 bottom-2 bg-white/95 rounded-full px-2.5 py-0.5 text-[11px] sm:text-xs font-bold text-gray-800 shadow-sm">{label}</span>
    </div>
);

export const ServicesView: React.FC<{ onClose: () => void; onReserve: (k: ReservationKind) => void }> = ({ onClose, onReserve }) => {
    const { lang } = useLang();
    const t = (ko: string, es: string) => (lang === 'es' ? es : ko);
    const meal = (k: 'breakfast' | 'dinner') => MEAL_INFO[k];

    return (
        <div className="min-h-full bg-gray-50 pb-28">
            <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6">
                <header className="flex items-start justify-between gap-3">
                    <div>
                        <p className="text-[11px] font-black tracking-[0.18em] text-rose-500">NEULBOM SERVICES</p>
                        <h2 className="text-2xl sm:text-3xl font-black text-gray-900">{t('늘봄에서 누리는 것들', 'Lo que ofrecemos')}</h2>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full text-gray-500 hover:bg-gray-100" aria-label={t('닫기', 'Cerrar')}><CloseIcon className="w-7 h-7" /></button>
                </header>

                {/* 사진 모자이크 */}
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 auto-rows-[120px] sm:auto-rows-[150px] lg:auto-rows-[170px] gap-2 sm:gap-3">
                    <div className="relative col-span-2 row-span-2 rounded-2xl overflow-hidden bg-gray-300">
                        <img src={IMG + 'bbq.jpg'} alt={t('주말 바베큐 파티', 'Carne asada')} className="absolute inset-0 w-full h-full object-cover" />
                        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 bg-gradient-to-t from-black/75 to-transparent text-white">
                            <span className="text-[11px] font-bold bg-rose-500 rounded-full px-2 py-0.5">{t('매주 토요일', 'Cada sábado')}</span>
                            <p className="mt-1 text-xl sm:text-2xl font-bold">{t('주말 바베큐 파티', 'Carne asada del sábado')}</p>
                            <p className="text-sm opacity-90">{t('삼겹살·소고기 특식', 'Cerdo y res')} ${MEAL_INFO.special.price}</p>
                        </div>
                    </div>
                    <Tile src="buffet.jpg" label={`🍚 ${t('한식 뷔페', 'Buffet coreano')}`} />
                    <Tile src="pickup.jpg" label={`✈️ ${t('공항 픽업', 'Traslado')}`} />
                    <Tile src="room.jpg" label={`🧹 ${t('청소 주 5일', 'Limpieza 5 días')}`} />
                    <Tile src="grill.jpg" label={`🔥 ${t('바베큐장', 'Asador')}`} />
                </div>

                <div className="mt-4 sm:mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* 숙박에 포함 */}
                    <section className="md:col-span-2 rounded-2xl bg-white ring-1 ring-black/5 p-4">
                        <p className="text-[11px] font-black tracking-wider text-emerald-600">INCLUDED</p>
                        <p className="font-bold text-gray-900">{t('숙박에 모두 포함', 'Incluido en su estancia')}</p>
                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {INCLUDED.map(([i, ko, sko, es, ses]) => (
                                <div key={ko} className="rounded-xl bg-emerald-50 px-3 py-2">
                                    <p className="text-sm font-bold text-gray-900">{i} {t(ko, es)}</p>
                                    <p className="text-[11px] text-gray-500 whitespace-pre-line">{t(sko, ses)}</p>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* 늘봄 식당 */}
                    <section className="rounded-2xl bg-white ring-1 ring-black/5 overflow-hidden flex flex-col">
                        <div className="h-24 relative shrink-0">
                            <img src={IMG + 'restaurant.jpg'} alt="" className="absolute inset-0 w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40" />
                            <p className="absolute left-4 bottom-2 text-white font-bold">🍚 {t('늘봄 식당', 'Restaurante Neulbom')}</p>
                        </div>
                        <div className="p-4 space-y-1.5 text-sm flex-1 flex flex-col">
                            {(['breakfast', 'dinner'] as const).map(k => (
                                <div key={k} className="flex justify-between gap-2">
                                    <span><b>{t(meal(k).ko, meal(k).es)}</b> <span className="text-gray-500">{meal(k).time}</span></span>
                                    <b>${meal(k).price}</b>
                                </div>
                            ))}
                            <div className="flex justify-between rounded-lg bg-rose-50 text-rose-700 px-2 py-1">
                                <b>★ {t('토요일 특식', 'Especial sábado')}</b><b>${MEAL_INFO.special.price}</b>
                            </div>
                            <p className="text-[11px] text-gray-400">{t('일요일 석식은 20:00까지', 'Domingo: cena hasta 20:00')}</p>
                            <button onClick={() => onReserve('meal')} className="mt-auto pt-0 w-full h-11 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold">
                                🍚 {t('식사 예약하기', 'Reservar comida')}
                            </button>
                        </div>
                    </section>
                </div>

                {/* 출장자 도움 */}
                <section className="mt-3 rounded-2xl bg-white ring-1 ring-black/5 p-4">
                    <p className="text-[11px] font-black tracking-wider text-blue-600">BUSINESS</p>
                    <p className="font-bold text-gray-900">{t('출장자를 위한 도움', 'Para viajes de negocios')}</p>
                    <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                        {BIZ.map(([i, ko, sko, es, ses]) => (
                            <div key={ko} className="rounded-xl bg-blue-50 px-3 py-2">
                                <p className="text-sm font-bold text-gray-900">{i} {t(ko, es)}</p>
                                <p className="text-[11px] text-gray-500">{t(sko, ses)}</p>
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            <div className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none">
                <button onClick={onClose} className="pointer-events-auto bg-white/90 backdrop-blur-md text-gray-800 shadow-2xl border border-gray-200 rounded-full px-8 py-3 flex items-center gap-2 hover:bg-gray-50 active:scale-95 font-bold">
                    <CloseIcon className="w-6 h-6" />{t('닫기', 'Cerrar')}
                </button>
            </div>
        </div>
    );
};

export default ServicesView;
