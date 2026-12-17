
import React, { useState, useEffect, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom';
import type { Booking, House, Car, StayRecord, AdminView, Guest } from '../types';
import type { User } from 'firebase/auth';
import { ArrowLeftIcon, AdjustmentsHorizontalIcon, BellIcon, DocumentTextIcon, HomeModernIcon, CarIcon, CheckCircleIcon, CalendarIcon, UserIcon, PrinterIcon, PaperAirplaneIcon, ArrowDownTrayIcon, ArchiveBoxIcon, LoginIcon, LogoutIcon, PencilIcon } from './icons';
import { Modal } from './Modal';
import html2canvas from 'html2canvas';
import { ManageHouseModal } from './RoomList';
import InvoiceGenerator from './InvoiceGenerator';
import { streetLabel, compareHousesByType } from '../services/streets';
import { showToast } from '../services/toast';
import { TodayTasks } from './TodayTasks';
import { isCheckedInNow } from '../services/checkin';

const ModuleCard: React.FC<{
    icon: React.FC<{ className?: string }>;
    label: string;
    subLabel?: string;
    value?: string | number;
    badgeCount?: number;
    onClick: () => void;
    colorClass: string;
    isHighlighted?: boolean;
}> = ({ icon: Icon, label, subLabel, value, badgeCount, onClick, colorClass, isHighlighted }) => (
    <button
        onClick={onClick}
        className={`bg-white p-4 rounded-xl shadow-sm border flex flex-col items-center justify-center text-center gap-2 hover:shadow-md transition-all h-full relative ${isHighlighted ? 'ring-2 ring-primary-500 border-primary-500' : 'border-gray-100'}`}
    >
        {badgeCount !== undefined && badgeCount > 0 && (
            <span className="absolute top-2 right-2 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full animate-bounce">
                {badgeCount}
            </span>
        )}
        <div className={`p-3 rounded-full ${colorClass} bg-opacity-10`}>
            <Icon className={`w-6 h-6 ${colorClass.split(' ')[1]}`} />
        </div>
        <div>
            <h4 className="font-bold text-gray-800 text-sm">{label}</h4>
            {subLabel && <p className="text-[10px] text-gray-400 mt-0.5">{subLabel}</p>}
        </div>
        {value !== undefined && (
            <div className="mt-1 font-extrabold text-lg text-gray-700">{value}</div>
        )}
    </button>
);

// Helper to get Mexico Date String (YYYY-MM-DD)
const getMexicoDateString = () => {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Monterrey',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
};

const VisitorChart: React.FC<{ stats: { year: string; total: number; months: { month: string; count: number }[] }[] }> = ({ stats }) => {
    const [hoveredPoint, setHoveredPoint] = useState<{ x: number; y: number; value: number; year: string; month: string } | null>(null);

    // Color palette for different years
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#6366f1'];

    // 1. Prepare Data
    const allCounts = stats.flatMap(s => s.months.map(m => m.count));
    const maxVal = Math.max(...allCounts, 10); // Minimum max scale of 10
    const chartHeight = 200;
    const chartWidth = 600;
    const padding = 30;

    // Scale functions
    const getX = (monthIndex: number) => padding + (monthIndex * (chartWidth - padding * 2) / 11);
    const getY = (val: number) => chartHeight - padding - (val / maxVal) * (chartHeight - padding * 2);

    return (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 overflow-hidden">
            <h4 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                </svg>
                연도별 추세 (Tendencia Anual)
            </h4>

            <div className="flex flex-wrap gap-4 mb-4 justify-end text-xs">
                {stats.map((s, i) => (
                    <div key={s.year} className="flex items-center gap-1.5">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[i % colors.length] }}></span>
                        <span className="font-bold text-gray-600">{s.year}</span>
                    </div>
                ))}
            </div>

            <div className="relative w-full overflow-x-auto">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto min-w-[500px]">
                    {/* Grid Lines (Y-Axis) */}
                    {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                        const val = Math.round(maxVal * ratio);
                        const y = getY(val);
                        return (
                            <g key={i}>
                                <line x1={padding} y1={y} x2={chartWidth - padding} y2={y} stroke="#e5e7eb" strokeDasharray="4 4" />
                                <text x={padding - 5} y={y + 4} textAnchor="end" fontSize="10" fill="#9ca3af">{val}</text>
                            </g>
                        );
                    })}

                    {/* Lines for each year */}
                    {stats.map((yearData, yearIndex) => {
                        const color = colors[yearIndex % colors.length];
                        const points = yearData.months.map((m, i) => `${getX(parseInt(m.month) - 1)},${getY(m.count)}`).join(' ');

                        return (
                            <g key={yearData.year}>
                                {/* Line */}
                                <polyline
                                    points={points}
                                    fill="none"
                                    stroke={color}
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                                {/* Dots */}
                                {yearData.months.map((m, i) => (
                                    <circle
                                        key={i}
                                        cx={getX(parseInt(m.month) - 1)}
                                        cy={getY(m.count)}
                                        r="4"
                                        fill="white"
                                        stroke={color}
                                        strokeWidth="2"
                                        className="hover:r-6 transition-all cursor-pointer"
                                        onMouseEnter={() => setHoveredPoint({
                                            x: getX(parseInt(m.month) - 1),
                                            y: getY(m.count),
                                            value: m.count,
                                            year: yearData.year,
                                            month: m.month
                                        })}
                                        onMouseLeave={() => setHoveredPoint(null)}
                                    />
                                ))}
                            </g>
                        );
                    })}

                    {/* X-Axis Labels */}
                    {Array.from({ length: 12 }).map((_, i) => (
                        <text key={i} x={getX(i)} y={chartHeight - 5} textAnchor="middle" fontSize="10" fill="#6b7280" fontWeight="bold">
                            {i + 1}월
                        </text>
                    ))}

                    {/* Tooltip in SVG */}
                    {hoveredPoint && (
                        <g>
                            <rect
                                x={hoveredPoint.x - 40}
                                y={hoveredPoint.y - 40}
                                width="80"
                                height="30"
                                rx="4"
                                fill="rgba(0,0,0,0.8)"
                            />
                            <text
                                x={hoveredPoint.x}
                                y={hoveredPoint.y - 22}
                                textAnchor="middle"
                                fill="white"
                                fontSize="11"
                                fontWeight="bold"
                            >
                                {hoveredPoint.year}.{hoveredPoint.month}: {hoveredPoint.value}명
                            </text>
                            {/* Triangle */}
                            <path d={`M${hoveredPoint.x - 5},${hoveredPoint.y - 10} L${hoveredPoint.x + 5},${hoveredPoint.y - 10} L${hoveredPoint.x},${hoveredPoint.y - 5} Z`} fill="rgba(0,0,0,0.8)" />
                        </g>
                    )}
                </svg>
            </div>
        </div>
    );
};

const MonthlyStatsModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    stats: { year: string; total: number; months: { month: string; count: number; maxRatio: number }[] }[];
}> = ({ isOpen, onClose, stats }) => {
    return (
        <Modal isOpen={isOpen} onClose={onClose} title="월별 방문자 통계 (Estadísticas Mensuales)" size="lg">
            <div className="pb-4">
                {/* Graph Visualization */}
                {stats.length > 0 && <VisitorChart stats={stats} />}

                {/* Detailed List */}
                <div className="space-y-8">
                    {stats.map((yearData) => (
                        <div key={yearData.year} className="animate-fade-in-up">
                            <div className="flex items-center justify-between mb-3 border-b border-gray-200 pb-2">
                                <h3 className="text-xl font-extrabold text-gray-800">{yearData.year}년</h3>
                                <span className="text-sm font-bold text-gray-500">총 {yearData.total}명</span>
                            </div>
                            <div className="space-y-3">
                                {yearData.months.map((monthData) => (
                                    <div key={monthData.month} className="flex items-center text-sm">
                                        <div className="w-12 font-bold text-gray-600 shrink-0">{monthData.month}월</div>
                                        <div className="flex-1 h-6 bg-gray-100 rounded-full overflow-hidden relative mx-2">
                                            <div
                                                className={`h-full rounded-full transition-all duration-1000 ${monthData.count > 0 ? 'bg-indigo-500' : 'bg-transparent'}`}
                                                style={{ width: `${monthData.maxRatio * 100}%` }}
                                            ></div>
                                        </div>
                                        <div className="w-12 text-right font-bold text-indigo-700 shrink-0">{monthData.count}명</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                    {stats.length === 0 && (
                        <div className="text-center py-10 text-gray-500">데이터가 없습니다.</div>
                    )}
                </div>
            </div>
        </Modal>
    );
};

const modules = [
    {
        category: '예약 및 입실 (Reservas)',
        items: [
            { label: '신규 예약', subLabel: 'Solicitudes', view: 'pendingList', icon: BellIcon, colorClass: 'bg-red-100 text-red-600', badge: 0 },
            { label: '식사·단체 예약', subLabel: 'Comida / Grupos', view: 'reservationRequests', icon: BellIcon, colorClass: 'bg-orange-100 text-orange-600' },
            { label: '예약 확정', subLabel: 'Confirmadas', view: 'confirmedList', icon: CheckCircleIcon, colorClass: 'bg-green-100 text-green-600' },
            { label: '예약 대기', subLabel: 'Reservas Futuras', view: 'reservedList', icon: CalendarIcon, colorClass: 'bg-indigo-100 text-indigo-600' }
        ]
    },
    {
        category: '객실 관리 (Habitaciones)',
        items: [
            { label: '전체 현황', subLabel: 'Estado Total', view: 'allHousesStatus', icon: HomeModernIcon, colorClass: 'bg-blue-100 text-blue-600' },
            { label: '공실 목록', subLabel: 'Vacantes', view: 'vacantList', icon: HomeModernIcon, colorClass: 'bg-gray-100 text-gray-600' },
            { label: '입실 중', subLabel: 'Ocupadas', view: 'occupiedList', icon: HomeModernIcon, colorClass: 'bg-yellow-100 text-yellow-600' },
            { label: '에어비앤비', subLabel: 'Airbnb', view: 'airbnbList', icon: HomeModernIcon, colorClass: 'bg-purple-100 text-purple-700' }
        ]
    },
    {
        category: '기타 관리 (Otros)',
        items: [
            { label: '차량 관리', subLabel: 'Coches', view: 'carManagement', icon: CarIcon, colorClass: 'bg-orange-100 text-orange-600' },
            { label: '주택 관리', subLabel: 'Casas', view: 'houseSettings', icon: PencilIcon, colorClass: 'bg-lime-100 text-lime-700' },
            { label: '공과금', subLabel: 'Servicios', view: 'utilities', icon: DocumentTextIcon, colorClass: 'bg-cyan-100 text-cyan-600' },
            { label: '추천 장소', subLabel: 'Recomend.', view: 'recommendationManagement', icon: CheckCircleIcon, colorClass: 'bg-purple-100 text-purple-600' },
            { label: '첫 화면 후기·일정', subLabel: 'Reseñas', view: 'homeContent', icon: PencilIcon, colorClass: 'bg-amber-100 text-amber-700' },
            { label: '고객 방문 내역', subLabel: 'Historial', view: 'guestHistory', icon: UserIcon, colorClass: 'bg-emerald-100 text-emerald-700' },
            { label: '인보이스', subLabel: 'Factura', view: 'invoice', icon: DocumentTextIcon, colorClass: 'bg-teal-100 text-teal-600' },
            { label: '예약 및 숙박 확인증', subLabel: 'Certificado', view: 'reservationCert', icon: DocumentTextIcon, colorClass: 'bg-fuchsia-100 text-fuchsia-600' },
            { label: '휴지통', subLabel: 'Papelera', view: 'recycleBin', icon: ArchiveBoxIcon, colorClass: 'bg-gray-200 text-gray-700' }
        ]
    }
];

export const IntegratedManagement: React.FC<{
    setAdminView: (view: AdminView) => void;
    onBack: () => void;
    pendingCount: number;
    houseCount: number;
    occupiedCount: number;
    vacantCount: number;
    confirmedCount: number;
    airbnbCount: number;
    carCount: number;
    reservedHouseCount: number;
    reservationPendingCount?: number;
}> = ({ setAdminView, onBack, pendingCount, houseCount, occupiedCount, vacantCount, confirmedCount, airbnbCount, carCount, reservedHouseCount, reservationPendingCount = 0 }) => {

    return (
        <div className="flex flex-col h-full bg-gray-50">
            <header className="flex items-center gap-4 mb-4 px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 lg:pt-8 shrink-0">
                <button
                    onClick={onBack}
                    className="p-2 text-gray-500 hover:text-gray-800 rounded-full hover:bg-gray-100 transition-colors"
                >
                    <ArrowLeftIcon className="w-6 h-6" />
                </button>
                <h2 className="text-2xl font-bold text-gray-800">통합 관리 센터</h2>
            </header>

            <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pb-20 custom-scrollbar">
                <div className="space-y-8 pb-8">
                    {modules.map((category, idx) => (
                        <div key={idx}>
                            <h3 className="text-lg font-bold text-gray-700 mb-3 ml-1">{category.category}</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                                {category.items.map((item, itemIdx) => {
                                    let displayValue: string | number | undefined = undefined;
                                    let badge = 0;

                                    if (item.view === 'pendingList') badge = pendingCount;
                                    else if (item.view === 'reservationRequests') badge = reservationPendingCount;
                                    else if (item.view === 'confirmedList') displayValue = confirmedCount;
                                    else if (item.view === 'reservedList') displayValue = reservedHouseCount;

                                    else if (item.view === 'allHousesStatus') displayValue = houseCount;
                                    else if (item.view === 'vacantList') displayValue = vacantCount;
                                    else if (item.view === 'occupiedList') displayValue = occupiedCount;
                                    else if (item.view === 'airbnbList') displayValue = airbnbCount;

                                    else if (item.view === 'carManagement') displayValue = carCount;

                                    return (
                                        <ModuleCard
                                            key={itemIdx}
                                            icon={item.icon}
                                            label={item.label}
                                            subLabel={item.subLabel}
                                            value={displayValue}
                                            badgeCount={badge}
                                            onClick={() => setAdminView(item.view as AdminView)}
                                            colorClass={item.colorClass}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

// React Portal Component for New Window
const PopoutWindow: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
    // ... (PopoutWindow implementation remains the same)
    const [container, setContainer] = useState<HTMLElement | null>(null);
    const windowRef = useRef<Window | null>(null);

    useEffect(() => {
        const win = window.open('', '', 'width=1200,height=800,left=100,top=100');
        if (!win) {
            showToast('팝업 차단이 설정되어 있습니다.');
            onClose();
            return;
        }
        windowRef.current = win;
        win.document.title = title;

        // Write basic HTML structure including Tailwind CDN for styles
        win.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>${title}</title>
                <script src="https://cdn.tailwindcss.com"></script>
                <style>
                    body { background-color: white; margin: 0; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
                    #root-popout { flex: 1; overflow: auto; display: flex; flex-direction: column; }
                    /* Ensure modals in portal take full space */
                    #root-popout > .fixed { position: fixed; }
                </style>
            </head>
            <body><div id="root-popout"></div></body>
            </html>
        `);
        win.document.close();

        const root = win.document.getElementById('root-popout');
        setContainer(root);

        win.onbeforeunload = () => {
            onClose();
            return null;
        };

        return () => {
            win.close();
        };
    }, []);

    if (!container) return null;
    return ReactDOM.createPortal(children, container);
};

// 객실현황표 막대 색 (게스트하우스: 연두, 에어비앤비: 파스텔 보라)
const SHEET_BAR_COLORS = {
    guesthouse: { bg: '#BFE3CC', fg: '#1E5A3A' },
    airbnb: { bg: '#E4D7F6', fg: '#5E4A84' },
};
// 입실일 칸 배경 (초록 파스텔) / 출국일 칸 배경 (분홍)
const SHEET_CHECKIN_BG = '#D3F2DC';
const SHEET_CHECKOUT_BG = '#FDE3DC';
// 같은 기간·같은 상태의 손님(한 예약을 사람별로 나눠 등록한 경우)은 막대 하나로 합침
type SheetBarStay = { key: string; guests: Guest[]; people: number; pending: boolean; start: string; end: string; lane: number };
// 현황표에 보일 손님: 입실 날짜가 지난 미입실 예약, 이미 출국한 손님은 제외
const isGuestShownOnSheet = (g: Guest, today: string) => {
    if (!isCheckedInNow(g) && g.checkInDate < today) return false;
    if (g.checkOutDate && g.checkOutDate < today) return false;
    return true;
};

export const OccupancySheetModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    houses: House[];
    cars: Car[];
    updateHouse: (houseId: string, updatedData: Partial<Omit<House, 'id'>>) => void;
    checkInGuest: (houseId: string, guestId: string) => void;
    updateCar: (id: string, data: any) => Promise<void>;
    onGenerateInvoice: (guest: Guest) => void;
    moveGuest?: (guestId: string, currentHouseId: string, targetHouseId: string) => Promise<void>;
}> = ({ isOpen, onClose, houses, cars, updateHouse, checkInGuest, updateCar, onGenerateInvoice, moveGuest }) => {


    // State to toggle between Modal mode and New Window (Popout) mode
    const [isPopout, setIsPopout] = useState(false);

    // View Mode: 'monthly' (Calendar Months) or 'rolling' (30-day blocks)
    // Default changed to 'rolling' as per user request
    const [viewMode, setViewMode] = useState<'monthly' | 'rolling'>('rolling');
    // Page Index: 0, 1, 2, 3 (Covers ~120 days)
    const [pageIndex, setPageIndex] = useState(0);

    // 침대 수 입력 (호수 칸)
    const [editingBedsHouseId, setEditingBedsHouseId] = useState<string | null>(null);
    const [bedsDraft, setBedsDraft] = useState('');
    const startEditBeds = (house: House) => {
        setEditingBedsHouseId(house.id);
        setBedsDraft(house.beds ? String(house.beds) : '');
    };
    const saveBeds = (house: House) => {
        const n = parseInt(bedsDraft, 10);
        const beds = Number.isFinite(n) && n > 0 ? Math.min(n, 99) : 0;
        setEditingBedsHouseId(null);
        if ((house.beds || 0) !== beds) updateHouse(house.id, { beds });
    };

    // State for local invoice popout
    const [invoicePopoutGuest, setInvoicePopoutGuest] = useState<Guest | null>(null);
    // State for guest selection if multiple guests are in the cell
    const [invoiceGuestSelection, setInvoiceGuestSelection] = useState<{ house: House; guests: Guest[] } | null>(null);

    // Generate dates for the table
    const dates = useMemo(() => {
        const result = [];
        // Determine 'today' based on Monterrey time for calculation logic
        const mexicoDateStr = getMexicoDateString(); // YYYY-MM-DD
        const [mYear, mMonth, mDay] = mexicoDateStr.split('-').map(Number);
        const today = new Date(mYear, mMonth - 1, mDay); // Local Date object constructed from Mexico time components

        if (viewMode === 'rolling') {
            // Rolling 30 days view (0-29, 30-59, 60-89, 90-119)
            const startOffset = pageIndex * 30;
            for (let i = 0; i < 30; i++) {
                const d = new Date(today);
                d.setDate(today.getDate() + startOffset + i);
                result.push({
                    dateObj: d,
                    label: String(d.getDate()),
                    dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                });
            }
        } else {
            // Monthly view
            // Page 0 = Current Month
            // Page 1 = Next Month, etc.
            const targetMonth = new Date(today.getFullYear(), today.getMonth() + pageIndex, 1);
            const year = targetMonth.getFullYear();
            const month = targetMonth.getMonth(); // 0-indexed
            const daysInMonth = new Date(year, month + 1, 0).getDate();

            for (let day = 1; day <= daysInMonth; day++) {
                const d = new Date(year, month, day);
                result.push({
                    dateObj: d,
                    label: String(day),
                    dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                });
            }
        }
        return result;
    }, [isOpen, pageIndex, viewMode]);

    // ... (rest of the logic for totals, row spans, etc. remains the same)
    // Calculate Monthly Stats based on the primary month of the view, EXCLUDING PAST DATES
    const { totalCheckIn, totalCheckOut, targetMonthLabel } = useMemo(() => {
        if (dates.length === 0) return { totalCheckIn: { guesthouse: 0, airbnb: 0 }, totalCheckOut: { guesthouse: 0, airbnb: 0 }, targetMonthLabel: '' };

        // Identify the target month from the first date in the view
        const firstDate = dates[0].dateObj;
        const year = firstDate.getFullYear();
        const month = firstDate.getMonth() + 1;
        const targetMonthPrefix = `${year}-${String(month).padStart(2, '0')}`; // e.g. "2024-05"
        const label = `${month}월`;

        // Get Mexico Today String for comparison
        const mexicoTodayStr = getMexicoDateString();

        // 게스트하우스 / 에어비앤비 따로 집계
        const inCount = { guesthouse: 0, airbnb: 0 };
        const outCount = { guesthouse: 0, airbnb: 0 };

        houses.forEach(house => {
            const type = house.houseType === 'airbnb' ? 'airbnb' : 'guesthouse';
            house.guests.forEach(guest => {
                const checkIn = guest.checkInDate;
                const checkOut = guest.checkOutDate;

                // Check In: falls within the target month AND is not in the past
                if (checkIn && checkIn.startsWith(targetMonthPrefix) && checkIn >= mexicoTodayStr) {
                    inCount[type] += Number(guest.numberOfGuests);
                }

                // Check Out: falls within the target month AND is not in the past
                if (checkOut && checkOut.startsWith(targetMonthPrefix) && checkOut >= mexicoTodayStr) {
                    outCount[type] += Number(guest.numberOfGuests);
                }
            });
        });

        return { totalCheckIn: inCount, totalCheckOut: outCount, targetMonthLabel: label };
    }, [houses, dates]);

    const rangeTitle = useMemo(() => {
        if (dates.length === 0) return '';
        const start = dates[0].dateObj;
        const end = dates[dates.length - 1].dateObj;

        const format = (date: Date) => `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
        return `${format(start)} ~ ${format(end)}`;
    }, [dates]);

    const [editingHouse, setEditingHouse] = useState<House | null>(null);
    const [selectedDateForModal, setSelectedDateForModal] = useState<string | undefined>(undefined);

    // 게스트하우스 먼저, 에어비앤비는 아래쪽에 따로 모아서 표시
    const sortedHouses = useMemo(() => [...houses].sort(compareHousesByType), [houses]);
    const totalBeds = useMemo(() => sortedHouses.reduce((sum, h) => sum + (Number(h.beds) || 0), 0), [sortedHouses]);

    // Calculate Row Spans for Street Column
    const streetRowInfo = useMemo(() => {
        const starts: Record<number, boolean> = {};
        const spans: Record<number, number> = {};

        if (sortedHouses.length === 0) return { starts, spans };

        let currentStreet = sortedHouses[0].street;
        let startIndex = 0;
        let count = 1;

        // 같은 거리라도 게스트하우스 ↔ 에어비앤비가 바뀌면 새 묶음으로 시작
        // (사이에 소계·구분 줄이 들어가므로 칸을 이어 합치면 표가 어긋남)
        for (let i = 1; i < sortedHouses.length; i++) {
            const sameType = (sortedHouses[i].houseType === 'airbnb') === (sortedHouses[i - 1].houseType === 'airbnb');
            if (sameType && sortedHouses[i].street === currentStreet) {
                count++;
            } else {
                starts[startIndex] = true;
                spans[startIndex] = count;

                currentStreet = sortedHouses[i].street;
                startIndex = i;
                count = 1;
            }
        }
        // Last group
        starts[startIndex] = true;
        spans[startIndex] = count;

        return { starts, spans };
    }, [sortedHouses]);

    // 날짜별 합계: 게스트하우스 / 에어비앤비 / 전체를 따로 계산
    const columnTotalsByType = useMemo(() => {
        const guesthouse = new Array(dates.length).fill(0);
        const airbnb = new Array(dates.length).fill(0);
        const realTodayStr = getMexicoDateString();

        // 날짜마다 "그날 묵는 인원" (입실일 포함, 출국일 제외)
        // 오늘 칸은 예전과 같음: 투숙 중(오늘 이후 출국) + 오늘 입실 예정
        sortedHouses.forEach(house => {
            const totals = house.houseType === 'airbnb' ? airbnb : guesthouse;
            house.guests.forEach(guest => {
                if (!isGuestShownOnSheet(guest, realTodayStr)) return;
                dates.forEach((d, i) => {
                    if (guest.checkInDate <= d.dateStr && (!guest.checkOutDate || d.dateStr < guest.checkOutDate)) {
                        totals[i] += Number(guest.numberOfGuests);
                    }
                });
            });
        });
        const all = guesthouse.map((v, i) => v + airbnb[i]);
        return { guesthouse, airbnb, all };
    }, [sortedHouses, dates]);

    // 집마다 숙박 막대 배치: 기간이 겹치는 손님은 줄(lane)을 나눠 위아래로 그림
    const barLayout = useMemo(() => {
        const today = getMexicoDateString();
        const result: Record<string, { stays: SheetBarStay[]; lanes: number }> = {};
        sortedHouses.forEach(house => {
            const groups = new Map<string, SheetBarStay>();
            house.guests.filter(g => isGuestShownOnSheet(g, today)).forEach(g => {
                const end = g.checkOutDate || '';
                const k = `${g.checkInDate}|${end}|${isCheckedInNow(g) ? 1 : 0}`;
                const cur = groups.get(k);
                if (cur) { cur.guests.push(g); cur.people += Number(g.numberOfGuests); }
                else groups.set(k, { key: k, guests: [g], people: Number(g.numberOfGuests), pending: !isCheckedInNow(g), start: g.checkInDate, end, lane: 0 });
            });
            const stays = [...groups.values()].sort((a, b) => a.start.localeCompare(b.start));
            const laneEnds: string[] = [];
            stays.forEach(s => {
                let lane = laneEnds.findIndex(e => e <= s.start);
                if (lane === -1) { lane = laneEnds.length; laneEnds.push(''); }
                laneEnds[lane] = s.end || '9999-12-31';
                s.lane = lane;
            });
            result[house.id] = { stays, lanes: Math.max(1, laneEnds.length) };
        });
        return result;
    }, [sortedHouses]);
    const hasAirbnbRows = sortedHouses.some(h => h.houseType === 'airbnb');
    const guesthouseRowCount = sortedHouses.filter(h => h.houseType !== 'airbnb').length;
    const airbnbRowCount = sortedHouses.length - guesthouseRowCount;
    // 오늘 투숙 인원 (오늘이 화면 기간 안에 있을 때만)
    const todayColIndex = dates.findIndex(d => d.dateStr === getMexicoDateString());
    const todayPeople = todayColIndex >= 0
        ? { guesthouse: columnTotalsByType.guesthouse[todayColIndex], airbnb: columnTotalsByType.airbnb[todayColIndex] }
        : null;

    const handlePrint = () => {
        if (isPopout) {
            showToast('새 창에서는 브라우저의 인쇄 기능(Ctrl+P)을 직접 사용해주세요.');
        } else {
            window.print();
        }
    };

    const generateImageBlob = async (): Promise<Blob | null> => {
        const element = document.getElementById('occupancy-print-area');
        if (!element) return null;

        try {
            const canvas = await html2canvas(element, {
                scale: 2,
                backgroundColor: '#ffffff',
                useCORS: true,
                logging: false,
                onclone: (clonedDoc) => {
                    const clonedElement = clonedDoc.getElementById('occupancy-print-area');
                    if (clonedElement) {
                        clonedElement.style.overflow = 'visible';
                        clonedElement.style.height = 'auto';
                        clonedElement.style.width = '2200px';
                        clonedElement.style.padding = '20px';

                        const tables = clonedElement.getElementsByTagName('table');
                        for(let i=0; i<tables.length; i++) {
                            tables[i].style.width = '100%';
                        }
                    }
                }
            });

            return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        } catch (error) {
            console.error('Image generation failed', error);
            return null;
        }
    };

    const handleShare = async () => {
        const shareBtn = document.getElementById('share-btn');
        let originalText = '';
        if (shareBtn) {
            originalText = shareBtn.innerText;
            shareBtn.innerText = '생성 중...';
            (shareBtn as HTMLButtonElement).disabled = true;
        }

        const blob = await generateImageBlob();

        if (shareBtn) {
            shareBtn.innerText = originalText;
            (shareBtn as HTMLButtonElement).disabled = false;
        }

        if (!blob) {
            showToast('이미지 생성 실패');
            return;
        }

        const dateStr = getMexicoDateString();
        const file = new File([blob], `Neulbom_Status_${dateStr}.png`, { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    files: [file],
                    title: '늘봄 객실 현황',
                    text: `📅 ${dateStr} 객실 및 예약 현황입니다.`
                });
            } catch (err: any) {
                if (err.name !== 'AbortError') console.error(err);
            }
        } else {
            try {
                if (typeof ClipboardItem !== 'undefined' && navigator.clipboard && navigator.clipboard.write) {
                    await navigator.clipboard.write([
                        new ClipboardItem({ [blob.type]: blob })
                    ]);
                    showToast('이미지가 클립보드에 복사되었습니다. (Copiado al portapapeles)');
                } else {
                    showToast('공유 기능을 지원하지 않는 브라우저입니다. 다운로드 버튼을 사용해주세요.');
                }
            } catch (err) {
                console.error(err);
                showToast('클립보드 복사 실패. 다운로드 버튼을 사용해주세요.');
            }
        }
    };

    const handleDownload = async () => {
        const downloadBtn = document.getElementById('download-btn');
        let originalText = '';
        if (downloadBtn) {
            originalText = downloadBtn.innerText;
            downloadBtn.innerText = '다운 중...';
            (downloadBtn as HTMLButtonElement).disabled = true;
        }

        const blob = await generateImageBlob();

        if (downloadBtn) {
            downloadBtn.innerText = originalText;
            (downloadBtn as HTMLButtonElement).disabled = false;
        }

        if (!blob) {
            showToast('이미지 생성 실패');
            return;
        }

        const dateStr = getMexicoDateString();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Neulbom_Status_${dateStr}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(link.href), 100);
    };

    const todayStr = dates[0]?.dateStr;
    const realTodayStr = getMexicoDateString();

    // Helper to generate tab label
    const getTabLabel = (index: number) => {
        if (viewMode === 'rolling') {
            const start = index * 30 + 1;
            const end = (index + 1) * 30;
            return `${start}~${end}일`;
        } else {
            const d = new Date();
            d.setMonth(d.getMonth() + index);
            return `${d.getMonth() + 1}월`;
        }
    };

    // Render logic for the sheet content to be reused in Modal or Popout
    const renderSheetContent = () => (
        <div className="flex flex-col h-full bg-white text-black">
            {/* Print Styles */}
            <style>{`
                @media print {
                    @page { size: A4 landscape; margin: 5mm; }
                    body * { visibility: hidden; }
                    #occupancy-sheet-content, #occupancy-sheet-content * { visibility: visible; }
                    #occupancy-sheet-content { position: absolute; left: 0; top: 0; width: 100%; height: auto; overflow: visible; }
                    .no-print { display: none !important; }
                    /* Ensure background colors print */
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    th, td { border: 1px solid black !important; color: black !important; }
                }
            `}</style>

            {/* Header (No Print) */}
            <div className="flex justify-between items-center p-1 border-b no-print bg-gray-50 flex-wrap gap-2">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-gray-800">일별 객실 현황표</h2>
                        <div className="flex bg-gray-200 p-0.5 rounded-lg">
                            <button
                                onClick={() => { setViewMode('monthly'); setPageIndex(0); }}
                                className={`px-2 py-1 text-xs font-bold rounded-md transition-all ${viewMode === 'monthly' ? 'bg-white shadow-sm text-indigo-700' : 'text-gray-500'}`}
                            >
                                월별 (Mensual)
                            </button>
                            <button
                                onClick={() => { setViewMode('rolling'); setPageIndex(0); }}
                                className={`px-2 py-1 text-xs font-bold rounded-md transition-all ${viewMode === 'rolling' ? 'bg-white shadow-sm text-indigo-700' : 'text-gray-500'}`}
                            >
                                30일 단위
                            </button>
                        </div>
                    </div>
                    {/* Period Stats Badge */}
                    <div className="flex items-center gap-2 text-xs font-bold border-l border-gray-300 pl-3">
                        <span className="text-gray-500">{targetMonthLabel} 잔여:</span>
                        <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                            입실 예정 {totalCheckIn.guesthouse + totalCheckIn.airbnb}명
                        </span>
                        <span className="bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">
                            퇴실 예정 {totalCheckOut.guesthouse + totalCheckOut.airbnb}명
                        </span>
                    </div>
                </div>

                {/* Pagination Controls (4 Pages/Months) */}
                <div className="flex bg-gray-100 p-1 rounded-lg">
                    {[0, 1, 2, 3].map((idx) => (
                        <button
                            key={idx}
                            onClick={() => setPageIndex(idx)}
                            className={`px-3 py-1 text-xs font-bold rounded-md transition-all ${
                                pageIndex === idx
                                    ? 'bg-white shadow-sm text-indigo-600 ring-1 ring-black/5'
                                    : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            {getTabLabel(idx)}
                        </button>
                    ))}
                </div>

                <div className="flex gap-2">
                    {!isPopout && (
                        <button
                            onClick={() => setIsPopout(true)}
                            className="flex items-center gap-1 bg-indigo-500 text-white px-3 py-1.5 rounded hover:bg-indigo-600 font-bold shadow-sm transition-colors text-sm"
                        >
                            <DocumentTextIcon className="w-4 h-4" /> <span>새 창 (Nueva Ventana)</span>
                        </button>
                    )}
                    <button
                        id="share-btn"
                        onClick={handleShare}
                        className="flex items-center gap-1 bg-yellow-400 text-black px-3 py-1.5 rounded hover:bg-yellow-500 font-bold shadow-sm transition-colors text-sm"
                    >
                        <PaperAirplaneIcon className="w-4 h-4 transform -rotate-45" /> <span>공유</span>
                    </button>
                    <button
                        id="download-btn"
                        onClick={handleDownload}
                        className="flex items-center gap-1 bg-blue-500 text-white px-3 py-1.5 rounded hover:bg-blue-600 font-bold shadow-sm transition-colors text-sm"
                    >
                        <ArrowDownTrayIcon className="w-4 h-4" /> <span>저장</span>
                    </button>
                    <button onClick={handlePrint} className="flex items-center gap-1 bg-gray-800 text-white px-3 py-1.5 rounded hover:bg-gray-700 text-sm">
                        <PrinterIcon className="w-4 h-4" /> 인쇄
                    </button>
                    {isPopout ? (
                        <button onClick={() => window.close()} className="bg-white border border-gray-300 px-3 py-1.5 rounded hover:bg-gray-100 text-gray-700 text-sm">
                            닫기
                        </button>
                    ) : (
                        <button onClick={onClose} className="bg-white border border-gray-300 px-3 py-1.5 rounded hover:bg-gray-100 text-gray-700 text-sm">
                            닫기
                        </button>
                    )}
                </div>
            </div>

            {/* Content */}
            <div id="occupancy-sheet-content" className="flex-1 overflow-auto p-0 bg-white">
                <div id="occupancy-print-area" className="w-full">
                    {/* ... (rest of the renderSheetContent logic for table view remains the same) ... */}
                    <div className="flex justify-between items-end border-b-4 border-black pb-1 hidden print:flex">
                        <div>
                            <h1 className="text-2xl font-extrabold uppercase tracking-wider text-black">
                                객실 현황표 (Hoja de Reservas)
                            </h1>
                            <p className="text-xs font-bold text-black mt-1">
                                기간 (Periodo): {rangeTitle}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold text-black mb-1">
                                [{targetMonthLabel} 잔여] 입실: {totalCheckIn.guesthouse + totalCheckIn.airbnb}명 / 퇴실: {totalCheckOut.guesthouse + totalCheckOut.airbnb}명
                            </p>
                            <p className="text-xs font-bold text-black">
                                출력일: {new Date().toLocaleDateString()}
                            </p>
                        </div>
                    </div>

                    {/* Mobile/Screen View Header - Removed margin bottom for compact view */}
                    <div className="text-center print:hidden py-1 bg-gray-50 border-b">
                            <h1 className="text-lg font-extrabold text-gray-900">
                                예약 및 입실 예정 현황 <span className="text-base text-indigo-700 block sm:inline sm:ml-2">[{rangeTitle}]</span>
                            </h1>
                            <p className="text-[11px] text-gray-600 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 mt-0.5">
                                <span className="flex items-center gap-1"><span className="inline-block w-5 h-2.5 rounded" style={{ background: SHEET_BAR_COLORS.guesthouse.bg }} />게스트하우스 투숙</span>
                                <span className="flex items-center gap-1"><span className="inline-block w-5 h-2.5 rounded" style={{ background: SHEET_BAR_COLORS.airbnb.bg }} />에어비앤비 투숙</span>
                                <span className="flex items-center gap-1"><span className="inline-block w-5 h-2.5 rounded border border-dashed border-gray-500 bg-white" />입실 예정</span>
                                <span className="flex items-center gap-1"><span className="inline-block w-4 h-3 border border-[#9BCFAD]" style={{ background: SHEET_CHECKIN_BG }} />입실일</span>
                                <span className="font-bold text-red-600">◀출국</span>
                                <span className="text-gray-500">· 소계 = 그날 묵는 인원</span>
                            </p>
                    </div>

                    {/* 게스트하우스 / 에어비앤비 구분 집계 */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2 border-b border-black text-left">
                        <div className="rounded-lg border-2 border-[#BFE3CC] bg-[#F6FBF8] px-3 py-1.5">
                            <div className="text-xs font-extrabold text-[#1E5A3A]">■ 게스트하우스 <span className="font-normal">({guesthouseRowCount}채)</span></div>
                            <div className="text-xs text-[#1E5A3A] mt-0.5">
                                오늘 투숙 <b className="text-lg">{todayPeople ? todayPeople.guesthouse : '-'}</b>명
                                <span className="ml-2 text-[11px]">{targetMonthLabel} 입실 예정 {totalCheckIn.guesthouse}명 · 퇴실 예정 {totalCheckOut.guesthouse}명</span>
                            </div>
                        </div>
                        <div className="rounded-lg border-2 border-[#D4C2EE] bg-[#FBF8FE] px-3 py-1.5">
                            <div className="text-xs font-extrabold text-[#5E4A84]">■ 에어비앤비 <span className="font-normal">({airbnbRowCount}채)</span></div>
                            <div className="text-xs text-[#5E4A84] mt-0.5">
                                오늘 투숙 <b className="text-lg">{todayPeople ? todayPeople.airbnb : '-'}</b>명
                                <span className="ml-2 text-[11px]">{targetMonthLabel} 입실 예정 {totalCheckIn.airbnb}명 · 퇴실 예정 {totalCheckOut.airbnb}명</span>
                            </div>
                        </div>
                        <div className="rounded-lg border-2 border-gray-700 bg-gray-50 px-3 py-1.5">
                            <div className="text-xs font-extrabold text-gray-800">■ 전체 <span className="font-normal">({sortedHouses.length}채)</span></div>
                            <div className="text-xs text-gray-900 mt-0.5">
                                오늘 투숙 <b className="text-lg">{todayPeople ? todayPeople.guesthouse + todayPeople.airbnb : '-'}</b>명
                                <span className="ml-2 text-[11px]">{targetMonthLabel} 입실 예정 {totalCheckIn.guesthouse + totalCheckIn.airbnb}명 · 퇴실 예정 {totalCheckOut.guesthouse + totalCheckOut.airbnb}명</span>
                            </div>
                        </div>
                    </div>

                    <table className="w-full border-collapse border border-[#D6D6D0] text-center text-sm">
                        <thead>
                            <tr className="bg-[#F3F3EF] sticky top-0 z-30 shadow-sm">
                                <th className="border border-[#D6D6D0] px-1 py-1 w-8 text-gray-800 bg-[#F3F3EF]">No.</th>
                                <th className="border border-[#D6D6D0] px-1 py-1 w-20 text-gray-800 bg-[#F3F3EF]">거리</th>
                                <th className="border border-[#D6D6D0] px-1 py-1 w-14 text-gray-800 bg-[#F3F3EF]">
                                    <div className="leading-tight">호수</div>
                                    <div className="text-[9px] font-medium text-amber-800 leading-tight" title="전체 침대 수 (Camas)">침대 {totalBeds}</div>
                                </th>
                                <th className="border border-[#D6D6D0] px-1 py-1 w-24 text-gray-800 bg-[#F3F3EF]">고객</th>
                                {dates.map((d, i) => {
                                    const isToday = d.dateStr === realTodayStr;
                                    const isFirstDayOfMonth = d.dateObj.getDate() === 1;
                                    const isStartOfView = i === 0;
                                    const isSunday = d.dateObj.getDay() === 0;

                                    let label = String(d.dateObj.getDate());

                                    // Show Month.Day for start of view or first day of month to provide context
                                    if (isStartOfView || isFirstDayOfMonth) {
                                        label = `${d.dateObj.getMonth() + 1}.${d.dateObj.getDate()}`;
                                    }

                                    return (
                                        <th key={d.dateStr} className={`border border-[#D6D6D0] px-1 py-1 w-12 text-gray-800 ${isToday ? 'bg-[#FFF3C4] font-extrabold' : (isSunday ? 'bg-red-50' : 'bg-[#F3F3EF]')} ${isFirstDayOfMonth ? 'bg-blue-100' : ''}`}>
                                            <span className={isSunday ? 'text-red-600 font-bold' : ''}>
                                                {isToday ? '오늘' : label}
                                            </span>
                                            {isToday && <span className="block text-[9px] font-normal text-gray-700">{d.dateObj.getMonth() + 1}.{d.dateObj.getDate()}</span>}
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {sortedHouses.map((house, index) => {
                                const isStreetStart = streetRowInfo.starts[index];
                                const rowSpan = streetRowInfo.spans[index];
                                const isAirbnb = house.houseType === 'airbnb';
                                const isFirstAirbnb = isAirbnb && (index === 0 || sortedHouses[index - 1].houseType !== 'airbnb');
                                const isFirstGuesthouse = !isAirbnb && index === 0;
                                const isLastOfType = index === sortedHouses.length - 1 || (sortedHouses[index + 1].houseType === 'airbnb') !== isAirbnb;
                                const typeTotals = isAirbnb ? columnTotalsByType.airbnb : columnTotalsByType.guesthouse;

                                return (
                                    <React.Fragment key={house.id}>
                                    {isFirstGuesthouse && hasAirbnbRows && (
                                        <tr>
                                            <td colSpan={4 + dates.length} className="border border-[#D6D6D0] py-1 px-2 text-left text-xs font-bold text-[#1E5A3A] bg-[#DFF1E6]">
                                                게스트하우스 (Guesthouse) · {guesthouseRowCount}채
                                            </td>
                                        </tr>
                                    )}
                                    {isFirstAirbnb && (
                                        <tr>
                                            <td colSpan={4 + dates.length} className="border border-[#D6D6D0] py-1 px-2 text-left text-xs font-bold text-[#5E4A84] bg-[#EADFF8]">
                                                에어비앤비 (Airbnb) · {airbnbRowCount}채
                                            </td>
                                        </tr>
                                    )}
                                    <tr className={isAirbnb ? 'bg-[#FBF8FE]' : undefined}>
                                        <td className={`border border-[#D6D6D0] py-1 font-medium ${isAirbnb ? 'bg-[#EADFF8] text-[#5E4A84]' : hasAirbnbRows ? 'bg-[#DFF1E6] text-[#1E5A3A]' : 'text-gray-800'}`}>{index + 1}</td>

                                        {isStreetStart && (
                                            <td
                                                rowSpan={rowSpan}
                                                className={`border border-[#D6D6D0] py-1 font-bold align-middle ${isAirbnb ? 'bg-[#F4EEFC] text-[#5E4A84]' : 'bg-white text-gray-800'}`}
                                            >
                                                <div className="leading-tight text-xs">
                                                    {streetLabel(house.street)}<br/>
                                                    <span className="text-[9px] text-gray-500 font-normal">{house.street}</span>
                                                </div>
                                            </td>
                                        )}

                                        <td
                                            className={`border border-[#D6D6D0] py-1 font-bold cursor-pointer ${isAirbnb ? 'bg-[#F4EEFC] text-[#5E4A84] hover:bg-[#EADFF8]' : 'text-gray-800 hover:bg-gray-100'}`}
                                            onClick={() => {
                                                setEditingHouse(house);
                                                setSelectedDateForModal(todayStr);
                                            }}
                                            title={`[${streetLabel(house.street)} ${house.number}호]\n\n[메모]\n${house.memo?.text || '(메모 없음)'}\n\n(클릭하여 관리)`}
                                        >
                                            <div className="leading-tight">{house.number}</div>
                                            {editingBedsHouseId === house.id ? (
                                                <input
                                                    type="number"
                                                    inputMode="numeric"
                                                    min={0}
                                                    max={99}
                                                    autoFocus
                                                    value={bedsDraft}
                                                    aria-label={`${house.number}호 침대 수`}
                                                    onClick={e => e.stopPropagation()}
                                                    onChange={e => setBedsDraft(e.target.value)}
                                                    onBlur={() => saveBeds(house)}
                                                    onKeyDown={e => {
                                                        if (e.key === 'Enter') { e.preventDefault(); saveBeds(house); }
                                                        if (e.key === 'Escape') setEditingBedsHouseId(null);
                                                    }}
                                                    className="mt-0.5 w-10 h-6 text-center text-[11px] font-bold border border-primary-500 rounded bg-white text-gray-900 focus:outline-none"
                                                />
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={e => { e.stopPropagation(); startEditBeds(house); }}
                                                    title="침대 수 입력 (Camas)"
                                                    className={`mt-0.5 inline-flex items-center gap-0.5 px-1 rounded text-[10px] leading-4 font-semibold ${house.beds ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'text-gray-400 border border-dashed border-gray-300'} hover:border-primary-500`}
                                                >
                                                    <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 18V6"/><path d="M2 14h20v4"/><path d="M22 14v-2a3 3 0 0 0-3-3h-8v5"/><circle cx="6.5" cy="10.5" r="1.5"/></svg>
                                                    {house.beds ? house.beds : '+'}
                                                </button>
                                            )}
                                        </td>

                                        <td className="border border-[#D6D6D0] py-1 px-1 text-left align-middle bg-white">
                                            {(() => {
                                                const todayStr = dates[0].dateStr;
                                                const activeGuests = house.guests.filter(guest => {
                                                    const isResident = isCheckedInNow(guest) && (!guest.checkOutDate || guest.checkOutDate > todayStr);
                                                    const isArriving = !isCheckedInNow(guest) && guest.checkInDate === todayStr;
                                                    return isResident || isArriving;
                                                });

                                                return activeGuests.map((g, i) => (
                                                    <div key={i} className="mb-1 last:mb-0 leading-tight">
                                                        <div className="text-[11px] font-bold text-gray-800 truncate">{g.guestName}</div>
                                                        {g.guestCompany && <div className="text-[9px] text-gray-600 truncate">{g.guestCompany}</div>}
                                                    </div>
                                                ));
                                            })()}
                                        </td>

                                        {dates.map((d, i) => {
                                            const isTodayColumn = d.dateStr === realTodayStr;
                                            const dateStr = d.dateStr;
                                            const isSunday = d.dateObj.getDay() === 0;
                                            const palette = isAirbnb ? SHEET_BAR_COLORS.airbnb : SHEET_BAR_COLORS.guesthouse;
                                            const layout = barLayout[house.id] || { stays: [], lanes: 1 };
                                            // 이 날짜에 걸쳐 있는 숙박 (입실일 ~ 출국일, 출국일 포함)
                                            const segs = layout.stays.filter(s => s.start <= dateStr && (!s.end || s.end >= dateStr));
                                            const guestsInCell: Guest[] = segs.flatMap(s => s.guests);
                                            const stayingNames = segs.filter(s => s.end !== dateStr).flatMap(s => s.guests.map(g => g.guestName));
                                            const checkoutNames = segs.filter(s => s.end === dateStr).flatMap(s => s.guests.map(g => `${g.guestName}(${g.numberOfGuests})`));

                                            let cellClass = "border border-[#D6D6D0] p-0 relative align-middle cursor-pointer transition-colors hover:bg-gray-100 group ";
                                            const hasCheckout = segs.some(s => s.end === dateStr);
                                            // 입실일 칸: 초록 파스텔 (같은 날 다른 손님 출국이면 왼쪽 반 분홍 · 오른쪽 반 초록)
                                            const hasCheckin = segs.some(s => s.start === dateStr);
                                            const cellBg = hasCheckin && hasCheckout
                                                ? `linear-gradient(90deg, ${SHEET_CHECKOUT_BG} 50%, ${SHEET_CHECKIN_BG} 50%)`
                                                : hasCheckin ? SHEET_CHECKIN_BG : undefined;
                                            if (!cellBg && hasCheckout) cellClass += "bg-[#FDE3DC]";
                                            else if (isTodayColumn) cellClass += "bg-[#FFFBEA]";
                                            else if (isSunday) cellClass += "bg-[#FDF6F6]";

                                            const houseTitle = `${streetLabel(house.street)} ${house.number}호`;
                                            const memoContent = house.memo?.text ? house.memo.text : "없음";
                                            const guestListStr = stayingNames.length > 0 ?
                                                `\n[투숙객]\n- ${stayingNames.map(name => {
                                                    const g = house.guests.find(gst => gst.guestName === name);
                                                    return g && g.memo ? `${name} (📝 ${g.memo})` : name;
                                                }).join('\n- ')}`
                                                : '';
                                            const checkoutStr = checkoutNames.length > 0 ? `\n[퇴실 예정]\n- ${checkoutNames.join('\n- ')}` : '';
                                            const fullTooltip = `[${houseTitle}]\n날짜: ${d.dateStr}\n\n[메모]\n${memoContent}\n${guestListStr}${checkoutStr}\n\n(클릭하여 관리)`;
                                            const laneH = 100 / layout.lanes;

                                            return (
                                                <td
                                                    key={d.dateStr}
                                                    className={cellClass}
                                                    style={{ height: layout.lanes > 1 ? layout.lanes * 24 + 8 : 40, background: cellBg }}
                                                    onClick={() => {
                                                        setEditingHouse(house);
                                                        setSelectedDateForModal(d.dateStr);
                                                    }}
                                                    data-house-id={house.id}
                                                    data-date={d.dateStr}
                                                    title={fullTooltip}
                                                >
                                                    {/* 숙박 막대: 입실일부터 출국일까지 이어지는 띠 */}
                                                    {segs.map(s => {
                                                        const isStart = s.start === dateStr;
                                                        const isEnd = s.end === dateStr;
                                                        const showLabel = isStart || i === 0;
                                                        // 같은 날 앞 손님 출국 + 다음 손님 입실이면 칸을 반씩 나눔
                                                        const startsAfterTurnover = isStart && layout.stays.some(o => o !== s && o.lane === s.lane && o.end === dateStr);
                                                        const endsBeforeTurnover = isEnd && layout.stays.some(o => o !== s && o.lane === s.lane && o.start === dateStr);
                                                        const pending = s.pending;
                                                        const bw = '1.5px';
                                                        return (
                                                            <div
                                                                key={s.key}
                                                                className="absolute z-10 flex items-center overflow-hidden whitespace-nowrap font-bold pointer-events-none"
                                                                style={{
                                                                    top: `calc(${s.lane * laneH}% + 5px)`,
                                                                    height: `calc(${laneH}% - 10px)`,
                                                                    left: isStart ? (startsAfterTurnover ? '50%' : '3px') : '-1px',
                                                                    right: isEnd ? (endsBeforeTurnover ? '50%' : '3px') : '-1px',
                                                                    background: pending ? 'transparent' : palette.bg, // 입실 예정 막대는 속이 비어 칸 색(입실일 초록 등)이 보임
                                                                    color: palette.fg,
                                                                    borderStyle: pending ? 'dashed' : 'none',
                                                                    borderColor: palette.fg,
                                                                    borderWidth: pending ? `${bw} ${isEnd ? bw : '0'} ${bw} ${isStart ? bw : '0'}` : 0,
                                                                    borderRadius: `${isStart ? 6 : 0}px ${isEnd ? 6 : 0}px ${isEnd ? 6 : 0}px ${isStart ? 6 : 0}px`,
                                                                    fontSize: 11,
                                                                    paddingLeft: showLabel ? 4 : 0,
                                                                    justifyContent: isEnd && !showLabel ? 'flex-end' : 'flex-start',
                                                                }}
                                                            >
                                                                {showLabel && !(isEnd && isStart && endsBeforeTurnover) && <span>{s.people}명</span>}
                                                                {isEnd && <span className="text-[9px] text-red-600 ml-auto pr-0.5">{endsBeforeTurnover ? '◀' : '◀출국'}</span>}
                                                            </div>
                                                        );
                                                    })}

                                                    {/* Hover Action Button for Invoice */}
                                                    {guestsInCell.length > 0 && (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                if (guestsInCell.length === 1) {
                                                                    setInvoicePopoutGuest(guestsInCell[0]);
                                                                } else {
                                                                    setInvoiceGuestSelection({ house, guests: guestsInCell });
                                                                }
                                                            }}
                                                            className="absolute top-0 right-0 p-0.5 bg-white/90 border border-indigo-100 shadow-sm opacity-0 group-hover:opacity-100 transition-all z-20 hover:bg-indigo-50 text-indigo-600 print:hidden hover:scale-110 rounded-bl-md flex items-center justify-center"
                                                            style={{ maxHeight: '40%', aspectRatio: '1/1' }}
                                                            title={`인보이스 발행 (${guestsInCell.length}명)`}
                                                        >
                                                            <DocumentTextIcon className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                    {/* 구분별 소계: 각 묶음의 마지막 집 바로 아래 */}
                                    {hasAirbnbRows && isLastOfType && (
                                        <tr className="font-bold">
                                            <td colSpan={4} className={`border border-[#D6D6D0] py-1.5 text-right px-4 text-sm font-extrabold ${isAirbnb ? 'bg-[#EADFF8] text-[#5E4A84]' : 'bg-[#EEF8F1] text-[#1E5A3A]'}`}>
                                                {isAirbnb ? '에어비앤비 소계' : '게스트하우스 소계'}
                                            </td>
                                            {typeTotals.map((total, i) => (
                                                <td key={i} className={`border border-[#D6D6D0] py-1.5 text-[15px] font-extrabold ${isAirbnb ? 'text-[#5E4A84]' : 'text-[#1E5A3A]'} ${dates[i].dateStr === realTodayStr ? (isAirbnb ? 'bg-[#DCCBF3]' : 'bg-[#CFEADB]') : (isAirbnb ? 'bg-[#F4EEFC]' : 'bg-[#F6FBF8]')}`}>
                                                    {total > 0 ? total : ''}
                                                </td>
                                            ))}
                                        </tr>
                                    )}
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                        <tfoot className="bg-[#F3F3EF] font-bold border-t-2 border-[#BDBDB5]">
                            <tr>
                                <td colSpan={4} className="border border-[#D6D6D0] py-2 text-right px-4 text-gray-800 text-sm font-extrabold">{hasAirbnbRows ? '전체 합계 (Total)' : '합계 (Total)'}</td>
                                {columnTotalsByType.all.map((total, i) => (
                                    <td key={i} className={`border border-[#D6D6D0] py-2 text-gray-800 text-[15px] font-extrabold ${dates[i].dateStr === realTodayStr ? 'bg-[#FFF3C4]' : ''}`}>
                                        {total > 0 ? total : ''}
                                    </td>
                                ))}
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );

    const renderModals = () => (
        <>
            {editingHouse && (
                <ManageHouseModal
                    house={editingHouse}
                    cars={cars}
                    onClose={() => setEditingHouse(null)}
                    onSave={updateHouse}
                    updateCar={updateCar}
                    checkInGuest={checkInGuest}
                    initialDate={selectedDateForModal}
                    allHouses={houses}
                    moveGuest={moveGuest}
                    onGenerateInvoice={onGenerateInvoice}
                />
            )}
            {invoicePopoutGuest && (
                <PopoutWindow title={`Invoice - ${invoicePopoutGuest.guestName}`} onClose={() => setInvoicePopoutGuest(null)}>
                    <InvoiceGenerator
                        onBack={() => setInvoicePopoutGuest(null)}
                        houses={houses}
                        cars={cars}
                        initialGuest={invoicePopoutGuest}
                    />
                </PopoutWindow>
            )}
            {invoiceGuestSelection && (
                <Modal isOpen={true} onClose={() => setInvoiceGuestSelection(null)} title="인보이스 발행 대상 선택" size="sm">
                    <div className="space-y-2">
                        <p className="text-sm text-gray-500 mb-4">
                            {streetLabel(invoiceGuestSelection.house.street)} {invoiceGuestSelection.house.number}호의 대상 고객을 선택해주세요.
                        </p>
                        {invoiceGuestSelection.guests.map(guest => (
                            <button
                                key={guest.id}
                                onClick={() => {
                                    setInvoicePopoutGuest(guest);
                                    setInvoiceGuestSelection(null);
                                }}
                                className="w-full text-left p-3 bg-gray-50 hover:bg-indigo-50 border border-gray-200 rounded-lg flex justify-between items-center group transition-colors"
                            >
                                <div>
                                    <span className="font-bold text-gray-800 block">{guest.guestName}</span>
                                    {guest.guestCompany && <span className="text-xs text-gray-500">{guest.guestCompany}</span>}
                                </div>
                                <ArrowLeftIcon className="w-4 h-4 text-gray-300 group-hover:text-indigo-500 rotate-180" />
                            </button>
                        ))}
                    </div>
                </Modal>
            )}
        </>
    );

    if (isPopout) {
        return (
            <>
                {/* Popout Window Portal */}
                <PopoutWindow title="일별 객실 현황 - 늘봄" onClose={() => setIsPopout(false)}>
                    {renderSheetContent()}
                    {renderModals()}
                </PopoutWindow>

                {/* Main Window Placeholder to keep React Tree alive */}
                <Modal isOpen={true} onClose={onClose} size="sm" title="외부 창 열림">
                    {/* ... (Existing Placeholder Content) ... */}
                    <div className="text-center py-8">
                        <div className="mb-4">
                            <DocumentTextIcon className="w-12 h-12 text-indigo-500 mx-auto" />
                        </div>
                        <h3 className="text-lg font-bold text-gray-800 mb-2">현황표가 새 창에서 열렸습니다.</h3>
                        <p className="text-sm text-gray-500 mb-6">
                            작업이 끝나면 새 창을 닫거나 아래 버튼을 눌러주세요.
                        </p>
                        <div className="flex gap-2 justify-center">
                            <button
                                onClick={() => setIsPopout(false)}
                                className="bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-bold hover:bg-gray-50"
                            >
                                여기서 다시 열기
                            </button>
                            <button
                                onClick={onClose}
                                className="bg-gray-800 text-white px-4 py-2 rounded-lg font-bold hover:bg-gray-700"
                            >
                                닫기
                            </button>
                        </div>
                    </div>
                </Modal>
            </>
        );
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="일별 객실 현황 (Hoja Diaria)" size="fullscreen" hideHeader={true}>
            {renderSheetContent()}
            {renderModals()}
        </Modal>
    );
};

export const Admin: React.FC<{
    bookings: Booking[];
    houses: House[];
    cars: Car[];
    stayHistory?: StayRecord[];
    deleteBooking: (id: string) => void;
    setAdminView: (view: AdminView) => void;
    user: User | null;
    updateHouse: (houseId: string, updatedData: Partial<Omit<House, 'id'>>) => void;
    onAssign: (booking: Booking) => void;
    registerBackHandler?: (handler: () => boolean) => void;
    unregisterBackHandler?: () => void;
    checkInGuest: (houseId: string, guestId: string) => void;
    updateCar: (id: string, data: any) => Promise<void>;
    onGenerateInvoice: (guest: Guest) => void;
    moveGuest?: (guestId: string, currentHouseId: string, targetHouseId: string) => Promise<void>;
}> = ({ bookings, houses, cars, stayHistory = [], deleteBooking, setAdminView, user, updateHouse, onAssign, registerBackHandler, unregisterBackHandler, checkInGuest, updateCar, onGenerateInvoice, moveGuest }) => {
    // ... (Admin component implementation unchanged from previous context, repeating here for completeness of file if needed, but only partial change is safer if file is huge. I will provide the full file content as requested by system instruction.)
    const [isTotalGuestsModalOpen, setIsTotalGuestsModalOpen] = useState(false);
    const [isAddAdminModalOpen, setIsAddAdminModalOpen] = useState(false);
    const [isOccupancySheetOpen, setIsOccupancySheetOpen] = useState(false);

    // New State for Monthly Stats Modal
    const [isYearlyStatsModalOpen, setIsYearlyStatsModalOpen] = useState(false);

    useEffect(() => {
        const hasOpenModal = isTotalGuestsModalOpen || isAddAdminModalOpen || isOccupancySheetOpen || isYearlyStatsModalOpen;

        if (hasOpenModal && registerBackHandler) {
            registerBackHandler(() => {
                if (isTotalGuestsModalOpen) setIsTotalGuestsModalOpen(false);
                else if (isAddAdminModalOpen) setIsAddAdminModalOpen(false);
                else if (isYearlyStatsModalOpen) setIsYearlyStatsModalOpen(false);
                else if (isOccupancySheetOpen) setIsOccupancySheetOpen(false);
                return true;
            });
        } else if (unregisterBackHandler) {
            unregisterBackHandler();
        }
    }, [isTotalGuestsModalOpen, isAddAdminModalOpen, isOccupancySheetOpen, isYearlyStatsModalOpen, registerBackHandler, unregisterBackHandler]);

    // 입실 중인 게스트하우스 (에어비앤비 제외)
    const occupiedGuesthouses = useMemo(
        () => houses.filter(h => h.houseType !== 'airbnb' && h.guests.some(g => isCheckedInNow(g))),
        [houses]
    );

    const pendingBookings = bookings.filter(b => b.status === 'pending');
    const rentedCars = cars.filter(c => c.status === 'rented');

    const masterStayList = useMemo(() => {
        const staysMap = new Map<string, { guestName: string; numberOfGuests: number; checkInDate: string; checkOutDate: string; isOngoing: boolean }>();
        const getKey = (name: string, date: string) => `${name.trim().toLowerCase()}_${date}`;

        bookings.forEach(b => {
            if (b.status === 'confirmed' && b.guestName && b.arrivalDate) {
                const key = getKey(b.guestName, b.arrivalDate);
                staysMap.set(key, {
                    guestName: b.guestName,
                    numberOfGuests: Number(b.numberOfGuests) || 1,
                    checkInDate: b.arrivalDate,
                    checkOutDate: b.departureDate,
                    isOngoing: false
                });
            }
        });

        stayHistory.forEach(h => {
            if (h.guestName && h.checkInDate) {
                const key = getKey(h.guestName, h.checkInDate);
                staysMap.set(key, {
                    guestName: h.guestName,
                    numberOfGuests: Number(h.numberOfGuests) || 1,
                    checkInDate: h.checkInDate,
                    checkOutDate: h.checkOutDate,
                    isOngoing: false
                });
            }
        });

        houses.forEach(h => {
            h.guests.forEach(g => {
                if (g.guestName && g.checkInDate) {
                    const key = getKey(g.guestName, g.checkInDate);
                    const numGuests = Number(g.numberOfGuests) || 1;

                    staysMap.set(key, {
                        guestName: g.guestName,
                        numberOfGuests: numGuests,
                        checkInDate: g.checkInDate,
                        checkOutDate: g.checkOutDate,
                        isOngoing: !g.checkOutDate
                    });
                }
            });
        });

        return Array.from(staysMap.values());
    }, [houses, bookings, stayHistory]);

    // Calculate Monthly Statistics for Modal
    const monthlyStats = useMemo(() => {
        const stats: Record<string, Record<string, number>> = {}; // { '2024': { '01': 10, '02': 15 ... } }

        masterStayList.forEach(stay => {
            if (!stay.checkInDate) return;
            const [year, month] = stay.checkInDate.split('-');
            if (year && month) {
                if (!stats[year]) stats[year] = {};
                if (!stats[year][month]) stats[year][month] = 0;
                stats[year][month] += stay.numberOfGuests;
            }
        });

        // Convert to Array for rendering and sort descending by year
        return Object.keys(stats).sort((a, b) => b.localeCompare(a)).map(year => {
            const monthlyData = Object.keys(stats[year]).sort().map(month => ({
                month: month,
                count: stats[year][month]
            }));

            const total = monthlyData.reduce((sum, item) => sum + item.count, 0);
            const maxCount = Math.max(...monthlyData.map(m => m.count), 1); // Avoid div by zero

            return {
                year,
                total,
                months: monthlyData.map(m => ({ ...m, maxRatio: m.count / maxCount }))
            };
        });
    }, [masterStayList]);

    const totalYearlyVisitors = useMemo(() => {
        return masterStayList.reduce((sum: number, stay) => sum + (stay.numberOfGuests || 1), 0);
    }, [masterStayList]);

    const pendingBookingsCount = pendingBookings.length;
    const hasPendingBookings = pendingBookingsCount > 0;

    // Daily Stats Calculation for the new Occupancy Sheet Card
    const todayStats = useMemo(() => {
        const todayStr = getMexicoDateString();
        let checkIns = 0;
        let checkOuts = 0;
        let totalOccupants = 0;

        houses.forEach(h => {
            h.guests.forEach(g => {
                const guests = Number(g.numberOfGuests) || 1;
                // Currently checked in
                if (isCheckedInNow(g)) {
                    totalOccupants += guests;
                }
                // Scheduled Check-in Today
                if (g.checkInDate === todayStr) {
                    checkIns += guests;
                }
                // Scheduled Check-out Today
                if (g.checkOutDate === todayStr) {
                    checkOuts += guests;
                }
            })
        })
        return { checkIns, checkOuts, totalOccupants };
    }, [houses]);

    const handleYearlyStatsClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsYearlyStatsModalOpen(true);
    };

  return (
    <div className="space-y-8">

      {/* 오늘 할 일 */}
      <TodayTasks houses={houses} bookings={bookings} setAdminView={setAdminView} checkInGuest={checkInGuest} />

      {/* Main Action Button for Integrated Management */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-lg font-semibold mb-4 text-gray-700">관리 시스템 (Sistema de Gestión)</h3>
        <button
            onClick={() => setAdminView('integratedManagement')}
            className="w-full relative group bg-gradient-to-r from-gray-800 to-gray-700 text-white rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 flex items-center justify-between overflow-hidden"
        >
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform duration-500">
                <AdjustmentsHorizontalIcon className="w-32 h-32" />
            </div>

            <div className="flex items-center gap-5 relative z-10">
                <div className="bg-white/10 p-4 rounded-full backdrop-blur-sm">
                    <AdjustmentsHorizontalIcon className="w-8 h-8 text-white" />
                </div>
                <div className="text-left">
                    <h2 className="text-2xl font-bold">통합 관리 센터</h2>
                    <p className="text-gray-300 text-sm mt-1">예약, 객실, 차량, 공과금 등 모든 관리 기능을 한곳에서 확인하세요.</p>
                </div>
            </div>

            {hasPendingBookings && (
                <div className="relative z-10 flex items-center gap-2 bg-red-500 text-white px-4 py-2 rounded-full font-bold shadow-md animate-pulse">
                    <BellIcon className="w-5 h-5" />
                    <span>신규 요청 {pendingBookingsCount}건</span>
                </div>
            )}

            <div className="relative z-10 bg-white/20 p-2 rounded-full group-hover:bg-white/30 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
            </div>
        </button>
      </div>

      {/* NEW: Occupancy Sheet Card with Real-time Stats */}
      <div
            className="w-full bg-white p-6 rounded-lg shadow-md cursor-pointer hover:shadow-lg transition-all duration-200 group text-left border border-gray-100"
            onClick={() => setIsOccupancySheetOpen(true)}
        >
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-700 flex items-center gap-2">
                    <DocumentTextIcon className="w-6 h-6 text-gray-500"/>
                    일별 객실 현황표 (Hoja Diaria)
                </h3>
                <span className="text-sm text-primary-600 font-medium group-hover:underline">열기 &gt;</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 mt-2">
                <div
                    onClick={handleYearlyStatsClick}
                    className="bg-gray-100 border border-gray-200 rounded-lg p-3 text-center cursor-pointer hover:bg-gray-200 transition-colors relative z-10"
                >
                    <div className="text-gray-500 mb-1 flex justify-center"><CalendarIcon className="w-5 h-5" /></div>
                    <div className="text-2xl font-bold text-gray-900 leading-none">{totalYearlyVisitors}</div>
                    <div className="text-[10px] sm:text-xs font-bold text-gray-600 mt-1">연간 방문자</div>
                </div>
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-center">
                    <div className="text-blue-500 mb-1 flex justify-center"><UserIcon className="w-5 h-5" /></div>
                    <div className="text-2xl font-bold text-blue-900 leading-none">{todayStats.totalOccupants}</div>
                    <div className="text-[10px] sm:text-xs font-bold text-blue-600 mt-1">현재 총원</div>
                </div>
                <div className="bg-green-50 border border-green-100 rounded-lg p-3 text-center">
                    <div className="text-green-500 mb-1 flex justify-center"><LoginIcon className="w-5 h-5" /></div>
                    <div className="text-2xl font-bold text-green-900 leading-none">{todayStats.checkIns}</div>
                    <div className="text-[10px] sm:text-xs font-bold text-green-600 mt-1">금일 입실</div>
                </div>
                <div className="bg-red-50 border border-red-100 rounded-lg p-3 text-center">
                    <div className="text-red-500 mb-1 flex justify-center"><LogoutIcon className="w-5 h-5" /></div>
                    <div className="text-2xl font-bold text-red-900 leading-none">{todayStats.checkOuts}</div>
                    <div className="text-[10px] sm:text-xs font-bold text-red-600 mt-1">금일 퇴실</div>
                </div>
            </div>
            <div className="mt-3 text-[10px] text-gray-400 text-center flex items-center justify-center gap-1">
                <PrinterIcon className="w-3 h-3" /> 인쇄 가능 (Excel Style View)
            </div>
        </div>

      {/* Shortcuts Grid: Invoice, Housing & Car Management */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Invoice Management */}
        <button
            onClick={() => setAdminView('invoice')}
            className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 text-left flex flex-col justify-between group h-full"
        >
            <div className="flex items-center gap-3 mb-2">
                <div className="p-3 bg-teal-100 rounded-full text-teal-600 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                     <DocumentTextIcon className="w-8 h-8" />
                </div>
                <div>
                    <h3 className="text-xl font-bold text-gray-800 group-hover:text-teal-700">인보이스 발행</h3>
                    <p className="text-sm text-gray-500">Facturación</p>
                </div>
            </div>
            <p className="text-gray-600 text-sm mt-2">인보이스를 생성하고 관리합니다.</p>
        </button>

        {/* Housing Management */}
        <button
            onClick={() => setAdminView('management')}
            className="bg-white p-6 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 text-left flex flex-col justify-between group h-full"
        >
            <div className="flex items-center gap-3 mb-2">
                <div className="p-3 bg-emerald-100 rounded-full text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                     <HomeModernIcon className="w-8 h-8" />
                </div>
                <div>
                    <h3 className="text-xl font-bold text-gray-800 group-hover:text-emerald-700">주택 관리</h3>
                    <p className="text-sm text-gray-500">Gestión de Casas</p>
                </div>
            </div>
            <p className="text-gray-600 text-sm mt-2">전체 게스트하우스 및 에어비앤비의 입/퇴실 현황을 관리합니다.</p>
        </button>

        {/* Car Rental Status */}
        <button
            onClick={() => setAdminView('carManagement')}
            className="bg-white p-4 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 text-left flex flex-col h-full group overflow-hidden"
        >
            <div className="flex items-center gap-3 mb-3">
                <div className="p-2 bg-blue-100 rounded-full text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0">
                     <CarIcon className="w-6 h-6" />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-gray-800 group-hover:text-blue-700">렌터카 현황</h3>
                    <p className="text-xs text-gray-500">Estado de Coches</p>
                </div>
            </div>

            <div className="flex-1 w-full bg-gray-50 rounded-lg p-2 border border-gray-100 min-h-[220px] flex flex-col justify-start overflow-hidden">
                {rentedCars.length > 0 ? (
                    <div className="w-full h-full overflow-y-auto custom-scrollbar pr-1">
                        <div className="grid grid-cols-4 gap-1.5 auto-rows-min">
                            {rentedCars.map(car => (
                                <div key={car.id} className="bg-white rounded border border-gray-200 p-1 shadow-sm flex flex-col justify-center h-14 items-center hover:border-blue-400 transition-colors gap-0.5">
                                    <span className="font-bold text-[10px] text-gray-800 truncate w-full text-center leading-tight" title={car.model}>
                                        {car.model}
                                    </span>
                                    <span className="text-[8px] text-gray-400 font-mono leading-none">
                                        {car.plateNumber?.slice(-4)}
                                    </span>
                                    <span className="text-[9px] font-bold text-blue-600 truncate w-full text-center leading-tight" title={car.currentGuest}>
                                        {car.currentGuest || '미정'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400 text-sm py-2">
                        <CheckCircleIcon className="w-5 h-5 mb-1 opacity-50" />
                        <span>현재 대여 중인 차량이 없습니다.</span>
                        <span className="text-xs">(Todos disponibles)</span>
                    </div>
                )}
            </div>
        </button>
      </div>

      {/* Admin Settings */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h3 className="text-lg font-semibold mb-4 text-gray-700">관리자 설정 (Admin)</h3>
        <div className="space-y-3">
          <div className="flex items-center text-sm">
            <p className="text-gray-600 w-32">현재 로그인:</p>
            <p className="font-semibold text-gray-800">{user?.email}</p>
          </div>
          <button
            onClick={() => setIsAddAdminModalOpen(true)}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            새 관리자 추가 (Nuevo Admin)
          </button>
        </div>
      </div>

      {/* Modals */}
      <Modal
        isOpen={isAddAdminModalOpen}
        onClose={() => setIsAddAdminModalOpen(false)}
        title="관리자 추가 (Agregar Admin)"
      >
        <div className="text-sm text-gray-700 space-y-4">
          <p>
            보안을 위해 새 관리자는 <strong>Firebase 콘솔</strong>에서 직접 추가해야 합니다.
          </p>
          <ol className="list-decimal list-inside space-y-2 pl-2">
            <li>Firebase 콘솔 접속 &rarr; '늘봄 게스트하우스' 프로젝트</li>
            <li><strong>Authentication</strong> &rarr; <strong>Users</strong> 탭</li>
            <li><strong>[+ 사용자 추가]</strong> 버튼 클릭</li>
            <li>이메일/비밀번호 입력 후 추가</li>
          </ol>
        </div>
      </Modal>

      <Modal
        isOpen={isTotalGuestsModalOpen}
        onClose={() => setIsTotalGuestsModalOpen(false)}
        title="현재 입실 현황 (게스트하우스)"
        size="md"
      >
        {occupiedGuesthouses.length > 0 ? (
            <ul className="space-y-4 text-base">
              {occupiedGuesthouses.map((house) => (
                <li key={house.id}>
                  <p className="font-bold text-gray-800">{streetLabel(house.street)} {house.number}호</p>
                  <ul className="pl-4 mt-1 space-y-1 text-gray-600">
                    {house.guests.map((guest) => (
                      <li key={guest.id} className={!isCheckedInNow(guest) ? 'text-amber-600' : ''}>
                        - {guest.guestName || guest.guestCompany || '정보 없음'} ({guest.numberOfGuests}명)
                        {!isCheckedInNow(guest) && <span className="text-[10px] bg-amber-100 text-amber-700 px-1 rounded ml-1 font-bold">대기</span>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
        ) : (
            <p className="text-gray-500 text-center py-4">현재 입실 중인 인원이 없습니다.</p>
        )}
      </Modal>

      <MonthlyStatsModal
        isOpen={isYearlyStatsModalOpen}
        onClose={() => setIsYearlyStatsModalOpen(false)}
        stats={monthlyStats}
      />

      <OccupancySheetModal
        isOpen={isOccupancySheetOpen}
        onClose={() => setIsOccupancySheetOpen(false)}
        houses={houses}
        cars={cars}
        updateHouse={updateHouse}
        checkInGuest={checkInGuest}
        updateCar={updateCar}
        onGenerateInvoice={onGenerateInvoice}
        moveGuest={moveGuest}
      />
    </div>
  );
};
