import React, { useState, useEffect, useMemo } from 'react';
import type {
    GalleryMediaItem, GalleryCategory, RecommendationItem, RecommendationCategory,
    RecommendationCategoryConfig, GalleryImage
} from '../types';
import { CalendarIcon, BuildingIcon, InfoIcon, CloseIcon, PaperAirplaneIcon, UserIcon, SparkleIcon, CameraIcon, ArrowLeftIcon, HomeModernIcon, BuildingStorefrontIcon, ArrowUpTrayIcon, ArrowDownTrayIcon, LinkIcon, FireIcon, ClockIcon, MapPinIcon, NavigationIcon, SunIcon, CloudIcon, CloudRainIcon, SnowIcon } from './icons';
import { Modal } from './Modal';
import { getWeatherInfo, type WeatherInfo } from '../services/weatherService';
import { NewsPaper } from './NewsHeadlines';
import { DesktopHome } from './DesktopHome';
import { ExchangeRates } from './ExchangeRates';
import { ComplexMap } from './ComplexMap';
import { useLang } from '../services/lang';
import { MyBookingStatus } from './MyBookingStatus';
import { getMyBookings } from '../services/myBookings';

const InfoWidget: React.FC = () => {
    const [weather, setWeather] = useState<WeatherInfo | null>(null);
    const [weatherFailed, setWeatherFailed] = useState(false);
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        let cancelled = false;
        const fetchWeather = async () => {
            const data = await getWeatherInfo();
            if (cancelled) return;
            if (data) {
                setWeather(data);
                setWeatherFailed(false);
            } else {
                setWeatherFailed(true);
            }
        };
        fetchWeather();
        // 화면을 켜 둔 채로 있어도 30분마다 날씨를 새로 받아옵니다.
        const weatherTimer = setInterval(fetchWeather, 30 * 60 * 1000);

        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => {
            cancelled = true;
            clearInterval(timer);
            clearInterval(weatherTimer);
        };
    }, []);

    const formatTime = (date: Date, timeZone: string) => {
        return new Intl.DateTimeFormat('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZone
        }).format(date);
    };

    const formatDate = (date: Date, timeZone: string) => {
        return new Intl.DateTimeFormat('ko-KR', {
            month: 'long',
            day: 'numeric',
            weekday: 'short',
            timeZone
        }).format(date);
    };

    const getWeatherIcon = (condition: string, className: string = "w-6 h-6") => {
        if (!condition) return <SunIcon className={`${className} text-yellow-400`} />;
        const c = condition.toLowerCase();
        if (c.includes('비') || c.includes('rain')) return <CloudRainIcon className={`${className} text-blue-300`} />;
        if (c.includes('눈') || c.includes('snow')) return <SnowIcon className={`${className} text-cyan-200`} />;
        if (c.includes('구름') || c.includes('흐림') || c.includes('안개') || c.includes('cloud') || c.includes('overcast')) return <CloudIcon className={`${className} text-gray-300`} />;
        if (c.includes('맑음') || c.includes('sun') || c.includes('clear')) return <SunIcon className={`${className} text-orange-400`} />;
        return <SunIcon className={`${className} text-yellow-400`} />;
    };

    return (
        <div className="w-full max-w-md md:max-w-2xl lg:max-w-3xl mx-auto mt-2 sm:mt-3 mb-1.5 sm:mb-2 animate-fade-in-up-fast px-1 sm:px-4">
            <div className="relative bg-black/40 backdrop-blur-xl rounded-2xl sm:rounded-3xl border border-white/10 shadow-2xl overflow-hidden">
                {/* Decorative gradients */}
                <div className="absolute -top-10 -left-10 w-24 h-24 bg-blue-500/20 rounded-full blur-3xl"></div>
                <div className="absolute -bottom-10 -right-10 w-24 h-24 bg-emerald-500/20 rounded-full blur-3xl"></div>

                <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center fit-pad py-2 sm:py-3 px-2 sm:px-4">

                    {/* Seoul Section */}
                    <a
                        href="https://www.google.com/search?q=%EC%84%9C%EC%9A%B8+%EB%82%A0%EC%94%A8"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-col items-center group cursor-pointer"
                    >
                        <div className="flex items-center gap-1.5 mb-0.5 sm:mb-1 opacity-80 group-hover:opacity-100 transition-opacity">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
                            <span className="text-[10px] font-bold tracking-widest text-blue-100 uppercase">Seoul</span>
                        </div>

                        <span className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tighter drop-shadow-lg tabular-nums leading-none mb-1">
                            {formatTime(currentTime, 'Asia/Seoul')}
                        </span>

                        {weather ? (
                            <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1 group-hover:scale-105 transition-transform duration-300">
                                {getWeatherIcon(weather.seoul.weather, "w-5 h-5 sm:w-6 sm:h-6")}
                                <span className="text-base sm:text-lg font-bold text-white">{weather.seoul.temp}°</span>
                            </div>
                        ) : weatherFailed ? (
                            <span className="text-sm text-gray-300 mb-1">날씨 보기 ›</span>
                        ) : (
                            <div className="h-6 w-16 bg-white/10 rounded-lg animate-pulse mt-1 mb-1"></div>
                        )}

                        <div className="fit-hide px-2 py-px sm:py-0.5 bg-white/10 rounded-md border border-white/5 backdrop-blur-sm">
                            <span className="text-[10px] text-gray-200 font-medium tracking-tight">
                                {formatDate(currentTime, 'Asia/Seoul')}
                            </span>
                        </div>
                    </a>

                    {/* Divider */}
                    <div className="h-12 sm:h-14 w-px bg-gradient-to-b from-transparent via-white/20 to-transparent mx-2"></div>

                    {/* Monterrey Section */}
                    <a
                        href="https://www.google.com/search?q=Monterrey+weather"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-col items-center group cursor-pointer"
                    >
                        <div className="flex items-center gap-1.5 mb-0.5 sm:mb-1 opacity-80 group-hover:opacity-100 transition-opacity">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            <span className="text-[10px] font-bold tracking-widest text-emerald-100 uppercase">Monterrey</span>
                        </div>

                        <span className="text-2xl sm:text-[26px] font-extrabold text-white tracking-tighter drop-shadow-lg tabular-nums leading-none mb-1">
                            {formatTime(currentTime, 'America/Monterrey')}
                        </span>

                        {weather ? (
                            <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1 group-hover:scale-105 transition-transform duration-300">
                                {getWeatherIcon(weather.monterrey.weather, "w-5 h-5 sm:w-6 sm:h-6")}
                                <span className="text-base sm:text-lg font-bold text-white">{weather.monterrey.temp}°</span>
                            </div>
                        ) : weatherFailed ? (
                            <span className="text-sm text-gray-300 mb-1">날씨 보기 ›</span>
                        ) : (
                            <div className="h-6 w-16 bg-white/10 rounded-lg animate-pulse mt-1 mb-1"></div>
                        )}

                        <div className="fit-hide px-2 py-px sm:py-0.5 bg-white/10 rounded-md border border-white/5 backdrop-blur-sm">
                            <span className="text-[10px] text-gray-200 font-medium tracking-tight">
                                {formatDate(currentTime, 'America/Monterrey')}
                            </span>
                        </div>
                    </a>
                </div>
            </div>
        </div>
    );
};

const CompactServiceCard: React.FC<{
    className?: string;
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    items: string[];
    colorTheme: 'emerald' | 'amber' | 'blue';
    delay?: string;
}> = ({ className, icon, title, subtitle, items, colorTheme, delay }) => {
    const themeStyles = {
        emerald: {
            border: 'border-emerald-100',
            bgIcon: 'bg-emerald-50',
            textIcon: 'text-emerald-600',
            textTitle: 'text-emerald-900',
            textSub: 'text-emerald-600/70',
            bullet: 'bg-emerald-400'
        },
        amber: {
            border: 'border-amber-100',
            bgIcon: 'bg-amber-50',
            textIcon: 'text-amber-600',
            textTitle: 'text-amber-900',
            textSub: 'text-amber-600/70',
            bullet: 'bg-amber-400'
        },
        blue: {
            border: 'border-blue-100',
            bgIcon: 'bg-blue-50',
            textIcon: 'text-blue-600',
            textTitle: 'text-blue-900',
            textSub: 'text-blue-600/70',
            bullet: 'bg-blue-400'
        }
    };

    const theme = themeStyles[colorTheme];

    return (
        <div
            className={`bg-white rounded-2xl shadow-sm border ${theme.border} p-5 flex flex-col animate-fade-in-up-delay hover:shadow-md transition-shadow ${className}`}
            style={{ animationDelay: delay }}
        >
            <div className="flex items-center gap-3 mb-4">
                <div className={`p-2.5 rounded-xl ${theme.bgIcon} ${theme.textIcon}`}>
                    <div className="w-6 h-6 child-svg-full">
                        {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: 'w-full h-full' })}
                    </div>
                </div>
                <div>
                    <h3 className={`font-bold text-lg leading-tight ${theme.textTitle}`}>{title}</h3>
                    <p className={`text-xs font-medium uppercase tracking-wider ${theme.textSub}`}>{subtitle}</p>
                </div>
            </div>
            <ul className="space-y-2 flex-1">
                {items.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-gray-600 leading-snug">
                        <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${theme.bullet}`} />
                        <span>{item}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
};

const RecommendationCard: React.FC<{ item: RecommendationItem }> = ({ item }) => (
    <a
        href={item.mapUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col hover:shadow-md transition-shadow cursor-pointer group"
    >
        <div className="h-40 bg-gray-100 relative overflow-hidden">
            <img
                src={item.imageUrl}
                alt={item.name}
                className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 ${item.imagePosition || 'object-center'}`}
                onError={(e) => (e.currentTarget.src = 'https://via.placeholder.com/300?text=No+Image')}
            />
            <span className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded backdrop-blur-sm z-10">
                {item.category}
            </span>
        </div>
        <div className="p-4 flex-1 flex flex-col">
            <h3 className="font-bold text-lg text-gray-800 mb-1 group-hover:text-primary-600 transition-colors">{item.name}</h3>
            <p className="text-sm text-gray-600 line-clamp-2 mb-3 flex-1">{item.description}</p>
            <div className="text-xs text-blue-600 flex items-center gap-1 mt-auto font-medium">
                <LinkIcon className="w-3 h-3" /> 지도 보기
            </div>
        </div>
    </a>
);

interface IntroductionProps {
    activeModal: string | null;
    setActiveModal: (modal: string | null) => void;
    galleryMedia: GalleryMediaItem[];
    recommendations: RecommendationItem[];
    categoryConfigs: RecommendationCategoryConfig[];
    visitorCount: number;
    registerBackHandler?: (handler: () => boolean) => void;
    unregisterBackHandler?: () => void;
    /** 손님 화면: PC에서 1:1 문의 아래 예약하기 버튼 */
    onBook?: () => void;
}

export const Introduction: React.FC<IntroductionProps> = ({
    activeModal,
    setActiveModal,
    galleryMedia,
    recommendations,
    categoryConfigs = [],
    visitorCount = 0,
    registerBackHandler,
    unregisterBackHandler,
    onBook
}) => {
    const [kakaoIdCopied, setKakaoIdCopied] = useState(false);
    const { lang, t, bi } = useLang();
    const [isMyBookingOpen, setIsMyBookingOpen] = useState(false);
    const [hasMyBookings, setHasMyBookings] = useState(() => getMyBookings().length > 0);
    useEffect(() => {
        const h = () => setHasMyBookings(getMyBookings().length > 0);
        window.addEventListener('neulbom:my-bookings', h);
        return () => window.removeEventListener('neulbom:my-bookings', h);
    }, []);
    const [selectedMediaIndex, setSelectedMediaIndex] = useState<number | null>(null);
    const [isGalleryOpen, setIsGalleryOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<GalleryCategory | null>(null);
    const [isLocationOpen, setIsLocationOpen] = useState(false); // 소개 > 게스트 하우스 위치
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
    const [isIOS, setIsIOS] = useState(false);
    const [isStandalone, setIsStandalone] = useState(false);

    // State for Recommendations Category Navigation
    const [selectedRecCategory, setSelectedRecCategory] = useState<RecommendationCategory | null>(null);

    // PWA Install Logic
    useEffect(() => {
        // Detect Standalone
        const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
        setIsStandalone(isStandaloneMode);

        // Detect iOS
        const userAgent = window.navigator.userAgent.toLowerCase();
        const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
        setIsIOS(isIosDevice);

        const handleBeforeInstallPrompt = (e: any) => {
            e.preventDefault();
            setDeferredPrompt(e);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        };
    }, []);

    const handleInstallClick = async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            setDeferredPrompt(null);
        }
    };

    // Reset Rec Category when modal closes
    useEffect(() => {
        if (activeModal !== 'recommendations') {
            setSelectedRecCategory(null);
        }
    }, [activeModal]);

    // Handle Back Button for Gallery Modal and Recommendations Internal Navigation
    useEffect(() => {
        const isRecSubPage = activeModal === 'recommendations' && selectedRecCategory !== null;
        const isNewsModalOpen = activeModal === 'headlines';

        if ((isGalleryOpen || isRecSubPage || isNewsModalOpen) && registerBackHandler) {
            registerBackHandler(() => {
                // 1. Gallery Lightbox (Deepest)
                if (selectedMediaIndex !== null) {
                    setSelectedMediaIndex(null);
                    return true;
                }
                // 2. Gallery Category / 위치 화면
                if (isLocationOpen) {
                    setIsLocationOpen(false);
                    return true;
                }
                if (selectedCategory !== null) {
                    setSelectedCategory(null);
                    return true;
                }
                // 3. Gallery Modal itself (Local state)
                if (isGalleryOpen) {
                    setIsGalleryOpen(false);
                    return true;
                }
                // 4. Recommendations Category (Deep inside modal)
                if (isRecSubPage) {
                    setSelectedRecCategory(null);
                    return true;
                }
                // 5. News Modal
                if (isNewsModalOpen) {
                    setActiveModal(null);
                    return true;
                }
                return false;
            });
        } else if (unregisterBackHandler) {
            unregisterBackHandler();
        }
    }, [isGalleryOpen, selectedCategory, isLocationOpen, selectedMediaIndex, activeModal, selectedRecCategory, registerBackHandler, unregisterBackHandler]);

    const visibleMedia = galleryMedia.filter(m => m.isVisible !== false);

    const handleCopyKakaoId = () => {
        if (kakaoIdCopied) return;
        const text = 'dongkeun1';

        const copyViaFallback = () => {
             const textArea = document.createElement("textarea");
             textArea.value = text;
             textArea.style.position = "fixed";
             textArea.style.left = "-9999px";
             textArea.style.top = "0";
             document.body.appendChild(textArea);
             textArea.focus();
             textArea.select();
             try {
                 document.execCommand('copy');
                 setKakaoIdCopied(true);
                 setTimeout(() => setKakaoIdCopied(false), 3000);
             } catch (err) {
                 console.error('Fallback copy failed', err);
             }
             document.body.removeChild(textArea);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
             navigator.clipboard.writeText(text).then(() => {
                setKakaoIdCopied(true);
                setTimeout(() => setKakaoIdCopied(false), 3000);
            }).catch(err => {
                console.warn('Clipboard API failed, trying fallback', err);
                copyViaFallback();
            });
        } else {
            copyViaFallback();
        }
    };

    const handleOpenGallery = () => {
        setSelectedCategory(null);
        setIsLocationOpen(false);
        setIsGalleryOpen(true);
    };

    const handleCloseGallery = () => {
        if (isLocationOpen) {
            setIsLocationOpen(false);
        } else if (selectedCategory !== null) {
            setSelectedCategory(null);
        } else {
            setIsGalleryOpen(false);
            setSelectedCategory(null);
        }
    };

    const handleRecModalClose = () => {
        setActiveModal(null);
        setSelectedRecCategory(null);
    };

    const filteredMedia = visibleMedia.filter(m => selectedCategory === null || m.category === selectedCategory);

    const openLightbox = (index: number) => {
        const originalIndex = visibleMedia.findIndex(item => item.id === filteredMedia[index].id);
        if (originalIndex !== -1 && visibleMedia[originalIndex].type === 'image') {
            setSelectedMediaIndex(originalIndex);
        }
    };

    const closeLightbox = () => setSelectedMediaIndex(null);

    const nextMedia = () => {
        if (selectedMediaIndex === null) return;
        const currentCategoryImages = visibleMedia.filter(m => m.type === 'image' && m.category === selectedCategory);
        const currentIndexInCategory = currentCategoryImages.findIndex(m => m.id === visibleMedia[selectedMediaIndex].id);

        if (currentIndexInCategory !== -1) {
            const nextItemInCategory = currentCategoryImages[(currentIndexInCategory + 1) % currentCategoryImages.length];
            const nextOverallIndex = visibleMedia.findIndex(m => m.id === nextItemInCategory.id);
            setSelectedMediaIndex(nextOverallIndex);
        }
    };

    const prevMedia = () => {
        if (selectedMediaIndex === null) return;
        const currentCategoryImages = visibleMedia.filter(m => m.type === 'image' && m.category === selectedCategory);
        const currentIndexInCategory = currentCategoryImages.findIndex(m => m.id === visibleMedia[selectedMediaIndex].id);

        if (currentIndexInCategory !== -1) {
            const prevItemInCategory = currentCategoryImages[(currentIndexInCategory - 1 + currentCategoryImages.length) % currentCategoryImages.length];
            const prevOverallIndex = visibleMedia.findIndex(m => m.id === prevItemInCategory.id);
            setSelectedMediaIndex(prevOverallIndex);
        }
    };


    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (selectedMediaIndex === null) return;
            if (e.key === 'Escape') closeLightbox();
            if (e.key === 'ArrowRight') nextMedia();
            if (e.key === 'ArrowLeft') prevMedia();
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedMediaIndex, visibleMedia, selectedCategory]);

    // Category metadata for Recommendations
    const recCategories: {
        id: RecommendationCategory;
        title: string;
        sub: string;
        icon: React.FC<{ className?: string }>;
        color: string;
        image: string;
    }[] = useMemo(() => {
        const defaults = [
            {
                id: 'korean' as RecommendationCategory,
                title: '한인 편의시설 & 맛집',
                sub: 'Comida Coreana',
                icon: HomeModernIcon,
                color: 'text-rose-600',
                image: 'https://images.unsplash.com/photo-1580651315530-69c8e0026377?q=80&w=1200&auto=format&fit=crop'
            },
            {
                id: 'food' as RecommendationCategory,
                title: '로컬 맛집 탐방',
                sub: 'Restaurantes Locales',
                icon: FireIcon,
                color: 'text-orange-600',
                image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=1200&auto=format&fit=crop'
            },
            {
                id: 'shopping' as RecommendationCategory,
                title: '쇼핑 및 여가',
                sub: 'Compras',
                icon: BuildingStorefrontIcon,
                color: 'text-purple-600',
                image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?q=80&w=1200&auto=format&fit=crop'
            },
            {
                id: 'tour' as RecommendationCategory,
                title: '관광 명소',
                sub: 'Turismo',
                icon: CameraIcon,
                color: 'text-green-600',
                image: 'https://plus.unsplash.com/premium_photo-1697729600773-5b03d9703666?q=80&w=1200&auto=format&fit=crop'
            }
        ];

        if (!categoryConfigs || categoryConfigs.length === 0) return defaults;

        return defaults.map(def => {
            const config = categoryConfigs.find(c => c.id === def.id);
            if (config) {
                return {
                    ...def,
                    title: config.title || def.title,
                    sub: config.sub || def.sub,
                    image: config.imageUrl || def.image,
                };
            }
            return def;
        });
    }, [categoryConfigs]);

    // Destinations for Navigation Dashboard
    const destinations = [
        { name: '몬테레이 국제공항', sub: 'Aeropuerto Internacional (MTY)', time: '15~20분', type: 'airport', query: 'Aeropuerto Internacional de Monterrey' },
        { name: '기아 자동차 멕시코', sub: 'Kia Motors Mexico', time: '25~35분', type: 'industry', query: 'Av. Kia 777, 66679 Kía Motors, N.L.', isRealTime: true },
        { name: '몬테레이 센트로', sub: 'Macroplaza (Centro)', time: '30~40분', type: 'downtown', query: 'Macroplaza Monterrey' },
        { name: '아포다카 산업단지', sub: 'Parque Industrial Apodaca', time: '15~20분', type: 'industry', query: 'Parque Industrial Apodaca' },
        { name: '현대 모비스', sub: 'Hyundai Mobis', time: '20~30분', type: 'industry', query: 'Hyundai Mobis Mexico', isRealTime: true },
        { name: '페스케리아 공단', sub: 'Pesquería Industrial', time: '25~35분', type: 'industry', query: 'Kia Motors Avenue, 66679 N.L.', isRealTime: true }
    ];

    const getIconForType = (type: string) => {
        switch(type) {
            case 'airport': return <PaperAirplaneIcon className="w-6 h-6 text-blue-500" />;
            case 'downtown': return <BuildingIcon className="w-6 h-6 text-purple-500" />;
            case 'industry': return <BuildingStorefrontIcon className="w-6 h-6 text-orange-500" />;
            default: return <MapPinIcon className="w-6 h-6 text-red-500" />;
        }
    };

    const handleNavigation = (query: string) => {
        // Use user's current location or guesthouse location as origin if possible,
        // but broadly search for directions TO the destination.
        // Origin hardcoded to Guesthouse area for better context if they are there.
        const origin = "Av. Almería 302, Almería, 66626 Cdad. Apodaca, N.L.";
        const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(query)}&travelmode=driving`;
        window.open(url, '_blank');
    };

    return (
        <div
            className="relative w-full h-full bg-black lg:bg-[#F3F5F2] overflow-hidden lg:overflow-visible"
        >
            <div
                className="fixed inset-0 bg-cover bg-center animate-zoom-in-bg lg:hidden"
                style={{ backgroundImage: "url('https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?q=80&w=2070&auto=format&fit=crop')" }}
            />
            <div className="fixed inset-0 bg-black/40 lg:hidden" />

            <style>
                {`
                    @keyframes tracking-in-expand {
                        0% {
                            letter-spacing: -0.5em;
                            opacity: 0;
                        }
                        40% {
                            opacity: 0.6;
                        }
                        100% {
                            opacity: 1;
                        }
                    }
                     @keyframes fade-in-up {
                        0% { opacity: 0; transform: translateY(20px); }
                        100% { opacity: 1; transform: translateY(0); }
                    }
                     @keyframes zoom-in-bg {
                        0% { transform: scale(1); }
                        100% { transform: scale(1.05); }
                    }
                    .animate-tracking-in {
                        animation: tracking-in-expand 0.8s cubic-bezier(0.215, 0.610, 0.355, 1.000) both;
                    }
                     .animate-fade-in-up-delay {
                        animation: fade-in-up 0.8s ease-out 0.5s both;
                        animation-fill-mode: forwards;
                     }
                    .animate-zoom-in-bg {
                        animation: zoom-in-bg 20s infinite alternate ease-in-out;
                    }
                    /* Custom Scrollbar for modal content */
                    .custom-scrollbar::-webkit-scrollbar {
                        width: 4px;
                        height: 4px;
                    }
                    .custom-scrollbar::-webkit-scrollbar-track {
                        background: rgba(0,0,0,0.05);
                    }
                    .custom-scrollbar::-webkit-scrollbar-thumb {
                        background: rgba(0,0,0,0.1);
                        border-radius: 2px;
                    }
                    /* Hide scrollbar for recommendation modal content */
                    .no-scrollbar::-webkit-scrollbar {
                        display: none;
                    }
                    .no-scrollbar {
                        -ms-overflow-style: none;
                        scrollbar-width: none;
                    }
                    @keyframes fade-in-up-fast {
                        0% { opacity: 0; transform: translateY(20px); }
                        100% { opacity: 1; transform: translateY(0); }
                    }
                    .animate-fade-in-up-fast { animation: fade-in-up-fast 0.3s ease-out both; }
                `}
            </style>

            {/* PC(1024px 이상): 대시보드형 첫 화면 */}
            <DesktopHome
                galleryMedia={galleryMedia}
                recommendations={recommendations}
                visitorCount={visitorCount}
                hasMyBookings={hasMyBookings}
                onOpenModal={(key) => setActiveModal(key)}
                onOpenGallery={handleOpenGallery}
                onOpenRecommendations={(c) => { setActiveModal('recommendations'); setSelectedRecCategory(c); }}
                onOpenMyBooking={() => setIsMyBookingOpen(true)}
                onBook={onBook}
            />

            {/* 휴대폰·태블릿: 기존 첫 화면 */}
            <div className="relative z-10 h-full flex lg:hidden flex-col items-center justify-end text-white px-3 pt-2 pb-[136px] sm:p-4 sm:pb-48 md:pb-24">
                <header className="text-center mb-1 sm:mb-2 flex flex-col items-center">
                    <h1
                        className="font-pen animate-tracking-in"
                        style={{ textShadow: '2px 2px 8px rgba(0, 0, 0, 0.7)' }}
                    >
                        <span className="fit-t1 block text-[32px] leading-tight sm:text-5xl md:text-6xl">봄처럼 따뜻한 쉼,</span>
                        <span className="fit-t2 block text-[52px] leading-none sm:text-7xl sm:mt-1">늘봄</span>
                    </h1>
                     <p className="fit-tight text-sm sm:text-xl md:text-2xl font-sans text-gray-200 mt-1 sm:mt-3 animate-fade-in-up-delay" style={{animationDelay: '0.5s, 0.5s'}}>
                        in Monterrey
                    </p>

                    <div className="fit-tight mt-1.5 sm:mt-4 px-3 py-1 sm:px-4 sm:py-1.5 bg-black/30 backdrop-blur-sm rounded-full border border-white/20 flex items-center gap-2 animate-fade-in-up-delay" style={{animationDelay: '0.6s'}}>
                         <UserIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white/80" />
                         <span className="text-[11px] sm:text-sm font-medium text-white/90">
                             누적 방문자: {visitorCount.toLocaleString()}명
                         </span>
                    </div>
                </header>

                <InfoWidget />

                <ExchangeRates />

                <div className="mt-1 sm:mt-4 w-full max-w-md md:max-w-2xl lg:max-w-3xl px-1 sm:px-0 lg:grid lg:grid-cols-3 lg:gap-3 animate-fade-in-up-delay" style={{animationDelay: '0.8s'}}>
                     <button
                        onClick={handleOpenGallery}
                        className="fit-btn w-full h-11 sm:h-14 lg:h-12 rounded-xl bg-white/20 backdrop-blur-sm text-white font-bold text-base sm:text-lg lg:text-[15px] shadow-lg hover:bg-white/30 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-black/50 focus:ring-white transition-all duration-200 flex items-center justify-center gap-2"
                    >
                        <CameraIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                        <span>{lang === 'es' ? 'Nuestra casa' : '게스트 하우스 소개'} {lang === 'both' && <span className="lg:hidden">(Introducción)</span>}</span>
                    </button>

                    <a
                        href="https://open.kakao.com/o/g6Ay0C4h"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fit-btn mt-2 sm:mt-3 lg:mt-0 w-full h-11 sm:h-14 lg:h-12 rounded-xl bg-[#FAE100] text-[#371D1E] font-bold text-base sm:text-lg lg:text-[15px] shadow-lg hover:bg-[#E6CF00] transition-all duration-200 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-black/50 focus:ring-[#FAE100]"
                    >
                        <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 fill-current">
                            <path d="M12 3C7.58 3 4 6.13 4 10C4 12.38 5.5 14.5 7.79 15.7L7 18.5L9.75 16.67C10.47 16.87 11.22 17 12 17C16.42 17 20 13.87 20 10C20 6.13 16.42 3 12 3Z" />
                        </svg>
                        <span>{t('1:1 문의', 'Chat')}</span>
                    </a>

                    {onBook && (
                        // PC에서만: 1:1 문의 바로 아래 예약하기 (휴대폰·태블릿은 하단 고정바에 있음)
                        <button
                            onClick={onBook}
                            className="fit-btn hidden lg:flex lg:mt-0 w-full h-12 rounded-xl bg-primary-600 text-white font-bold text-[15px] shadow-lg hover:bg-primary-700 active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-black/50 focus:ring-primary-500 transition-all duration-200 items-center justify-center gap-2"
                        >
                            <CalendarIcon className="w-5 h-5" />
                            <span>{lang === 'es' ? 'Reservar' : '예약하기'} {lang === 'both' && <span className="font-medium opacity-90">(Reservar)</span>}</span>
                        </button>
                    )}

                    {hasMyBookings && (
                        // 이 기기에서 예약을 신청한 손님에게만: 내 예약 상태 확인
                        <button
                            onClick={() => setIsMyBookingOpen(true)}
                            className="mt-2 sm:mt-3 lg:col-span-3 lg:mt-1 mx-auto w-auto px-5 h-9 sm:h-10 rounded-full bg-white/90 text-gray-900 font-bold text-sm shadow-md hover:bg-white active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                        >
                            <CalendarIcon className="w-4 h-4 text-primary-600" />
                            {t('내 예약 확인', 'Mi reserva')}
                        </button>
                    )}

                    {deferredPrompt && (
                        <button
                            onClick={handleInstallClick}
                            className="mt-2 sm:mt-3 lg:col-span-3 lg:mt-1 mx-auto w-auto px-5 sm:px-7 whitespace-nowrap h-9 sm:h-11 rounded-full bg-primary-600 text-white font-bold text-sm sm:text-base shadow-md hover:bg-primary-700 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-black/50 focus:ring-primary-500 transition-all duration-200 flex items-center justify-center gap-2"
                        >
                            <ArrowDownTrayIcon className="w-5 h-5" />
                            <span>{lang === 'es' ? 'Instalar App' : '앱 설치하기'} {lang === 'both' && <span className="font-medium opacity-90">(Instalar App)</span>}</span>
                        </button>
                    )}

                    {isIOS && !isStandalone && (
                        <div className="mt-2 sm:mt-3 lg:col-span-3 lg:mt-0 px-3 py-1.5 sm:p-3 bg-black/40 backdrop-blur-sm rounded-xl border border-white/20 text-white text-sm text-center">
                            <p className="hidden sm:block font-bold mb-1 text-primary-300">아이폰 앱 설치 (iPhone)</p>
                            <p className="text-[11px] sm:text-xs text-gray-200 leading-snug sm:leading-relaxed">
                                사파리(Safari) 하단 <span className="inline-block bg-white/20 p-0.5 rounded"><ArrowUpTrayIcon className="w-3 h-3 inline"/></span> 공유 버튼 누른 후<br/>
                                <span className="font-bold">'홈 화면에 추가'</span>를 선택하세요.
                            </p>
                        </div>
                    )}
                </div>

            </div>

            <MyBookingStatus isOpen={isMyBookingOpen} onClose={() => setIsMyBookingOpen(false)} />

            {/* Modals remain unchanged ... */}
            <Modal isOpen={activeModal === 'info'} onClose={() => setActiveModal(null)} title="기본 정보 (Información Básica)">
                <ul className="space-y-3 text-gray-700">
                    <li className="flex items-start">
                        <strong className="w-32 font-semibold shrink-0">▷ 주소 (Dirección):</strong>
                        <span>Av. Almería 302, Almería, 66626 Cdad. Apodaca, N.L., 멕시코</span>
                    </li>
                    <li className="flex items-start">
                        <strong className="w-32 font-semibold shrink-0">▷ TEL (Teléfono):</strong>
                        <span><a href="tel:+528132330975" className="text-primary-600 hover:underline">+52 813 233 0975</a></span>
                    </li>
                    <li className="flex items-start">
                        <strong className="w-32 font-semibold shrink-0">▷ E-Mail:</strong>
                        <span><a href="mailto:srdongkeun@gmail.com" className="text-primary-600 hover:underline">srdongkeun@gmail.com</a></span>
                    </li>
                    <li className="flex items-center">
                        <strong className="w-32 font-semibold shrink-0">▷ Kakao Talk:</strong>
                        <div
                            onClick={handleCopyKakaoId}
                            className="relative cursor-pointer group flex items-center gap-2"
                            title="클릭하여 아이디 복사"
                        >
                            <span className="text-primary-600 group-hover:underline">dongkeun1</span>
                             {kakaoIdCopied && (
                                <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-max px-3 py-1.5 text-xs font-medium text-white bg-gray-800 rounded-lg shadow-lg opacity-100 transition-opacity duration-300 z-50">
                                    ID 복사 완료 (Copiado)
                                    <div className="absolute bottom-full left-1/2 w-0 h-0 -translate-x-1/2 border-4 border-transparent border-b-gray-800"></div>
                                </div>
                            )}
                        </div>
                        <a
                            href="https://open.kakao.com/o/g6Ay0C4h"
                            onClick={(e) => {
                                e.preventDefault();
                                window.open(`https://open.kakao.com/o/g6Ay0C4h?ts=${Date.now()}`, '_blank');
                            }}
                            className="ml-2 text-xs bg-[#FAE100] text-[#371D1E] px-2 py-1 rounded font-bold hover:bg-[#E6CF00] transition-colors flex items-center gap-1"
                        >
                            채팅하기
                        </a>
                    </li>
                </ul>
            </Modal>

            {/* Other Modals... */}
            {/* ... keeping other modals unchanged as they use Portal/Overlay and don't affect main page scroll ... */}
            <Modal isOpen={activeModal === 'directions'} onClose={() => setActiveModal(null)} title="교통 및 위치 정보 (Ubicación)" size="fullscreen" hideHeader={true}>
                 <div className="flex flex-col h-full bg-gray-50">
                    <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-gray-200 px-4 py-3 shadow-sm shrink-0 flex items-center justify-between">
                         <div className="flex items-center gap-3">
                             <div>
                                 <h2 className="text-lg md:text-xl font-bold text-gray-900 tracking-tight leading-snug">
                                     교통 및 위치 정보
                                 </h2>
                                 <p className="text-gray-500 text-xs md:text-sm font-light">
                                     Centro de Información de Tráfico y Ubicación
                                 </p>
                             </div>
                         </div>
                         <button
                            onClick={() => setActiveModal(null)}
                            className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100 -mr-2"
                            aria-label="닫기"
                         >
                            <CloseIcon className="w-6 h-6" />
                         </button>
                    </div>
                    <div className="flex-1 overflow-y-auto w-full pb-24">
                        <div className="w-full h-64 md:h-80 relative shadow-md">
                            <iframe
                                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3593.491325603837!2d-100.1436329!3d25.754897999999998!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8662956b90757879%3A0x6b8f36894c9f132a!2sAv.%20Almer%C3%ADa%20302%2C%20Almer%C3%ADa%2C%2066626%20Cdad.%20Apodaca%2C%20N.L.%2C%20Mexico!5e0!3m2!1sko!2skr"
                                className="w-full h-full"
                                style={{ border: 0 }}
                                allowFullScreen={true}
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                title="늘봄 게스트하우스 위치"
                            ></iframe>
                        </div>
                        <div className="p-3 md:p-4 w-full">
                            <div className="mb-6 text-center">
                                <h3 className="text-xl font-bold text-gray-800">어디로 가시나요? (¿A dónde vas?)</h3>
                                <p className="text-gray-500 text-sm mt-1">목적지를 선택하면 실시간 최적 경로를 안내합니다.</p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {destinations.map((dest, idx) => (
                                    <div key={idx} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex flex-col hover:shadow-md transition-shadow">
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2.5 bg-gray-50 rounded-lg">
                                                    {getIconForType(dest.type)}
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-gray-800 text-lg leading-none">{dest.name}</h4>
                                                    <p className="text-xs text-gray-500 mt-1 font-medium">{dest.sub}</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className="block text-xs text-gray-400 font-medium">예상 소요</span>
                                                <div className="flex items-center justify-end gap-1">
                                                    {(dest as any).isRealTime && <span className="relative flex h-2 w-2">
                                                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                                      <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                                                    </span>}
                                                    <span className={`block font-bold text-sm ${(dest as any).isRealTime ? 'text-green-600' : 'text-gray-800'}`}>{dest.time}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleNavigation(dest.query)}
                                            className="w-full mt-auto bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 active:scale-95"
                                        >
                                            <NavigationIcon className="w-5 h-5" />
                                            <span>실시간 길찾기 (Navegación)</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-8 bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-start gap-3">
                                <InfoIcon className="w-6 h-6 text-blue-600 shrink-0 mt-0.5" />
                                <div className="text-sm text-blue-800">
                                    <p className="font-bold mb-1">교통 정보 팁 (Consejo de Tráfico)</p>
                                    <p>몬테레이는 출퇴근 시간(07:00~09:00, 17:00~19:00)에 교통 체증이 심할 수 있습니다. 공항 이동 시 최소 30분 정도 여유를 두고 출발하시는 것을 권장합니다.</p>
                                    <p className="mt-1 text-xs text-blue-600/80">
                                        * 녹색 점(●)이 표시된 곳은 실시간 교통 상황에 따라 소요 시간이 변동될 수 있습니다.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                 </div>
            </Modal>

            <Modal isOpen={activeModal === 'recommendations'} onClose={handleRecModalClose} title={bi('주변 추천 (Recomendaciones)')} size="fullscreen" hideHeader={true}>
                <div className="flex flex-col h-full bg-gray-50">
                    <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-gray-200 px-4 py-3 shadow-sm shrink-0 flex items-center justify-between">
                         <div className="flex items-center gap-3">
                             {selectedRecCategory && (
                                <button
                                    onClick={() => setSelectedRecCategory(null)}
                                    className="p-1 rounded-full hover:bg-gray-100 text-gray-600"
                                >
                                    <ArrowLeftIcon className="w-6 h-6" />
                                </button>
                             )}
                             <div>
                                 <h2 className="text-lg md:text-xl font-bold text-gray-900 tracking-tight leading-snug">
                                     {selectedRecCategory
                                        ? recCategories.find(c => c.id === selectedRecCategory)?.title
                                        : 'Explore Monterrey'
                                     }
                                 </h2>
                                 <p className="text-gray-500 text-xs md:text-sm font-light">
                                     {selectedRecCategory
                                        ? recCategories.find(c => c.id === selectedRecCategory)?.sub
                                        : '몬테레이의 맛과 멋, 그리고 편리함을 담았습니다.'
                                     }
                                 </p>
                             </div>
                         </div>
                         <button
                            onClick={handleRecModalClose}
                            className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100 -mr-2"
                            aria-label="닫기"
                         >
                            <CloseIcon className="w-6 h-6" />
                         </button>
                    </div>
                    <div className={`flex-1 overflow-y-auto px-2 py-3 md:p-4 w-full no-scrollbar ${!selectedRecCategory ? 'pb-24' : ''}`}>
                        {!selectedRecCategory ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-full content-start p-1">
                                {recCategories.map((cat) => (
                                    <button
                                        key={cat.id}
                                        onClick={() => setSelectedRecCategory(cat.id)}
                                        className="group relative w-full h-48 md:h-64 rounded-3xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-500 text-left"
                                    >
                                        <div className="absolute inset-0">
                                            <img
                                                src={cat.image}
                                                alt={cat.title}
                                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                                        </div>
                                        <div className="absolute bottom-0 left-0 p-6 w-full">
                                            <div className="mb-3 p-3 rounded-2xl bg-white/20 backdrop-blur-md w-fit text-white ring-1 ring-white/30">
                                                <cat.icon className="w-6 h-6" />
                                            </div>
                                            <h3 className="text-2xl font-bold text-white mb-1 drop-shadow-md">{cat.title}</h3>
                                            <p className="text-sm text-gray-200 font-medium">{cat.sub}</p>
                                        </div>
                                        <div className="absolute top-4 right-4 p-2 rounded-full bg-white/10 backdrop-blur-sm text-white opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-4 group-hover:translate-x-0">
                                            <ArrowLeftIcon className="w-6 h-6 rotate-180" />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in-up-fast pb-6">
                                {recommendations.filter(r => r.category === selectedRecCategory).map((item) => (
                                    <RecommendationCard key={item.id} item={item} />
                                ))}
                            </div>
                        )}
                    </div>
                    {!selectedRecCategory && (
                        <div className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none">
                            <button
                                onClick={handleRecModalClose}
                                className="pointer-events-auto bg-white/90 backdrop-blur-md text-gray-800 shadow-2xl border border-gray-200 rounded-full px-8 py-3 flex items-center gap-2 hover:bg-gray-50 transition-transform active:scale-95"
                            >
                                <CloseIcon className="w-6 h-6" />
                                <span className="font-bold text-lg">닫기 (Cerrar)</span>
                            </button>
                        </div>
                    )}
                </div>
            </Modal>

            <NewsPaper isOpen={activeModal === 'headlines'} onClose={() => setActiveModal(null)} />

            <Modal isOpen={activeModal === 'services'} onClose={() => setActiveModal(null)} title="서비스 안내 (Servicios)" size="fullscreen" hideHeader={true}>
                 <div className={`flex flex-col bg-gray-50 font-sans ${activeModal === 'services' ? 'md:h-full' : ''}`}>
                    <div className="relative h-28 md:h-36 shrink-0 shadow-sm z-10 bg-gradient-to-r from-green-100 via-emerald-50 to-teal-100 overflow-hidden">
                         <div
                            className="absolute inset-0 opacity-10"
                            style={{
                                backgroundImage: 'radial-gradient(#22c55e 1.5px, transparent 1.5px)',
                                backgroundSize: '20px 20px'
                            }}
                         ></div>
                         <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-4">
                             <h2 className="text-3xl md:text-4xl font-bold font-pen tracking-wide text-emerald-800 drop-shadow-sm animate-fade-in-up-delay" style={{animationDelay: '0s'}}>
                                 Premium Services
                             </h2>
                             <p className="text-sm text-emerald-700 mt-1 font-medium tracking-wider bg-white/70 backdrop-blur-sm px-4 py-1.5 rounded-full shadow-sm animate-fade-in-up-delay" style={{animationDelay: '0.1s'}}>
                                 편안한 쉼과 최고의 맛, 합리적인 가격
                             </p>
                         </div>
                    </div>
                    <div className="hidden md:flex flex-1 flex-col overflow-hidden p-3 gap-3 w-full relative z-0 pb-24">
                        <div className="flex-1 grid grid-cols-3 gap-4 min-h-0">
                             <CompactServiceCard
                                className="h-full"
                                icon={<HomeModernIcon />}
                                title="편안한 공간"
                                subtitle="Relax Space"
                                items={[
                                    "안전하고 쾌적한 Almeria 5단지",
                                    "넓은 공용 공간과 휴식 시설",
                                    "바베큐 및 삼겹살 파티 지원"
                                ]}
                                colorTheme="emerald"
                                delay="0.1s"
                             />
                             <CompactServiceCard
                                className="h-full"
                                icon={<SparkleIcon />}
                                title="무료 혜택"
                                subtitle="Complimentary"
                                items={[
                                    "공항 픽업 서비스 (도착 시)",
                                    "매일 객실 청소 및 세탁",
                                    "한식 뷔페 (조식/석식)",
                                    "주말 특별 바베큐 파티",
                                    "초고속 인터넷 (Wi-Fi)"
                                ]}
                                colorTheme="amber"
                                delay="0.2s"
                             />
                             <CompactServiceCard
                                className="h-full"
                                icon={<BuildingIcon />}
                                title="비즈니스 지원"
                                subtitle="Business"
                                items={[
                                    "출장 관련 현지 업무 지원",
                                    "장비 렌트 및 업체 연결",
                                    "환전 및 귀국 선물 대행",
                                    "통역/가이드 주선 (요청 시)"
                                ]}
                                colorTheme="blue"
                                delay="0.3s"
                             />
                        </div>
                        <div className="shrink-0 w-full grid grid-cols-1 gap-4 animate-fade-in-up-delay" style={{ animationDelay: '0.4s' }}>
                            <div className="bg-white rounded-2xl shadow-sm border border-orange-100 overflow-hidden flex flex-col h-72 group hover:shadow-md transition-all relative">
                                 <div className="absolute bottom-0 left-0 p-3 opacity-5">
                                    <BuildingStorefrontIcon className="w-40 h-40 text-orange-900" />
                                 </div>
                                 <div className="bg-orange-500 text-white px-6 py-4 flex items-center justify-between shadow-sm shrink-0 relative overflow-hidden">
                                     <div className="flex items-center gap-3 relative z-10">
                                         <div className="p-2 bg-white/20 rounded-lg">
                                            <BuildingStorefrontIcon className="w-6 h-6 text-white" />
                                         </div>
                                         <div>
                                            <span className="font-bold text-xl tracking-wide block">식당 안내 (Restaurante)</span>
                                            <span className="text-xs text-orange-100 font-medium">건강하고 맛있는 한식 뷔페</span>
                                         </div>
                                     </div>
                                 </div>
                                 <div className="p-6 flex-1 grid grid-cols-2 gap-8 text-gray-800 items-center relative z-10">
                                     <div className="flex flex-col justify-center h-full pl-4 border-r border-orange-100">
                                         <div className="font-bold text-orange-600 mb-4 flex items-center gap-2 text-lg">
                                            <ClockIcon className="w-6 h-6"/> 영업시간 (Horario)
                                         </div>
                                         <ul className="space-y-3">
                                            <li className="flex flex-col">
                                                <span className="font-bold text-gray-700 text-sm">월~토 (Lunes - Sábado)</span>
                                                <span className="text-lg text-gray-600">06:00-08:00 / 18:00-20:30</span>
                                            </li>
                                            <li className="flex flex-col">
                                                <span className="font-bold text-gray-700 text-sm">일요일 (Domingo)</span>
                                                <span className="text-lg text-gray-600">06:00-08:00 / 18:00-20:00</span>
                                            </li>
                                         </ul>
                                     </div>
                                     <div className="flex flex-col justify-center h-full pl-4 group-hover:translate-x-1 transition-transform">
                                         <div className="font-bold text-orange-600 mb-4 flex items-center gap-2 text-lg">
                                            <FireIcon className="w-6 h-6"/> 뷔페 가격 (Precios)
                                         </div>
                                         <div className="space-y-3">
                                             <div className="flex items-baseline justify-between border-b border-gray-100 pb-2">
                                                 <span className="text-gray-600 font-medium">조식/석식</span>
                                                 <span className="text-2xl font-bold text-gray-800">$150 / $250</span>
                                             </div>
                                             <div className="bg-rose-50 p-3 rounded-lg border border-rose-100">
                                                 <div className="flex justify-between items-center text-rose-700">
                                                     <span className="font-bold">★ 토요일 특식</span>
                                                     <span className="font-bold text-2xl">$350</span>
                                                 </div>
                                                 <p className="text-xs text-rose-500 mt-1 font-medium">삼겹살/소고기 (Carne Asada)</p>
                                             </div>
                                         </div>
                                     </div>
                                 </div>
                            </div>
                        </div>
                    </div>
                    <div className="md:hidden p-3 space-y-4 pb-28">
                         <div className="space-y-4">
                             <CompactServiceCard
                                className="h-64"
                                icon={<HomeModernIcon />}
                                title="편안한 공간"
                                subtitle="Relax Space"
                                items={[
                                    "안전하고 쾌적한 Almeria 5단지",
                                    "넓은 공용 공간과 휴식 시설",
                                    "바베큐 및 삼겹살 파티 지원"
                                ]}
                                colorTheme="emerald"
                                delay="0.1s"
                             />
                             <CompactServiceCard
                                className="h-64"
                                icon={<SparkleIcon />}
                                title="무료 혜택"
                                subtitle="Complimentary"
                                items={[
                                    "공항 픽업 서비스 (도착 시)",
                                    "매일 객실 청소 및 세탁",
                                    "한식 뷔페 (조식/석식)",
                                    "주말 특별 바베큐 파티",
                                    "초고속 인터넷 (Wi-Fi)"
                                ]}
                                colorTheme="amber"
                                delay="0.2s"
                             />
                             <CompactServiceCard
                                className="h-64"
                                icon={<BuildingIcon />}
                                title="비즈니스 지원"
                                subtitle="Business"
                                items={[
                                    "출장 관련 현지 업무 지원",
                                    "장비 렌트 및 업체 연결",
                                    "환전 및 귀국 선물 대행",
                                    "통역/가이드 주선 (요청 시)"
                                ]}
                                colorTheme="blue"
                                delay="0.3s"
                             />
                             <div
                                className="bg-white rounded-2xl shadow-sm border border-orange-100 animate-fade-in-up-delay overflow-hidden"
                                style={{ animationDelay: '0.35s' }}
                            >
                                <div className="bg-orange-500 text-white px-4 py-3 flex items-center gap-3 relative overflow-hidden">
                                    <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '8px 8px' }}></div>
                                    <div className="p-1.5 bg-white/20 rounded-lg relative z-10">
                                        <BuildingStorefrontIcon className="w-6 h-6" />
                                    </div>
                                    <div className="relative z-10">
                                        <h3 className="font-bold text-lg leading-none">식당 운영 안내</h3>
                                        <p className="text-[10px] opacity-90 mt-0.5">Horario y Precios del Restaurante</p>
                                    </div>
                                </div>
                                <div className="p-4 text-gray-800 space-y-4 text-sm bg-white">
                                    <div>
                                        <div className="flex items-center gap-2 text-orange-700 font-bold mb-1 border-b border-orange-100 pb-1">
                                            <ClockIcon className="w-4 h-4" />
                                            영업 시간 (Horario)
                                        </div>
                                        <div className="pl-2 space-y-1">
                                            <div className="flex justify-between">
                                                <span className="font-semibold text-gray-600">월~토 (Lun-Sab):</span>
                                                <span>06:00~08:00 / 18:00~20:30</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="font-semibold text-gray-600">일요일 (Domingo):</span>
                                                <span>06:00~08:00 / 18:00-20:00</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 text-orange-700 font-bold mb-1 border-b border-orange-100 pb-1">
                                            <FireIcon className="w-4 h-4" />
                                            뷔페 가격 (Precios Buffet)
                                        </div>
                                        <div className="pl-2 space-y-1">
                                            <div className="flex justify-between items-center">
                                                <span className="font-semibold text-gray-600">조식 (Desayuno):</span>
                                                <span className="font-bold text-lg text-orange-800">$150</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="font-semibold text-gray-600">석식 (Cena):</span>
                                                <span className="font-bold text-lg text-orange-800">$250</span>
                                            </div>
                                            <div className="mt-2 bg-rose-50 p-2 rounded border border-rose-100 shadow-sm">
                                                <div className="flex justify-between items-center text-rose-700">
                                                    <span className="font-bold">★ 토요일 특식 (Sábado)</span>
                                                    <span className="font-bold text-xl">$350</span>
                                                </div>
                                                <p className="text-xs text-rose-600 mt-0.5 text-right font-medium">삼겹살 또는 소고기 (Carne Asada)</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none">
                        <button
                            onClick={() => setActiveModal(null)}
                            className="pointer-events-auto bg-white/90 backdrop-blur-md text-gray-800 shadow-2xl border border-gray-200 rounded-full px-8 py-3 flex items-center gap-2 hover:bg-gray-50 transition-transform active:scale-95"
                        >
                            <CloseIcon className="w-6 h-6" />
                            <span className="font-bold text-lg">닫기 (Cerrar)</span>
                        </button>
                    </div>
                </div>
            </Modal>

            {isGalleryOpen && (
                <div
                    className="fixed inset-0 bg-white z-[60] p-2 sm:p-3 lg:p-4 animate-fade-in-up-fast"
                >
                    <div className="w-full h-full flex flex-col relative">
                         {isLocationOpen ? (
                            <>
                                <header className="flex justify-between items-center pb-4 border-b mb-4 shrink-0">
                                    <div className="flex items-center gap-3">
                                        <button onClick={() => setIsLocationOpen(false)} className="text-gray-500 hover:text-gray-800 p-2 rounded-full hover:bg-gray-100" aria-label="뒤로">
                                            <ArrowLeftIcon className="w-6 h-6" />
                                        </button>
                                        <h2 className="text-2xl font-bold text-gray-800">게스트 하우스 위치 <span className="text-base font-normal text-gray-500">(Ubicación)</span></h2>
                                    </div>
                                </header>
                                <div className="flex-1 overflow-y-auto pb-28">
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                                            <div className="px-4 pt-4 pb-2">
                                                <h3 className="text-lg font-bold text-gray-800">구글 지도 (Google Maps)</h3>
                                                <p className="text-gray-500 text-xs mt-0.5">알메리아 5단지 (Almería, Apodaca, N.L.) · 위성 화면</p>
                                            </div>
                                            <div className="w-full aspect-[1301/1440] lg:aspect-auto lg:flex-1 lg:min-h-[400px]">
                                                <iframe
                                                    src="https://maps.google.com/maps?q=Retamar+420,+Almer%C3%ADa,+66626+Apodaca,+N.L.&z=17&t=k&output=embed"
                                                    className="w-full h-full"
                                                    style={{ border: 0 }}
                                                    allowFullScreen={true}
                                                    loading="lazy"
                                                    referrerPolicy="no-referrer-when-downgrade"
                                                    title="늘봄 게스트하우스 구글 지도"
                                                ></iframe>
                                            </div>
                                            <a
                                                href="https://www.google.com/maps/search/?api=1&query=Retamar%20420%2C%20Almer%C3%ADa%2C%2066626%20Apodaca%2C%20N.L."
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="m-3 shrink-0 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg"
                                            >
                                                <NavigationIcon className="w-5 h-5" />
                                                <span>구글 지도 앱에서 열기 (Abrir en Google Maps)</span>
                                            </a>
                                        </div>
                                        <ComplexMap className="" />
                                    </div>
                                </div>
                            </>
                        ) : selectedCategory === null ? (
                            <>
                                <header className="flex justify-end items-center pb-4 mb-4">
                                     <button onClick={handleCloseGallery} className="text-gray-500 hover:text-gray-800 p-3 rounded-full hover:bg-gray-100">
                                        <CloseIcon className="w-8 h-8" />
                                    </button>
                                </header>
                                 <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center text-center pb-28">
                                    <h2 className="text-3xl font-bold text-gray-800 mb-2">어떤 공간이 궁금하신가요?</h2>
                                    <p className="text-gray-600 max-w-lg mx-auto mb-8">
                                        ¿Qué espacio le gustaría ver?
                                    </p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4 w-full max-w-2xl">
                                        <button onClick={() => setSelectedCategory('guesthouse')} className="group p-8 border-2 border-gray-200 rounded-2xl hover:border-primary-500 hover:bg-primary-50 transition-all duration-300 transform hover:-translate-y-2">
                                            <HomeModernIcon className="w-16 h-16 mx-auto text-gray-400 group-hover:text-primary-600 transition-colors" />
                                            <h3 className="text-2xl font-bold mt-4 text-gray-800">늘봄 게스트하우스</h3>
                                            <p className="text-gray-500 mt-1">Neulbom Guesthouse</p>
                                        </button>
                                        <button onClick={() => setSelectedCategory('restaurant')} className="group p-8 border-2 border-gray-200 rounded-2xl hover:border-secondary-500 hover:bg-secondary-50 transition-all duration-300 transform hover:-translate-y-2">
                                            <BuildingStorefrontIcon className="w-16 h-16 mx-auto text-gray-400 group-hover:text-secondary-600 transition-colors" />
                                            <h3 className="text-2xl font-bold mt-4 text-gray-800">늘봄 식당</h3>
                                            <p className="text-gray-500 mt-1">Restaurante Neulbom</p>
                                        </button>
                                        <button onClick={() => setIsLocationOpen(true)} className="group md:col-span-2 p-6 border-2 border-gray-200 rounded-2xl hover:border-red-400 hover:bg-red-50 transition-all duration-300 transform hover:-translate-y-2 flex items-center justify-center gap-4">
                                            <MapPinIcon className="w-12 h-12 text-gray-400 group-hover:text-red-500 transition-colors shrink-0" />
                                            <div className="text-left">
                                                <h3 className="text-2xl font-bold text-gray-800">게스트 하우스 위치</h3>
                                                <p className="text-gray-500 mt-1">Ubicación de las Casas</p>
                                            </div>
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                <header className="flex justify-between items-center pb-4 border-b mb-4">
                                    <div className="flex items-center gap-3">
                                        <button onClick={() => setSelectedCategory(null)} className="text-gray-500 hover:text-gray-800 p-2 rounded-full hover:bg-gray-100">
                                            <ArrowLeftIcon className="w-6 h-6" />
                                        </button>
                                        <h2 className="text-2xl font-bold text-gray-800">{selectedCategory === 'guesthouse' ? '게스트 하우스 (Guesthouse)' : '늘봄 식당 (Restaurante)'}</h2>
                                    </div>
                                </header>
                                <div className="flex-1 overflow-y-auto pb-28">
                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                        {filteredMedia.map((media, index) => (
                                            <div key={media.id} className="aspect-w-16 aspect-h-9 rounded-lg overflow-hidden group relative shadow-md">
                                                {media.type === 'video' && media.videoUrl ? (
                                                    <video
                                                        src={media.videoUrl}
                                                        controls
                                                        playsInline
                                                        preload="metadata"
                                                        className="w-full h-full object-cover bg-black"
                                                        title={media.title}
                                                    ></video>
                                                ) : media.type === 'video' ? (
                                                    <iframe
                                                        src={`https://www.youtube.com/embed/${media.youtubeId}`}
                                                        frameBorder="0"
                                                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                        allowFullScreen
                                                        className="w-full h-full"
                                                        title={media.title}
                                                    ></iframe>
                                                ) : (
                                                    <>
                                                        <img src={media.url} alt={media.alt} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110" />
                                                        <button onClick={() => openLightbox(index)} className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                    {filteredMedia.length === 0 && (
                                        <div className="flex items-center justify-center h-full text-gray-500">
                                            <p>표시할 사진이나 동영상이 없습니다.<br/>No hay fotos ni videos.</p>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}
                        <div className="absolute bottom-8 left-0 right-0 flex justify-center z-20 pointer-events-none">
                            <button
                                onClick={handleCloseGallery}
                                className="pointer-events-auto bg-white/90 backdrop-blur-md text-gray-800 shadow-2xl border border-gray-200 rounded-full px-8 py-4 flex items-center gap-2 hover:bg-gray-50 transition-transform active:scale-95"
                            >
                                <CloseIcon className="w-6 h-6" />
                                <span className="font-bold text-lg">닫기 (Cerrar)</span>
                            </button>
                        </div>
                    </div>
                    {/* Lightbox */}
                    {selectedMediaIndex !== null && (
                        <div className="fixed inset-0 z-[70] bg-black bg-opacity-95 flex items-center justify-center" onClick={closeLightbox}>
                            <button className="absolute left-4 text-white p-2 hover:bg-white/10 rounded-full" onClick={(e) => { e.stopPropagation(); prevMedia(); }}>
                                <ArrowLeftIcon className="w-10 h-10" />
                            </button>
                            <img src={(visibleMedia[selectedMediaIndex] as GalleryImage).url} alt={(visibleMedia[selectedMediaIndex] as GalleryImage).alt} className="max-w-full max-h-full object-contain" />
                            <button className="absolute right-4 text-white p-2 hover:bg-white/10 rounded-full" onClick={(e) => { e.stopPropagation(); nextMedia(); }}>
                                <ArrowLeftIcon className="w-10 h-10 rotate-180" />
                            </button>
                            <button onClick={closeLightbox} className="absolute top-4 right-4 text-white p-2 hover:bg-white/10 rounded-full">
                                <CloseIcon className="w-8 h-8" />
                            </button>
                            <div className="absolute bottom-4 left-0 right-0 text-center text-white">
                                <p className="text-lg font-medium">{(visibleMedia[selectedMediaIndex] as GalleryImage).alt}</p>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};