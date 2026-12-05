
import React from 'react';
import type { PublicView, AdminView } from '../types';
import { InfoIcon, SparkleIcon, CheckCircleIcon, HomeIcon, ChartIcon, PhotoIcon, NewspaperIcon, MapPinIcon, CalendarIcon } from './icons';
import { useLang } from '../services/lang';

interface NavItemProps {
  label: string;
  icon: React.FC<{ className?: string }>;
  isActive: boolean;
  onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ label, icon: Icon, isActive, onClick }) => (
  <button
    onClick={onClick}
    className={`relative flex flex-col items-center justify-center w-full h-full text-center transition-colors duration-200 focus:outline-none pt-2 pb-1 ${
      isActive
        ? 'text-primary-600 bg-primary-50'
        : 'text-gray-600 hover:text-primary-600 hover:bg-gray-50'
    }`}
  >
    <div className="relative">
        <Icon className="w-6 h-6" />
    </div>
    <span className="text-[10px] sm:text-xs font-medium mt-1 whitespace-pre-line leading-tight">{label}</span>
  </button>
);

interface BottomNavProps {
    isAuthenticated: boolean;
    publicView: PublicView;
    setPublicView: (view: PublicView) => void;
    adminView: AdminView;
    setAdminView: (view: AdminView) => void;
    setActiveModal: (modal: string | null) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ isAuthenticated, publicView, setPublicView, adminView, setAdminView, setActiveModal }) => {
  const { lang } = useLang();
  const adminNavItems = [
    { id: 'home', label: '홈\n(Inicio)', icon: HomeIcon },
    { id: 'dashboard', label: '대시보드\n(Panel)', icon: ChartIcon },
    { id: 'gallery', label: '사진 관리\n(Galería)', icon: PhotoIcon },
  ];

  if (isAuthenticated) {
    return (
      <nav className="fixed bottom-0 left-0 right-0 h-16 bg-white shadow-[0_-2px_10px_rgba(0,0,0,0.05)] z-40 flex">
        {adminNavItems.map(item => (
          <NavItem
            key={item.id}
            label={item.label}
            icon={item.icon}
            isActive={adminView === item.id}
            onClick={() => setAdminView(item.id as AdminView)}
          />
        ))}
      </nav>
    );
  }

  // On the booking screen, do not show any bottom navigation.
  if (publicView === 'booking') {
    return null;
  }

  if (publicView === 'intro') {
      return (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-100 shadow-[0_-6px_20px_rgba(0,0,0,0.08)] rounded-t-2xl md:rounded-none px-2 pt-2 pb-safe">
            {/* 휴대폰: 메뉴 5칸 + 아래 예약 버튼 / 태블릿·PC: 한 줄(메뉴 왼쪽, 예약 버튼 오른쪽) */}
            <div className="w-full flex flex-col md:flex-row md:items-center gap-1.5 md:gap-4 md:px-4">
                <div className="grid grid-cols-5 gap-0.5 sm:gap-1 md:flex md:flex-1 md:min-w-0 md:justify-around lg:justify-center lg:gap-6">
                    {([
                        { key: 'info', ko: '기본 정보', es: 'Info', Icon: InfoIcon, tint: 'bg-sky-50 text-sky-600 group-hover:bg-sky-100' },
                        { key: 'directions', ko: '위치', es: 'Ubicación', Icon: MapPinIcon, tint: 'bg-rose-50 text-rose-500 group-hover:bg-rose-100' },
                        { key: 'services', ko: '서비스', es: 'Servicios', Icon: CheckCircleIcon, tint: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100' },
                        { key: 'recommendations', ko: '추천', es: 'Recomend.', Icon: SparkleIcon, tint: 'bg-amber-50 text-amber-500 group-hover:bg-amber-100' },
                        { key: 'headlines', ko: '뉴스', es: 'Noticias', Icon: NewspaperIcon, tint: 'bg-stone-200 text-stone-700 group-hover:bg-stone-300' },
                    ] as const).map(({ key, ko, es, Icon, tint }) => (
                        <button
                            key={key}
                            onClick={() => setActiveModal(key)}
                            className="group flex flex-col lg:flex-row items-center gap-0.5 sm:gap-1 lg:gap-2.5 py-0.5 sm:py-1 md:px-2 lg:py-2 lg:px-3 rounded-xl hover:bg-gray-50 active:scale-95 transition-all"
                        >
                            <span className={`w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-xl flex items-center justify-center transition-colors ${tint}`}>
                                <Icon className="w-5 h-5 lg:w-[22px] lg:h-[22px]" />
                            </span>
                            <span className="flex flex-col items-center lg:items-start leading-tight">
                                <span className="text-[11px] sm:text-xs lg:text-sm font-bold text-gray-700 whitespace-nowrap">{lang === 'es' ? es : ko}</span>
                                {lang === 'both' && <span className="text-[9px] sm:text-[10px] lg:text-[11px] text-gray-400 whitespace-nowrap">{es}</span>}
                            </span>
                        </button>
                    ))}
                </div>
                <button
                    onClick={() => setPublicView('booking')}
                    className="self-center lg:hidden w-full max-w-xs md:w-52 md:max-w-none h-10 sm:h-11 mb-0.5 md:mb-0 rounded-full bg-primary-600 text-white font-bold text-base shadow-md hover:bg-primary-700 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all duration-200 flex items-center justify-center gap-2 shrink-0"
                >
                    <CalendarIcon className="w-5 h-5" />
                    {lang === 'es' ? 'Reservar' : '예약하기'}{lang === 'both' && <span className="font-medium opacity-90">(Reservar)</span>}
                </button>
            </div>
        </nav>
      );
  }

  return null; // Fallback, should not be reached
};
