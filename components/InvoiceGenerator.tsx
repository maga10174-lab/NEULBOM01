
import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeftIcon, PrinterIcon, TrashIcon, CalculatorIcon, UserIcon, HomeModernIcon, CarIcon, FireIcon, CheckCircleIcon, ArrowUpTrayIcon, ArrowDownTrayIcon, DocumentTextIcon, ArrowUpIcon, ArrowDownIcon, SparkleIcon, NavigationIcon, BuildingIcon, PencilIcon, PlusIcon, PaperAirplaneIcon } from './icons';
import type { House, Car, Guest } from '../types';
import { db } from '../services/firebase';
import { collection, addDoc, getDocs, query, orderBy, where, serverTimestamp, deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { Modal } from './Modal';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { getRates } from '../services/exchangeRates';
import { showToast } from '../services/toast';

interface InvoiceItem {
    id: string;
    type: 'lodging' | 'car' | 'general' | 'misc';
    description: string;
    startDate?: string;
    endDate?: string;
    person: number;
    days: number;
    unitPrice: number;
    currency?: 'USD' | 'MXN'; // Added currency selection
}

interface InvoiceData {
    date: string;
    folio: string;
    reference: string;
    companyName: string;
    clientName: string; 
    clientRfc: string; 
    facturaName: string;
    rfc: string;
    exchangeRate: number; 
    krwRate: number; 
    krwMxnRate: number; // New field for MXN -> KRW rate
    currencyMode: 'MXN' | 'USD' | 'KRW';
    paymentMethod: 'CARD' | 'CASH';
    includeIva: boolean;
}

interface InvoiceSettings {
    footerNotes: string[];
}

interface InvoiceGeneratorProps {
    onBack: () => void;
    houses: House[];
    cars: Car[];
    initialGuest?: Guest | null;
}

const generateId = () => {
    return window.crypto.randomUUID ? window.crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).substr(2));
};

const defaultFooterNotes = [
    "* 렌터카(55USD) 보험료가 포함된 금액입니다.",
    "* 2026년 부터 숙박비 10USD 인상됩니다.",
    "* 달러대비 페소 환율은 {exchangeRate}으로 적용되었습니다.",
    "* 한화로 결제 시 페소대비 한화 환율 {krwMxnRate}으로계산됩니다."
];

// Custom Rounding Logic: <= 0.5 -> 0.5, > 0.5 -> 1.0
const applyCustomRounding = (value: number) => {
    const integerPart = Math.floor(value);
    const decimalPart = parseFloat((value - integerPart).toFixed(4)); // Avoid floating point errors

    if (decimalPart === 0) return value;
    if (decimalPart <= 0.5) return integerPart + 0.5;
    return integerPart + 1.0;
};

const InvoiceGenerator: React.FC<InvoiceGeneratorProps> = ({ onBack, houses, cars, initialGuest }) => {
    const formatDisplayDate = (dateStr: string) => {
        if (!dateStr) return '';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

        const [year, month, day] = dateStr.split('-');
        const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
        const monthIndex = parseInt(month, 10) - 1;
        const monthName = monthNames[monthIndex] || month;
        return `${day}-${monthName}-${year}`;
    };

    const parseLegacyDate = (dateStr: string) => {
        const parts = dateStr.split('-');
        if (parts.length === 3 && parts[1].length === 3) {
             const day = parts[0];
             const monthName = parts[1];
             const year = parts[2];
             const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
             const monthIndex = monthNames.indexOf(monthName.toUpperCase());
             if (monthIndex !== -1) {
                 const month = String(monthIndex + 1).padStart(2, '0');
                 return `${year}-${month}-${day}`;
             }
        }
        return dateStr;
    };

    const getTodayString = () => {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const calculateDays = (startStr?: string, endStr?: string) => {
        if (!startStr || !endStr) return 1;
        const start = new Date(startStr);
        const end = new Date(endStr);
        const diffTime = end.getTime() - start.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays > 0 ? diffDays : 1; 
    };

    const [invoiceData, setInvoiceData] = useState<InvoiceData>({
        date: getTodayString(),
        folio: 'HA2026008',
        reference: '',
        companyName: '',
        clientName: '',
        clientRfc: 'XEXX010101000',
        facturaName: 'dongkeun ha', 
        rfc: 'HADO780119MT0',
        exchangeRate: 18.5,
        krwRate: 1480, // 18.5 * 80
        krwMxnRate: 80, // Default rate
        currencyMode: 'MXN',
        paymentMethod: 'CARD',
        includeIva: true, // Default to true as requested
    });

    const [items, setItems] = useState<InvoiceItem[]>([
        { 
            id: '1', 
            type: 'lodging',
            description: '1인 숙박 (Hospedaje 1 persona)', 
            startDate: getTodayString(),
            endDate: getTodayString(),
            person: 1, 
            days: 1, 
            unitPrice: 80,
            currency: 'USD'
        }
    ]);
    
    // Settings for Invoice Notes
    const [invoiceSettings, setInvoiceSettings] = useState<InvoiceSettings>({
        footerNotes: defaultFooterNotes
    });
    const [isNotesConfigOpen, setIsNotesConfigOpen] = useState(false);
    const [isSavingSettings, setIsSavingSettings] = useState(false);

    const [searchTerm, setSearchTerm] = useState('');
    const [matchingGuests, setMatchingGuests] = useState<Guest[]>([]);
    const [showGuestDropdown, setShowGuestDropdown] = useState(false);

    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [historyList, setHistoryList] = useState<any[]>([]);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);

    const [isBasicInfoOpen, setIsBasicInfoOpen] = useState(false);
    const [isIssuerInfoOpen, setIsIssuerInfoOpen] = useState(false);

    const invoiceRef = useRef<HTMLDivElement>(null);
    const [isPdfGenerating, setIsPdfGenerating] = useState(false);

    const [liveRates, setLiveRates] = useState<{ KRW: number; MXN: number } | null>(null);
    const [isLoadingRates, setIsLoadingRates] = useState(false);

    useEffect(() => {
        fetchRates(false); // 열 때는 실시간 환율을 보여주기만 함 (인보이스 환율은 '적용'을 눌러야 바뀜)
        fetchInvoiceSettings();
    }, []);

    // ── 일행(일부 먼저 출국으로 나눈 손님) 인보이스: 한 장으로 합치기 / 사람별로 따로 ──
    const [partyMembers, setPartyMembers] = useState<Guest[]>([]);
    const [invoiceMode, setInvoiceMode] = useState<'combined' | 'single'>('single');
    const [singleTargetId, setSingleTargetId] = useState<string | null>(null);
    const autoItemIds = useRef<Set<string>>(new Set());

    const fillFromGuests = (guests: Guest[], client: Guest) => {
        setInvoiceData(prev => ({
            ...prev,
            clientName: client.guestName.replace(/ 일행$/, ''),
            companyName: client.guestCompany || prev.companyName,
        }));
        const ordered = [...guests].sort((a, b) => (a.checkOutDate || '9999').localeCompare(b.checkOutDate || '9999') * -1);
        const lodging: InvoiceItem[] = ordered.map(g => {
            const n = g.numberOfGuests || 1;
            const start = g.checkInDate || getTodayString();
            const end = g.checkOutDate || getTodayString();
            return {
                id: generateId(),
                type: 'lodging',
                description: `${n}인 숙박 (Hospedaje ${n} pax)`,
                startDate: start,
                endDate: end,
                person: n,
                days: calculateDays(start, end),
                unitPrice: 80,
                currency: 'USD',
            };
        });
        const names = new Set(guests.map(g => g.guestName));
        const carItems: InvoiceItem[] = cars
            .filter(c => c.status === 'rented' && c.currentGuest && names.has(c.currentGuest))
            .map(c => {
                const cs = c.rentalDate || getTodayString();
                const ce = getTodayString();
                return { id: generateId(), type: 'car', description: `렌트카 (Renta de Auto) - ${c.model}`, startDate: cs, endDate: ce, person: 1, days: calculateDays(cs, ce), unitPrice: 50, currency: 'USD' };
            });
        const fresh = [...lodging, ...carItems];
        // 이전에 자동으로 넣은 항목만 바꿔 끼움 (직접 추가한 항목은 유지)
        const prevIds = autoItemIds.current;
        autoItemIds.current = new Set(fresh.map(i => i.id));
        setItems(prev => {
            const kept = prev.filter(i => i.id !== '1' && !prevIds.has(i.id));
            return [...kept, ...fresh];
        });
    };

    useEffect(() => {
        if (!initialGuest) return;
        let cancelled = false;
        setPartyMembers([]);
        setInvoiceMode('single');
        setSingleTargetId(initialGuest.id);
        fillFromGuests([initialGuest], initialGuest);

        const pid = initialGuest.partyId;
        if (!pid) return;
        (async () => {
            const inHouses = houses.flatMap(h => h.guests || []).filter(g => g.partyId === pid);
            let fromHistory: Guest[] = [];
            try {
                // 이미 먼저 출국해 퇴실 처리된 일행도 포함
                const snap = await getDocs(query(collection(db, 'stay_history'), where('partyId', '==', pid)));
                fromHistory = snap.docs.map(d => {
                    const r = d.data() as any;
                    return { id: `hist_${d.id}`, guestName: r.guestName || '', guestCompany: r.guestCompany || '', numberOfGuests: r.numberOfGuests || 1, checkInDate: r.checkInDate || '', checkOutDate: r.checkOutDate || '', rentalCar: '', partyId: pid } as Guest;
                });
            } catch (e) {
                console.error('일행 이력 불러오기 실패', e);
            }
            if (cancelled) return;
            const members = [...inHouses, ...fromHistory];
            if (!members.some(m => m.id === initialGuest.id)) members.unshift(initialGuest);
            if (members.length < 2) return;
            setPartyMembers(members);
            setInvoiceMode('combined');
            const main = members.find(m => !/ 일행$/.test(m.guestName)) || initialGuest;
            fillFromGuests(members, main);
        })();
        return () => { cancelled = true; };
    }, [initialGuest]);

    const chooseCombined = () => {
        setInvoiceMode('combined');
        const main = partyMembers.find(m => !/ 일행$/.test(m.guestName)) || partyMembers[0];
        fillFromGuests(partyMembers, main);
    };
    const chooseSingle = (g: Guest) => {
        setInvoiceMode('single');
        setSingleTargetId(g.id);
        fillFromGuests([g], g);
    };

    useEffect(() => {
        if (searchTerm) {
            const allGuests = houses.flatMap(h => h.guests).filter(g => 
                (g.guestName && g.guestName.includes(searchTerm)) || 
                (g.guestCompany && g.guestCompany.includes(searchTerm))
            );
            const uniqueGuests = Array.from(new Map(allGuests.map(item => [item.guestName + item.guestCompany, item])).values());
            setMatchingGuests(uniqueGuests);
            setShowGuestDropdown(true);
        } else {
            setMatchingGuests([]);
            setShowGuestDropdown(false);
        }
    }, [searchTerm, houses]);

    const fetchRates = async (apply: boolean) => {
        setIsLoadingRates(true);
        let rates: { KRW: number; MXN: number } | null = null;
        try {
            const r = await getRates();
            rates = { KRW: r.krw, MXN: r.mxn };
        } catch {
            rates = null; // 환율을 못 받으면 '-' 표시, 인보이스 환율은 그대로
        }
        if (rates) {
            setLiveRates(rates);
        }
        if (rates && apply) {
            
            // Calculate and apply rounding logic to all rates
            const rawExchangeRate = rates.MXN;
            const rawKrwRate = rates.KRW;
            const rawKrwMxnRate = rates.MXN > 0 ? rates.KRW / rates.MXN : 0;

            const finalExchangeRate = applyCustomRounding(rawExchangeRate);
            const finalKrwRate = applyCustomRounding(rawKrwRate);
            const finalKrwMxnRate = applyCustomRounding(rawKrwMxnRate);

            setInvoiceData(prev => ({
                ...prev,
                exchangeRate: finalExchangeRate, // USD to MXN
                krwRate: finalKrwRate,      // USD to KRW
                krwMxnRate: finalKrwMxnRate > 0 ? finalKrwMxnRate : prev.krwMxnRate
            }));
        }
        setIsLoadingRates(false);
    };

    const fetchInvoiceSettings = async () => {
        try {
            const docRef = doc(db, 'settings', 'invoice');
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const data = docSnap.data();
                // Check if data is in new format (array) or old format
                if (data.footerNotes && Array.isArray(data.footerNotes)) {
                    setInvoiceSettings({ footerNotes: data.footerNotes });
                } else {
                    // Fallback or migration if needed, otherwise use default
                    setInvoiceSettings({ footerNotes: defaultFooterNotes });
                }
            }
        } catch (error) {
            console.error("Error fetching invoice settings:", error);
        }
    };

    const saveInvoiceSettings = async () => {
        setIsSavingSettings(true);
        try {
            const docRef = doc(db, 'settings', 'invoice');
            await setDoc(docRef, invoiceSettings, { merge: true });
            showToast("안내 문구 설정이 저장되었습니다.");
        } catch (error) {
            console.error("Error saving invoice settings:", error);
            showToast("설정 저장 중 오류가 발생했습니다.");
        } finally {
            setIsSavingSettings(false);
        }
    };

    const handleNoteChange = (index: number, value: string) => {
        const newNotes = [...invoiceSettings.footerNotes];
        newNotes[index] = value;
        setInvoiceSettings({ footerNotes: newNotes });
    };

    const handleAddNote = () => {
        setInvoiceSettings(prev => ({
            footerNotes: [...prev.footerNotes, ""]
        }));
    };

    const handleDeleteNote = (index: number) => {
        const newNotes = invoiceSettings.footerNotes.filter((_, i) => i !== index);
        setInvoiceSettings({ footerNotes: newNotes });
    };

    const handleSelectGuest = (guest: Guest) => {
        setInvoiceData(prev => ({
            ...prev,
            clientName: guest.guestName,
            companyName: guest.guestCompany || prev.companyName,
        }));
        
        const guestCount = guest.numberOfGuests || 1;
        const startDate = guest.checkInDate || getTodayString();
        const endDate = guest.checkOutDate || getTodayString();
        const stayDays = calculateDays(startDate, endDate);

        const lodgingItem: InvoiceItem = {
            id: generateId(),
            type: 'lodging',
            description: `${guestCount}인 숙박 (Hospedaje ${guestCount} pax)`,
            startDate: startDate,
            endDate: endDate,
            person: guestCount,
            days: stayDays,
            unitPrice: 80,
            currency: 'USD'
        };
        
        const rentalCar = cars.find(c => c.currentGuest === guest.guestName && c.status === 'rented');
        let carItem: InvoiceItem | null = null;
        
        if (rentalCar) {
             const carStart = rentalCar.rentalDate || getTodayString();
             const carEnd = getTodayString();
             const rentalDays = calculateDays(carStart, carEnd);
             
             carItem = {
                 id: generateId(),
                 type: 'car',
                 description: `렌트카 (Renta de Auto) - ${rentalCar.model}`,
                 startDate: carStart,
                 endDate: carEnd,
                 person: 1,
                 days: rentalDays,
                 unitPrice: 50,
                 currency: 'USD'
             };
        }

        setItems(prev => {
            const newItems = [...prev.filter(i => i.id !== '1'), lodgingItem]; 
            if (carItem) newItems.push(carItem);
            return newItems;
        });
        
        setShowGuestDropdown(false);
        setSearchTerm('');
    };

    const handleDataChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value, type, checked } = e.target;
        
        setInvoiceData(prev => {
            const newValue = type === 'checkbox' ? checked : (type === 'number' ? (parseFloat(value) || 0) : value);
            const newState = { ...prev, [name]: newValue };

            // Rate Sync Logic with Custom Rounding
            if (type === 'number') {
                if (name === 'exchangeRate') {
                    // Update krwRate based on new exchangeRate and current krwMxnRate
                    const rawKrwRate = newState.exchangeRate * newState.krwMxnRate;
                    newState.krwRate = applyCustomRounding(rawKrwRate);
                } else if (name === 'krwMxnRate') {
                    // Update krwRate based on current exchangeRate and new krwMxnRate
                    const rawKrwRate = newState.exchangeRate * newState.krwMxnRate;
                    newState.krwRate = applyCustomRounding(rawKrwRate);
                } else if (name === 'krwRate') {
                    // Update krwMxnRate based on new krwRate and current exchangeRate
                    // Avoid division by zero
                    if (newState.exchangeRate > 0) {
                        const rawKrwMxnRate = newState.krwRate / newState.exchangeRate;
                        newState.krwMxnRate = applyCustomRounding(rawKrwMxnRate);
                    }
                }
            }

            return newState;
        });
    };

    const handleItemChange = (id: string, field: keyof InvoiceItem, value: string | number) => {
        setItems(prev => prev.map(item => {
            if (item.id === id) {
                const updatedItem = { ...item, [field]: value };
                
                if (field === 'person' && typeof value === 'number' && item.type === 'lodging') {
                    updatedItem.description = `${value}인 숙박 (Hospedaje ${value} pax)`;
                }

                if (field === 'startDate' || field === 'endDate') {
                    if (updatedItem.startDate && updatedItem.endDate) {
                        updatedItem.days = calculateDays(updatedItem.startDate, updatedItem.endDate);
                    }
                }
                
                return updatedItem;
            }
            return item;
        }));
    };
    
    const addLodgingItem = () => {
        setItems(prev => [...prev, { 
            id: generateId(), 
            type: 'lodging',
            description: '1인 숙박 (Hospedaje 1 pax)', 
            startDate: getTodayString(),
            endDate: getTodayString(),
            person: 1, 
            days: 1, 
            unitPrice: 80,
            currency: 'USD'
        }]);
    };

    const addCarItem = () => {
        setItems(prev => [...prev, { 
            id: generateId(), 
            type: 'car',
            description: '렌트카 (Renta de Auto)', 
            startDate: getTodayString(),
            endDate: getTodayString(),
            person: 1, 
            days: 1, 
            unitPrice: 50,
            currency: 'USD'
        }]);
    };

    const addMealItem = () => {
        setItems(prev => [...prev, { id: generateId(), type: 'general', description: '식대 (Alimentos)', person: 1, days: 1, unitPrice: 15, currency: 'USD' }]);
    };

    const addMiscItem = () => {
        setItems(prev => [...prev, { 
            id: generateId(), 
            type: 'misc', 
            description: '외부 서비스/대행 (Servicios Externos)', 
            person: 1, 
            days: 1, 
            unitPrice: 0,
            currency: 'USD'
        }]);
    };

    const addCommuteItem = () => {
        setItems(prev => [...prev, { 
            id: generateId(), 
            type: 'general', 
            description: '출/퇴근 지원 (Transporte Diario)', 
            person: 1, 
            days: 1, 
            unitPrice: 15,
            currency: 'USD'
        }]);
    };

    const removeItem = (id: string) => {
        setItems(prev => prev.filter(item => item.id !== id));
    };

    // Calculation Logic
    const subTotalUSD = items.reduce((sum, item) => {
        let price = item.unitPrice;
        // Convert MXN to USD for total calculation
        if (item.currency === 'MXN' && invoiceData.exchangeRate > 0) {
            price = item.unitPrice / invoiceData.exchangeRate;
        }
        return sum + (price * item.days * item.person);
    }, 0);
    
    let displaySubTotal = 0;
    let displayIva = 0;
    let displayGross = 0;
    let displayFee = 0;
    let displayTotal = 0;
    let currencySymbol = '$';
    let currencyCode = 'MXN';

    if (invoiceData.currencyMode === 'USD') {
        currencyCode = 'USD';
        currencySymbol = '$';
        displaySubTotal = subTotalUSD;
    } else if (invoiceData.currencyMode === 'KRW') {
        currencyCode = 'KRW';
        currencySymbol = '₩';
        displaySubTotal = subTotalUSD * invoiceData.krwRate;
    } else {
        // MXN
        currencyCode = 'MXN';
        currencySymbol = '$';
        displaySubTotal = subTotalUSD * invoiceData.exchangeRate;
    }

    // USD Calculation for display (IVA, Gross, Fee)
    const ivaUSD = invoiceData.includeIva ? subTotalUSD * 0.16 : 0;
    const grossUSD = subTotalUSD + ivaUSD;
    const feeUSD = invoiceData.paymentMethod === 'CARD' ? grossUSD * 0.05 : 0;
    const finalTotalUSD = grossUSD + feeUSD;
    // Calculate total in MXN for display in header regardless of selection
    const finalTotalMXN = finalTotalUSD * invoiceData.exchangeRate;

    // IVA Calculation (16%)
    if (invoiceData.includeIva) {
        displayIva = displaySubTotal * 0.16;
    }
    
    displayGross = displaySubTotal + displayIva;

    // Card Fee Calculation (5% on Gross)
    if (invoiceData.paymentMethod === 'CARD') {
        displayFee = displayGross * 0.05;
    }

    displayTotal = displayGross + displayFee;

    // KRW Total Calculation for display
    let displayTotalInKRW = 0;
    if (invoiceData.currencyMode === 'KRW') {
        displayTotalInKRW = displayTotal;
    } else if (invoiceData.currencyMode === 'USD') {
        displayTotalInKRW = displayTotal * invoiceData.krwRate;
    } else {
        displayTotalInKRW = displayTotal * invoiceData.krwMxnRate;
    }

    const formatCurrency = (amount: number, currency: string) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount).replace('MX', '').replace('US', '').replace('KR', '').trim();
    };

    const formattedTotal = formatCurrency(displayTotal, currencyCode);
    const totalSizeClass = formattedTotal.length > 12 ? 'text-[10px]' : formattedTotal.length > 10 ? 'text-xs' : 'text-sm';

    const formatRangeDate = (dateStr?: string) => {
        if (!dateStr) return '';
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            return `${parts[1]}/${parts[2]}`;
        }
        return '';
    };

    const handlePrint = () => {
        window.print();
    };

    const handleShareInvoice = async () => {
        if (!invoiceRef.current) return;
        setIsPdfGenerating(true);
        let clone: HTMLElement | null = null;

        try {
            const element = invoiceRef.current;
            clone = element.cloneNode(true) as HTMLElement;
            clone.style.transform = 'none';
            clone.style.margin = '0';
            clone.style.position = 'fixed';
            clone.style.left = '-9999px';
            clone.style.top = '0';
            clone.style.zIndex = '-9999';
            clone.style.width = '210mm';
            clone.style.minHeight = '297mm';
            
            document.body.appendChild(clone);

            const canvas = await html2canvas(clone, {
                scale: 2, 
                useCORS: true, 
                logging: false,
                backgroundColor: '#ffffff'
            });

            canvas.toBlob(async (blob) => {
                if (!blob) {
                    showToast('이미지 생성 실패');
                    setIsPdfGenerating(false);
                    return;
                }
                
                const safeName = (invoiceData.clientName || 'Client').replace(/[\/\\:*?"<>|]/g, '');
                const file = new File([blob], `Invoice_${safeName}.png`, { type: 'image/png' });
                
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    try {
                        await navigator.share({
                            files: [file],
                            title: 'Invoice',
                            text: `Invoice for ${invoiceData.clientName}`
                        });
                    } catch (error: any) {
                        if (error.name !== 'AbortError') {
                            console.error('Share failed', error);
                        }
                    }
                } else {
                    try {
                        const item = new ClipboardItem({ 'image/png': blob });
                        await navigator.clipboard.write([item]);
                        showToast('이미지가 클립보드에 복사되었습니다. (Copiado al portapapeles)');
                    } catch (err) {
                        showToast('공유 기능을 지원하지 않는 브라우저입니다. PDF 저장을 이용해주세요.');
                    }
                }
                setIsPdfGenerating(false);
            }, 'image/png');

        } catch (error) {
            console.error('Share Gen Error:', error);
            showToast('이미지 생성에 실패했습니다.');
            setIsPdfGenerating(false);
        } finally {
            if (clone && document.body.contains(clone)) {
                document.body.removeChild(clone);
            }
        }
    };

    const handleDownloadPDF = async () => {
        if (!invoiceRef.current) return;
        setIsPdfGenerating(true);
        let clone: HTMLElement | null = null;

        try {
            const element = invoiceRef.current;
            
            clone = element.cloneNode(true) as HTMLElement;
            clone.style.transform = 'none';
            clone.style.margin = '0';
            clone.style.position = 'fixed';
            clone.style.left = '-9999px';
            clone.style.top = '0';
            clone.style.zIndex = '-9999';
            clone.style.width = '210mm';
            clone.style.minHeight = '297mm';
            
            document.body.appendChild(clone);

            const canvas = await html2canvas(clone, {
                scale: 2, 
                useCORS: true, 
                logging: false,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.95); 
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            
            const imgWidth = canvas.width;
            const imgHeight = canvas.height;
            
            // Calculate dimensions to fit exactly on one A4 page maintaining aspect ratio
            const ratio = imgWidth / imgHeight;
            
            let renderWidth = pdfWidth;
            let renderHeight = renderWidth / ratio;
            
            // If the scaled height is taller than the page, fit to height instead to ensure single page
            if (renderHeight > pdfHeight) {
                renderHeight = pdfHeight;
                renderWidth = renderHeight * ratio;
            }
            
            // Center horizontally if scaled down by height
            const xOffset = (pdfWidth - renderWidth) / 2;
            const yOffset = 0; // Top align

            pdf.addImage(imgData, 'JPEG', xOffset, yOffset, renderWidth, renderHeight);

            const month = invoiceData.date.split('-')[1] || '00';
            const safeClientName = (invoiceData.clientName || 'Client').replace(/[\/\\:*?"<>|]/g, '');
            pdf.save(`Invoice_${safeClientName}님_${month}월.pdf`);

        } catch (error) {
            console.error('PDF Gen Error:', error);
            showToast('PDF 생성에 실패했습니다. (Error al generar PDF)');
        } finally {
            if (clone && document.body.contains(clone)) {
                document.body.removeChild(clone);
            }
            setIsPdfGenerating(false);
        }
    };

    const handleSaveToCloud = async () => {
        if (!invoiceData.clientName) {
            showToast('고객 성함(Client Name)을 입력해주세요.');
            return;
        }
        try {
            // Sanitize data
            const cleanData = JSON.parse(JSON.stringify({
                ...invoiceData,
                items,
                totalAmount: displayTotal,
                currencyCode: currencyCode
            }));

            cleanData.createdAt = serverTimestamp();

            await addDoc(collection(db, 'invoices'), cleanData);
            showToast('인보이스가 저장되었습니다.');
        } catch (error) {
            console.error("Error saving invoice:", error);
            showToast('저장 중 오류가 발생했습니다. (데이터 형식을 확인해주세요)');
        }
    };

    const fetchHistory = async () => {
        setIsLoadingHistory(true);
        try {
            const q = query(collection(db, 'invoices'), orderBy('createdAt', 'desc'));
            const querySnapshot = await getDocs(q);
            const list = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setHistoryList(list);
            setIsHistoryOpen(true);
        } catch (error) {
            console.error("Error fetching history:", error);
            showToast('기록을 불러오는 중 오류가 발생했습니다.');
        } finally {
            setIsLoadingHistory(false);
        }
    };

    const loadInvoice = (data: any) => {
        setInvoiceData({
            date: parseLegacyDate(data.date), 
            folio: data.folio,
            reference: data.reference,
            companyName: data.companyName,
            clientName: data.clientName,
            clientRfc: data.clientRfc || 'XEXX010101000',
            facturaName: data.facturaName,
            rfc: data.rfc,
            exchangeRate: Number(data.exchangeRate),
            krwRate: Number(data.krwRate || 1470),
            krwMxnRate: Number(data.krwMxnRate || 80),
            currencyMode: data.currencyMode || 'MXN',
            paymentMethod: data.paymentMethod || 'CARD',
            includeIva: data.includeIva ?? true,
        });
        setItems(data.items);
        setIsHistoryOpen(false);
    };

    const deleteHistoryItem = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (window.confirm('이 기록을 삭제하시겠습니까?')) {
            try {
                await deleteDoc(doc(db, 'invoices', id));
                setHistoryList(prev => prev.filter(item => item.id !== id));
            } catch (error) {
                console.error("Error deleting invoice:", error);
            }
        }
    };

    // Helper to replace placeholders and highlight text
    const processFooterNote = (text: string) => {
        // 1. Variable Substitution
        let processed = text
            .replace('{exchangeRate}', invoiceData.exchangeRate.toFixed(2))
            .replace('{krwMxnRate}', invoiceData.krwMxnRate.toString());
            // Add more substitutions if needed

        // 2. Highlighting (55USD, 10USD)
        const parts = processed.split(/(55USD|10USD)/gi);
        return parts.map((part, index) => {
            if (part.toUpperCase() === '55USD' || part.toUpperCase() === '10USD') {
                return <span key={index} className="font-bold text-sm">{part}</span>;
            }
            return part;
        });
    };

    return (
        <div className="h-full flex flex-col bg-gray-50 font-sans">
            <style>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    body { -webkit-print-color-adjust: exact; margin: 0; padding: 0; background: white; }
                    .print-hidden { display: none !important; }
                    .print-visible { display: block !important; width: 210mm; min-height: 297mm; margin: 0 auto; padding: 15mm; overflow: visible; }
                    .invoice-wrapper { box-shadow: none; border: none; width: 100%; height: auto; padding: 0; margin: 0; transform: none !important; }
                    .bg-gray-300 { background-color: #d1d5db !important; }
                    .bg-green-brand { background-color: #166534 !important; }
                    .bg-yellow-300 { background-color: #fde047 !important; }
                    .text-blue-invoice { color: #1d4ed8 !important; }
                    .text-black { color: #000000 !important; }
                    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                }
                .text-blue-invoice { color: #1d4ed8; }
                
                .invoice-table th {
                    background-color: #d1d5db; 
                    border: 1px solid #000;
                    color: #000;
                    padding: 8px 4px;
                    font-weight: 800; 
                    text-align: center;
                    font-size: 11px;
                }
                .invoice-table td {
                    border: 1px solid #000;
                    color: #000;
                    padding: 6px 4px;
                    font-size: 12px;
                    vertical-align: middle;
                    font-weight: 600;
                }

                @keyframes fade-in-down {
                    0% { opacity: 0; transform: translateY(-10px); }
                    100% { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in-down {
                    animation: fade-in-down 0.3s ease-out forwards;
                }

                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: rgba(0,0,0,0.05);
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(0,0,0,0.2);
                    border-radius: 3px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: rgba(0,0,0,0.3);
                }
            `}</style>

            <div className="print-hidden bg-white border-b px-4 py-3 flex flex-wrap justify-between items-center shrink-0 sticky top-0 z-30 shadow-sm gap-2">
                <div className="flex items-center gap-2">
                    <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors">
                        <ArrowLeftIcon className="w-6 h-6" />
                    </button>
                    <div>
                        <h2 className="text-lg font-bold text-gray-800 leading-tight">인보이스 (Facturación)</h2>
                        <p className="text-xs text-gray-500">PDF 저장 및 공유</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={fetchHistory}
                        className="flex items-center gap-1 bg-white border border-gray-300 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-50 text-sm font-bold transition-colors"
                    >
                        <ArrowDownTrayIcon className="w-4 h-4" /> <span className="hidden sm:inline">목록</span>
                    </button>
                    <button 
                        onClick={handleSaveToCloud}
                        className="flex items-center gap-1 bg-indigo-100 text-indigo-800 border border-indigo-200 px-3 py-2 rounded-lg hover:bg-indigo-200 text-sm font-bold transition-colors"
                    >
                        <ArrowUpTrayIcon className="w-4 h-4" /> <span className="hidden sm:inline">DB저장</span>
                    </button>
                    <button 
                        onClick={handleShareInvoice}
                        disabled={isPdfGenerating}
                        className="flex items-center gap-1 bg-yellow-400 text-black px-4 py-2 rounded-lg hover:bg-yellow-500 shadow-md transition-colors text-sm font-bold disabled:bg-gray-400"
                    >
                        <PaperAirplaneIcon className="w-4 h-4 transform -rotate-45" /> <span className="hidden sm:inline">공유 (Compartir)</span>
                    </button>
                    <button 
                        onClick={handleDownloadPDF} 
                        disabled={isPdfGenerating}
                        className="flex items-center gap-1 bg-teal-600 text-white px-4 py-2 rounded-lg hover:bg-teal-700 shadow-md transition-colors text-sm font-bold disabled:bg-gray-400"
                    >
                        <DocumentTextIcon className="w-4 h-4" /> <span className="hidden sm:inline">{isPdfGenerating ? '생성...' : 'PDF'}</span>
                    </button>
                    <button onClick={handlePrint} className="flex items-center gap-1 bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-800 shadow-md transition-colors text-sm font-bold">
                        <PrinterIcon className="w-4 h-4" /> <span className="hidden sm:inline">인쇄</span>
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col md:flex-row relative h-[calc(100vh-8rem)] bg-gray-100 md:bg-transparent">
                <div className="print-hidden w-full md:w-[320px] lg:w-[360px] xl:w-[400px] bg-slate-50 border-r border-gray-300 flex flex-col z-20 shadow-xl overflow-y-auto custom-scrollbar h-full shrink-0 overscroll-contain pb-24">
                    <div className="p-4 space-y-4">
                        
                        {/* Real-time Exchange Rates */}
                        <div className="bg-emerald-50 p-3 rounded-xl border-2 border-emerald-300 relative shadow-sm">
                            <div className="flex justify-between items-center mb-2">
                                <h3 className="text-xs font-extrabold text-emerald-900 uppercase flex items-center gap-1">
                                    실시간 환율 (Tasas en Vivo)
                                    {isLoadingRates && <span className="animate-spin ml-1 text-emerald-600">⟳</span>}
                                </h3>
                                <button 
                                    onClick={() => fetchRates(true)} 
                                    className="text-[10px] text-emerald-600 hover:text-emerald-800 hover:underline"
                                    disabled={isLoadingRates}
                                    title="실시간 환율을 반올림해 아래 인보이스 환율에 넣습니다"
                                >
                                    인보이스에 적용
                                </button>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-2">
                                <div className="bg-white p-2 rounded border border-emerald-200 flex flex-col items-center">
                                    <span className="text-[9px] text-emerald-600 font-bold">USD → KRW</span>
                                    <span className="font-mono text-sm font-extrabold text-gray-800">
                                        {liveRates ? `₩${liveRates.KRW.toLocaleString()}` : '-'}
                                    </span>
                                </div>
                                <div className="bg-white p-2 rounded border border-emerald-200 flex flex-col items-center">
                                    <span className="text-[9px] text-emerald-600 font-bold">USD → MXN</span>
                                    <span className="font-mono text-sm font-extrabold text-gray-800">
                                        {liveRates ? `$${liveRates.MXN.toLocaleString()}` : '-'}
                                    </span>
                                </div>
                                <div className="col-span-2 bg-white p-2 rounded border border-emerald-200 flex flex-col items-center mt-1">
                                    <span className="text-[9px] text-emerald-600 font-bold">1 MXN (페소) → KRW (원)</span>
                                    <span className="font-mono text-sm font-extrabold text-gray-800">
                                        {liveRates ? `₩${(liveRates.KRW / liveRates.MXN).toFixed(2)}` : '-'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {partyMembers.length > 1 && (
                            <div className="bg-rose-50 p-3 rounded-xl border-2 border-rose-300 shadow-sm">
                                <div className="text-xs font-extrabold text-rose-900 mb-1">
                                    일행 {partyMembers.length}건 · 총 {partyMembers.reduce((t, m) => t + (m.numberOfGuests || 1), 0)}명 (일부 먼저 출국)
                                </div>
                                <div className="grid grid-cols-2 gap-1.5 mb-2">
                                    <button
                                        onClick={chooseCombined}
                                        className={`py-2 rounded-lg text-xs font-extrabold border-2 ${invoiceMode === 'combined' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-rose-700 border-rose-300'}`}
                                    >
                                        한 장으로 합치기
                                    </button>
                                    <button
                                        onClick={() => chooseSingle(partyMembers.find(m => m.id === singleTargetId) || partyMembers[0])}
                                        className={`py-2 rounded-lg text-xs font-extrabold border-2 ${invoiceMode === 'single' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-rose-700 border-rose-300'}`}
                                    >
                                        사람별로 따로
                                    </button>
                                </div>
                                <div className="space-y-1">
                                    {partyMembers.map(m => {
                                        const active = invoiceMode === 'combined' || singleTargetId === m.id;
                                        return (
                                            <button
                                                key={m.id}
                                                onClick={() => chooseSingle(m)}
                                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg border text-left text-xs ${active ? 'bg-white border-rose-400' : 'bg-rose-50/40 border-rose-100 text-gray-400'}`}
                                                title="이 사람만 인보이스 만들기"
                                            >
                                                <span className="font-bold">{m.guestName} · {m.numberOfGuests || 1}명</span>
                                                <span className="font-mono text-[11px]">{(m.checkInDate || '').slice(5)} ~ {(m.checkOutDate || '미정').slice(5)}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <p className="text-[10px] text-rose-700 mt-1.5">사람별로 따로: 위 목록에서 이름을 누르면 그 사람 몫만 만들어집니다.</p>
                            </div>
                        )}

                        <div className="bg-indigo-200 p-3 rounded-xl border-2 border-indigo-400 relative shadow-sm">
                            <label className="block text-xs font-extrabold text-indigo-900 uppercase mb-2">고객 정보 불러오기 (Cargar Datos)</label>
                            <div className="relative">
                                <input 
                                    type="text" 
                                    value={searchTerm} 
                                    onChange={(e) => setSearchTerm(e.target.value)} 
                                    placeholder="이름 또는 회사명 검색..." 
                                    className="w-full border-2 border-indigo-400 rounded-lg shadow-sm focus:border-indigo-700 focus:ring-indigo-700 pl-8 py-2 text-sm font-extrabold text-black placeholder-indigo-500 bg-white"
                                />
                                <UserIcon className="absolute left-2.5 top-2.5 w-4 h-4 text-indigo-700" />
                            </div>
                            {showGuestDropdown && matchingGuests.length > 0 && (
                                <div className="absolute top-full left-0 right-0 bg-white border-2 border-indigo-400 shadow-xl rounded-lg mt-1 z-50 max-h-48 overflow-y-auto">
                                    {matchingGuests.map((guest, idx) => (
                                        <button 
                                            key={idx} 
                                            onClick={() => handleSelectGuest(guest)}
                                            className="w-full text-left px-4 py-2 hover:bg-indigo-50 text-sm border-b border-gray-100 last:border-0 transition-colors"
                                        >
                                            <div className="font-bold text-gray-900 text-sm">{guest.guestName}</div>
                                            <div className="text-[10px] text-gray-500 font-medium">{guest.guestCompany || '소속 없음'}</div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-fuchsia-200 p-3 rounded-xl border-2 border-fuchsia-400 shadow-sm">
                            <div className="flex items-center gap-2 mb-3 text-black border-b border-fuchsia-400 pb-2">
                                <div className="p-1.5 bg-fuchsia-300 rounded-lg text-black">
                                    <UserIcon className="w-4 h-4" /> 
                                </div>
                                <h3 className="text-sm font-extrabold">고객 정보 (Cliente)</h3>
                            </div>
                            <div className="space-y-3">
                                <div>
                                    <label className="block text-[10px] font-extrabold text-fuchsia-900 uppercase mb-1">회사명 (Empresa)</label>
                                    <input type="text" name="companyName" value={invoiceData.companyName} onChange={handleDataChange} className="w-full bg-white border-2 border-fuchsia-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold text-black py-2 px-2" placeholder="(주) 회사명" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-extrabold text-fuchsia-900 uppercase mb-1">성함 (Nombre Cliente)</label>
                                    <input type="text" name="clientName" value={invoiceData.clientName} onChange={handleDataChange} className="w-full bg-white border-2 border-fuchsia-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold text-black py-2 px-2" placeholder="실제 투숙객 성함" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-extrabold text-fuchsia-900 uppercase mb-1">RFC (Cliente)</label>
                                    <input type="text" name="clientRfc" value={invoiceData.clientRfc} onChange={handleDataChange} className="w-full bg-white border-2 border-fuchsia-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold text-black py-2 px-2" placeholder="Optional" />
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-50 p-3 rounded-xl border-2 border-slate-300">
                            <div className="flex flex-col gap-3 mb-4">
                                <h3 className="text-sm font-extrabold text-slate-800 border-b-2 border-slate-300 pb-2 mb-2">청구 항목 추가 (Agregar Items)</h3>
                                <div className="grid grid-cols-2 gap-2">
                                    <button onClick={addLodgingItem} className="flex items-center justify-center gap-1.5 bg-emerald-100 text-emerald-900 border-2 border-emerald-400 rounded-lg py-2.5 text-xs font-extrabold hover:bg-emerald-200 transition-colors shadow-sm">
                                        <HomeModernIcon className="w-3.5 h-3.5" /> 숙박 (Lodging)
                                    </button>
                                    <button onClick={addCarItem} className="flex items-center justify-center gap-1.5 bg-blue-100 text-blue-900 border-2 border-blue-400 rounded-lg py-2.5 text-xs font-extrabold hover:bg-blue-200 transition-colors shadow-sm">
                                        <CarIcon className="w-3.5 h-3.5" /> 렌트카 (Car)
                                    </button>
                                    <button onClick={addMealItem} className="flex items-center justify-center gap-1.5 bg-orange-100 text-orange-900 border-2 border-orange-400 rounded-lg py-2.5 text-xs font-extrabold hover:bg-orange-200 transition-colors shadow-sm">
                                        <FireIcon className="w-3.5 h-3.5" /> 식대 (Meals)
                                    </button>
                                    <button onClick={addCommuteItem} className="flex items-center justify-center gap-1.5 bg-purple-100 text-purple-900 border-2 border-purple-400 rounded-lg py-2.5 text-xs font-extrabold hover:bg-purple-200 transition-colors shadow-sm">
                                        <NavigationIcon className="w-3.5 h-3.5" /> 출/퇴근 (Transporte)
                                    </button>
                                </div>
                                <button onClick={addMiscItem} className="w-full flex items-center justify-center gap-1.5 bg-indigo-100 text-indigo-900 border-2 border-indigo-400 rounded-lg py-3 text-xs font-extrabold hover:bg-indigo-200 transition-colors shadow-sm mt-2">
                                    <SparkleIcon className="w-4 h-4" /> 외부 서비스 / 기타 (Servicios Externos)
                                </button>
                            </div>

                            <div className="space-y-3 pb-4">
                                {items.map((item, index) => (
                                    <div key={item.id} className={`p-3 bg-white rounded-xl border-2 shadow-md relative group ${
                                        item.type === 'misc' 
                                        ? 'border-indigo-300 border-l-8 border-l-indigo-600' 
                                        : 'border-slate-300 border-l-8 border-l-blue-600'
                                    }`}>
                                        <button onClick={() => removeItem(item.id)} className="absolute top-2 right-2 p-1 text-gray-400 hover:text-red-600 hover:bg-red-100 rounded-md transition-colors">
                                            <TrashIcon className="w-4 h-4" />
                                        </button>
                                        
                                        <div className="mb-3 pr-6">
                                            <label className={`block text-[10px] font-extrabold uppercase mb-1 ${item.type === 'misc' ? 'text-indigo-600' : 'text-slate-500'}`}>
                                                {item.type === 'misc' ? '서비스 내용 (Descripción del Servicio)' : '내용 (Descripción)'}
                                            </label>
                                            <input type="text" value={item.description} onChange={(e) => handleItemChange(item.id, 'description', e.target.value)} className="w-full bg-slate-50 border-2 border-slate-300 rounded-md shadow-sm focus:border-blue-600 focus:ring-blue-600 text-sm font-extrabold text-black py-1.5 px-2" placeholder="항목 설명" />
                                        </div>
                                        
                                        {(item.type === 'lodging' || item.type === 'car' || item.type === 'misc') && (
                                            <div className="mb-3 grid grid-cols-2 gap-2 bg-blue-100 p-2 rounded-lg border-2 border-blue-300">
                                                <div className="relative">
                                                    <label className="block text-[9px] font-extrabold text-blue-900 uppercase mb-1">시작일 (Desde)</label>
                                                    <div className="relative">
                                                        <input 
                                                            type="date" 
                                                            value={item.startDate || ''} 
                                                            onChange={(e) => handleItemChange(item.id, 'startDate', e.target.value)} 
                                                            className="w-full bg-white border-2 border-blue-300 rounded shadow-sm text-xs font-extrabold text-black py-1 px-1"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="relative">
                                                    <label className="block text-[9px] font-extrabold text-blue-900 uppercase mb-1">종료일 (Hasta)</label>
                                                    <div className="relative">
                                                        <input 
                                                            type="date" 
                                                            value={item.endDate || ''} 
                                                            onChange={(e) => handleItemChange(item.id, 'endDate', e.target.value)} 
                                                            className="w-full bg-white border-2 border-blue-300 rounded shadow-sm text-xs font-extrabold text-black py-1 px-1"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div className="grid grid-cols-3 gap-2">
                                            <div>
                                                <label className="block text-[9px] font-extrabold text-slate-500 uppercase mb-1">
                                                    {item.type === 'misc' ? '수량 (Cant)' : '인원/수량'}
                                                </label>
                                                <input type="number" value={item.person} onChange={(e) => handleItemChange(item.id, 'person', parseInt(e.target.value) || 0)} className="w-full bg-slate-50 border-2 border-slate-300 rounded-md shadow-sm focus:border-blue-600 focus:ring-blue-600 text-sm font-extrabold text-black py-1.5 text-center" />
                                            </div>
                                            <div>
                                                <label className="block text-[9px] font-extrabold text-slate-500 uppercase mb-1">일(Days)</label>
                                                <input type="number" value={item.days} onChange={(e) => handleItemChange(item.id, 'days', parseInt(e.target.value) || 0)} className="w-full bg-slate-50 border-2 border-slate-300 rounded-md shadow-sm focus:border-blue-600 focus:ring-blue-600 text-sm font-extrabold text-black py-1.5 text-center" />
                                            </div>
                                            
                                            <div>
                                                <label className={`block text-[9px] font-extrabold uppercase mb-1 ${item.type === 'misc' ? 'text-indigo-600' : 'text-slate-500'}`}>
                                                    {item.type === 'misc' ? '단가' : '단가 ($)'}
                                                </label>
                                                <div className="flex items-center gap-1">
                                                    <input 
                                                        type="number" 
                                                        value={item.unitPrice} 
                                                        onChange={(e) => handleItemChange(item.id, 'unitPrice', parseFloat(e.target.value) || 0)} 
                                                        className="w-full bg-slate-50 border-2 border-slate-300 rounded-md shadow-sm focus:border-blue-600 focus:ring-blue-600 text-sm font-extrabold text-black py-1.5 text-right font-mono" 
                                                    />
                                                    {(item.type === 'misc' || item.type === 'general') && (
                                                        <select
                                                            value={item.currency || 'USD'}
                                                            onChange={(e) => handleItemChange(item.id, 'currency', e.target.value)}
                                                            className="bg-white border-2 border-slate-300 rounded-md text-[10px] font-bold p-1 h-full text-black"
                                                        >
                                                            <option value="USD">USD</option>
                                                            <option value="MXN">MXN</option>
                                                        </select>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Currency Selection */}
                        <div className="bg-white p-3 rounded-xl border-2 border-gray-400 shadow-sm">
                            <div className="flex justify-between items-center mb-2">
                                <label className="block text-xs font-extrabold text-gray-700 uppercase">결제 통화 (Moneda)</label>
                                <label className="flex items-center gap-1.5 cursor-pointer bg-red-50 hover:bg-red-100 px-2 py-1 rounded border border-red-200 transition-colors">
                                    <input 
                                        type="checkbox" 
                                        name="includeIva" 
                                        checked={invoiceData.includeIva} 
                                        onChange={handleDataChange} 
                                        className="rounded text-red-600 focus:ring-red-500 w-4 h-4" 
                                    />
                                    <span className="text-xs font-bold text-red-700">IVA 16% 적용</span>
                                </label>
                            </div>
                            <div className="flex bg-gray-100 p-1 rounded-lg">
                                {(['MXN', 'USD', 'KRW'] as const).map(curr => (
                                    <button
                                        key={curr}
                                        onClick={() => setInvoiceData(prev => ({ ...prev, currencyMode: curr }))}
                                        className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${invoiceData.currencyMode === curr ? 'bg-black text-white shadow-md' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200'}`}
                                    >
                                        {curr}
                                    </button>
                                ))}
                            </div>
                            <p className="text-[10px] text-gray-500 mt-2 text-center">
                                * 선택한 통화로 합계 금액이 자동 계산됩니다.
                            </p>
                        </div>

                        {/* Payment Method Selection */}
                        <div className="bg-white p-3 rounded-xl border-2 border-gray-400 shadow-sm">
                            <label className="block text-xs font-extrabold text-gray-700 uppercase mb-2">결제 방식 (Método de Pago)</label>
                            <div className="flex bg-gray-100 p-1 rounded-lg">
                                <button
                                    onClick={() => setInvoiceData(prev => ({ ...prev, paymentMethod: 'CARD' }))}
                                    className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${invoiceData.paymentMethod === 'CARD' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200'}`}
                                >
                                    카드 (Tarjeta)
                                </button>
                                <button
                                    onClick={() => setInvoiceData(prev => ({ ...prev, paymentMethod: 'CASH' }))}
                                    className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${invoiceData.paymentMethod === 'CASH' ? 'bg-green-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-800 hover:bg-gray-200'}`}
                                >
                                    현금 (Efectivo)
                                </button>
                            </div>
                            <p className="text-[10px] text-gray-500 mt-2 text-center">
                                * 현금 결제 시 수수료가 부과되지 않습니다.
                            </p>
                        </div>

                        <div className="bg-gray-200 p-3 rounded-xl border-2 border-gray-400 shadow-sm transition-all duration-200">
                            <div 
                                className="flex items-center justify-between cursor-pointer select-none" 
                                onClick={() => setIsBasicInfoOpen(!isBasicInfoOpen)}
                            >
                                <div className="flex items-center gap-2 text-black">
                                    <div className="p-1.5 bg-gray-300 rounded-lg text-black">
                                        <CalculatorIcon className="w-4 h-4" />
                                    </div>
                                    <h3 className="text-sm font-extrabold">기본 정보 (Básico)</h3>
                                </div>
                                <div className="text-gray-700">
                                    {isBasicInfoOpen ? <ArrowUpIcon className="w-4 h-4"/> : <ArrowDownIcon className="w-4 h-4"/>}
                                </div>
                            </div>
                            
                            {isBasicInfoOpen && (
                                <div className="space-y-3 mt-3 pt-3 border-t border-gray-300 animate-fade-in-down">
                                    <div className="space-y-3">
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-gray-700 uppercase mb-1">날짜 (Fecha)</label>
                                            <input 
                                                type="date" 
                                                name="date" 
                                                value={invoiceData.date} 
                                                onChange={handleDataChange} 
                                                className="w-full bg-white border-2 border-gray-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold text-black py-2 px-2" 
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-gray-700 uppercase mb-1">Folio</label>
                                            <input type="text" name="folio" value={invoiceData.folio} onChange={handleDataChange} className="w-full bg-white border-2 border-gray-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold font-mono text-black py-2 px-2" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-gray-700 uppercase mb-1">참조 번호 (Ref)</label>
                                            <input type="text" name="reference" value={invoiceData.reference} onChange={handleDataChange} className="w-full bg-white border-2 border-gray-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold text-black py-2 px-2" placeholder="Optional" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-gray-700 uppercase mb-1">환율 (Tipo de Cambio)</label>
                                            <div className="relative">
                                                <span className="absolute left-2 top-2 text-gray-600 text-sm font-bold">$</span>
                                                <input type="number" name="exchangeRate" value={invoiceData.exchangeRate} onChange={handleDataChange} className="w-full bg-white border-2 border-gray-400 rounded-lg shadow-sm focus:border-black focus:ring-black pl-5 text-sm font-extrabold text-blue-800 py-2 px-2" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-gray-700 uppercase mb-1">1 MXN - KRW (페소 대비 한화)</label>
                                            <div className="relative">
                                                <span className="absolute left-2 top-2 text-gray-600 text-sm font-bold">₩</span>
                                                <input type="number" name="krwMxnRate" value={invoiceData.krwMxnRate} onChange={handleDataChange} className="w-full bg-white border-2 border-gray-400 rounded-lg shadow-sm focus:border-black focus:ring-black pl-5 text-sm font-extrabold text-blue-800 py-2 px-2" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-extrabold text-gray-700 uppercase mb-1">한화 적용 환율 (1 USD - KRW)</label>
                                            <div className="relative">
                                                <span className="absolute left-2 top-2 text-gray-600 text-sm font-bold">₩</span>
                                                <input type="number" name="krwRate" value={invoiceData.krwRate} onChange={handleDataChange} className="w-full bg-white border-2 border-gray-400 rounded-lg shadow-sm focus:border-black focus:ring-black pl-5 text-sm font-extrabold text-blue-800 py-2 px-2" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="bg-teal-200 p-3 rounded-xl border-2 border-teal-400 shadow-sm transition-all duration-200">
                            <div 
                                className="flex items-center justify-between cursor-pointer select-none"
                                onClick={() => setIsIssuerInfoOpen(!isIssuerInfoOpen)}
                            >
                                <div className="flex items-center gap-2 text-black">
                                    <div className="p-1.5 bg-teal-300 rounded-lg text-black">
                                        <CheckCircleIcon className="w-4 h-4" /> 
                                    </div>
                                    <h3 className="text-sm font-extrabold">발행 정보 (Emisor)</h3>
                                </div>
                                <div className="text-gray-700">
                                    {isIssuerInfoOpen ? <ArrowUpIcon className="w-4 h-4"/> : <ArrowDownIcon className="w-4 h-4"/>}
                                </div>
                            </div>
                            
                            {isIssuerInfoOpen && (
                                <div className="space-y-3 mt-3 pt-3 border-t border-teal-400 animate-fade-in-down">
                                    <div>
                                        <label className="block text-[10px] font-extrabold text-teal-900 uppercase mb-1">이름 (Nombre)</label>
                                        <input type="text" name="facturaName" value={invoiceData.facturaName} onChange={handleDataChange} className="w-full bg-white border-2 border-teal-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold font-mono text-black py-2 px-2" />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-extrabold text-teal-900 uppercase mb-1">RFC</label>
                                        <input type="text" name="rfc" value={invoiceData.rfc} onChange={handleDataChange} className="w-full bg-white border-2 border-teal-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-sm font-extrabold font-mono text-black py-2 px-2" />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Invoice Notes Settings Card */}
                        <div className="bg-yellow-100 p-3 rounded-xl border-2 border-yellow-400 shadow-sm transition-all duration-200">
                            <div 
                                className="flex items-center justify-between cursor-pointer select-none" 
                                onClick={() => setIsNotesConfigOpen(!isNotesConfigOpen)}
                            >
                                <div className="flex items-center gap-2 text-black">
                                    <div className="p-1.5 bg-yellow-200 rounded-lg text-black">
                                        <PencilIcon className="w-4 h-4" />
                                    </div>
                                    <h3 className="text-sm font-extrabold">안내 문구 설정 (Notas de Pie)</h3>
                                </div>
                                <div className="text-gray-700">
                                    {isNotesConfigOpen ? <ArrowUpIcon className="w-4 h-4"/> : <ArrowDownIcon className="w-4 h-4"/>}
                                </div>
                            </div>
                            
                            {isNotesConfigOpen && (
                                <div className="space-y-3 mt-3 pt-3 border-t border-yellow-300 animate-fade-in-down">
                                    <div className="space-y-2">
                                        {invoiceSettings.footerNotes.map((note, index) => (
                                            <div key={index} className="flex gap-1 items-center">
                                                <input 
                                                    type="text" 
                                                    value={note} 
                                                    onChange={(e) => handleNoteChange(index, e.target.value)}
                                                    className="w-full bg-white border-2 border-yellow-400 rounded-lg shadow-sm focus:border-black focus:ring-black text-xs font-bold text-black py-2 px-2" 
                                                />
                                                <button 
                                                    onClick={() => handleDeleteNote(index)}
                                                    className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200"
                                                >
                                                    <TrashIcon className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                    
                                    <div className="flex gap-2">
                                        <button 
                                            onClick={handleAddNote}
                                            className="flex-1 bg-green-100 hover:bg-green-200 text-green-800 font-bold py-2 rounded-lg text-xs shadow-sm transition-colors flex items-center justify-center gap-1"
                                        >
                                            <PlusIcon className="w-4 h-4" /> 줄 추가 (Agregar)
                                        </button>
                                        <button 
                                            onClick={saveInvoiceSettings}
                                            disabled={isSavingSettings}
                                            className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 rounded-lg text-xs shadow-sm transition-colors disabled:bg-gray-400"
                                        >
                                            {isSavingSettings ? '저장 중...' : '저장 (Guardar)'}
                                        </button>
                                    </div>
                                    <div className="text-[9px] text-gray-500 bg-yellow-50 p-2 rounded border border-yellow-200">
                                        <strong>변수 사용 (Variables):</strong>
                                        <ul className="list-disc list-inside mt-1">
                                            <li>{' {exchangeRate} '}: 현재 달러 환율</li>
                                            <li>{' {krwMxnRate} '}: 페소 대비 원화 환율</li>
                                        </ul>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex-1 bg-gray-300 overflow-hidden flex justify-center items-center h-full relative">
                    <div ref={invoiceRef} className="print-visible invoice-wrapper bg-white shadow-2xl w-[210mm] min-h-[297mm] p-[10mm] md:p-[15mm] relative text-black box-border flex flex-col transform scale-[0.6] lg:scale-[0.75] xl:scale-[0.85] origin-center transition-transform duration-300">
                        {/* ... (Existing PDF Template Logic) ... */}
                        
                        <div className="flex justify-between items-start mb-8">
                            <div className="flex items-start gap-4">
                                <div className="relative">
                                    <div className="bg-[#166534] text-white font-pen text-5xl px-8 py-4 rounded-xl shadow-lg z-10 relative inline-block border-2 border-[#14532d] tracking-widest leading-none">
                                        늘봄 게스트하우스
                                    </div>
                                    <div className="mt-2 pl-1">
                                        <div className="text-xs font-bold text-gray-700 underline underline-offset-2">No.de Referencia :</div>
                                        <div className="text-sm pl-2 font-bold text-black">{invoiceData.reference}</div>
                                    </div>
                                </div>
                                <div className="bg-white p-1 rounded-lg border border-gray-300 shadow-sm self-center">
                                    <img 
                                        src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://neulbom-monterrey.com/" 
                                        alt="Homepage QR" 
                                        className="w-14 h-14 object-contain"
                                        crossOrigin="anonymous"
                                    />
                                    <div className="text-[7px] text-center font-bold text-gray-600 mt-0.5 tracking-tighter">HOMEPAGE</div>
                                </div>
                            </div>
                            
                            <div className="text-right">
                                <h1 className="text-3xl font-bold text-blue-invoice tracking-wider mb-3 font-serif underline decoration-2 underline-offset-4">INVOICE</h1>
                                <div className="text-sm space-y-1">
                                    <div className="flex justify-end items-center gap-2">
                                        <span className="font-bold text-gray-800">FECHA :</span>
                                        <span className="border-b border-gray-600 min-w-[140px] text-center pb-0.5 font-bold text-black">
                                            {formatDisplayDate(invoiceData.date)}
                                        </span>
                                    </div>
                                    <div className="flex justify-end items-center gap-2">
                                        <span className="font-bold text-gray-800">No.de Folio :</span>
                                        <div className="border-b border-gray-600 min-w-[140px] flex items-center justify-end pb-0.5 px-2">
                                            <span className="text-lg font-extrabold text-red-600 mr-0.5">#</span>
                                            <input 
                                                type="text" 
                                                name="folio"
                                                value={invoiceData.folio} 
                                                onChange={handleDataChange}
                                                className="text-left font-extrabold text-lg text-red-600 bg-transparent border-none p-0 focus:ring-0 w-32 font-mono tracking-wider" 
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mb-4 border border-black">
                            <div className="bg-gray-300 px-3 py-1 border-b border-black">
                                <h3 className="font-extrabold text-black text-xs italic">PROVEEDOR</h3>
                            </div>
                            <div className="p-3 text-xs leading-relaxed text-black font-semibold">
                                <p className="font-extrabold text-sm">늘봄 게스트 하우스</p>
                                <p>Av. Almería 302</p>
                                <p>Almeria sector 5 ,apodaca, NL, mexico</p>
                                <p>C.P 66626</p>
                                <p>CEL : +52 81 3233 0975</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="border border-black flex flex-col">
                                <div className="bg-gray-300 px-3 py-1 border-b border-black shrink-0">
                                    <h3 className="font-extrabold text-black text-xs italic">FACTURA A</h3>
                                </div>
                                <div className="p-3 text-xs leading-relaxed text-black min-h-[8rem] flex flex-col relative h-full">
                                    <div className="mb-2">
                                        <p className="text-sm font-extrabold">{invoiceData.companyName || '(Company Name)'}</p>
                                        <p className="text-sm font-bold">{invoiceData.clientName}{invoiceData.clientName ? ' 님' : ''}</p>
                                    </div>
                                    
                                    <ul className="space-y-1 text-black font-medium mt-2">
                                        {items.map((item, idx) => {
                                            let displayDescription = item.description.split('(')[0];
                                            return (
                                                <li key={item.id} className="whitespace-pre-wrap">
                                                    {idx + 1}. {displayDescription}
                                                </li>
                                            );
                                        })}
                                    </ul>

                                    {invoiceData.clientRfc && (
                                        <p className="font-bold mt-3">RFC : <span className="font-mono text-sm ml-1">{invoiceData.clientRfc}</span></p>
                                    )}
                                </div>
                            </div>

                            <div className="border border-black flex flex-col">
                                <div className="bg-gray-300 px-3 py-1 border-b border-black shrink-0">
                                    <h3 className="font-extrabold text-black text-xs italic">FACTURA</h3>
                                </div>
                                <div className="p-3 text-xs leading-relaxed text-black min-h-[8rem] flex flex-col justify-between h-full">
                                    <p className="text-sm font-bold">{invoiceData.facturaName}</p>
                                    <p className="mt-auto font-bold">RFC : <span className="font-mono text-sm ml-1">{invoiceData.rfc}</span></p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 mb-1 text-left">
                            <p className="text-[10px] font-bold uppercase">RESIDENTE EN EL EXTRANJERO SIN ACTIVIDAD FISCAL EN MÉXICO</p>
                        </div>

                        <div className="border-2 border-black bg-white mt-1 mb-0">
                            <div className="bg-gray-300 text-black text-center font-extrabold py-2 text-sm tracking-wide border-b-2 border-black flex justify-center items-center gap-2">
                                <span>IMPORTE :</span>
                                <span>MXN {formatCurrency(finalTotalMXN, 'MXN')}</span>
                                <span className="text-gray-500">/</span>
                                <span className="text-blue-700 bg-white px-1.5 py-0.5 rounded border border-blue-300 shadow-sm">USD {formatCurrency(finalTotalUSD, 'USD')}</span>
                            </div>
                            
                            <table className="w-full text-center invoice-table border-collapse">
                                <thead>
                                    <tr>
                                        <th className="w-8">No</th>
                                        <th>내용<br/><span className="font-normal text-[9px]">DESCRIPCION</span></th>
                                        <th className="w-14">인원/수량<br/><span className="font-normal text-[9px]">CANTIDAD</span></th>
                                        <th className="w-16">사용일수<br/><span className="font-normal text-[9px]">DIAS</span></th>
                                        <th className="w-20">단가(USD)<br/><span className="font-normal text-[9px]">PRECIO</span></th>
                                        <th className="w-20">금액(USD)<br/><span className="font-normal text-[9px]">MONTO</span></th>
                                        <th className="w-24">합계({currencyCode})</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, index) => {
                                        let unitPriceUSD = item.unitPrice;
                                        // If marked as MXN, convert to USD for display in the standard columns
                                        if (item.currency === 'MXN' && invoiceData.exchangeRate > 0) {
                                            unitPriceUSD = item.unitPrice / invoiceData.exchangeRate;
                                        }

                                        const totalUSD = unitPriceUSD * item.person * item.days;
                                        let displayDescription = item.description;
                                        if (item.startDate && item.endDate) {
                                            displayDescription = `${formatRangeDate(item.startDate)}~${formatRangeDate(item.endDate)} ${item.description}`;
                                        }
                                        
                                        // Calculate row total in selected currency
                                        let rowTotal = 0;
                                        if (invoiceData.currencyMode === 'USD') {
                                            rowTotal = totalUSD;
                                        } else if (invoiceData.currencyMode === 'KRW') {
                                            rowTotal = totalUSD * invoiceData.krwRate;
                                        } else {
                                            // MXN
                                            rowTotal = totalUSD * invoiceData.exchangeRate;
                                        }

                                        return (
                                            <tr key={item.id}>
                                                <td>{index + 1}</td>
                                                <td className="text-left px-2 font-bold">{displayDescription}</td>
                                                <td>{item.person}</td>
                                                <td>{item.days}</td>
                                                <td className="text-right px-2 font-mono font-bold">$ {unitPriceUSD.toFixed(2)}</td>
                                                <td className="text-right px-2 font-mono font-bold">$ {totalUSD.toFixed(2)}</td>
                                                <td className="text-right px-2 font-mono font-bold">{formatCurrency(rowTotal, currencyCode)}</td>
                                            </tr>
                                        )
                                    })}
                                    {[...Array(Math.max(0, 3 - items.length))].map((_, i) => (
                                        <tr key={`empty-${i}`}>
                                            <td className="py-3">&nbsp;</td>
                                            <td>&nbsp;</td>
                                            <td>&nbsp;</td>
                                            <td>&nbsp;</td>
                                            <td>&nbsp;</td>
                                            <td>&nbsp;</td>
                                            <td>&nbsp;</td>
                                        </tr>
                                    ))}
                                    
                                    <tr className="bg-white border-t border-black font-extrabold">
                                        <td colSpan={5} className="text-center py-1 border-r border-black border-t border-b-0">SUB</td>
                                        <td className="text-right px-2 border-r border-black border-t border-b-0 font-mono">$ {subTotalUSD.toFixed(2)}</td>
                                        <td className="text-right px-2 border-t border-b-0 font-mono">{formatCurrency(displaySubTotal, currencyCode)}</td>
                                    </tr>
                                    
                                    {/* IVA 16% Row */}
                                    {invoiceData.includeIva && (
                                        <>
                                            <tr className="bg-white font-extrabold">
                                                <td colSpan={5} className="text-center py-1 border-r border-black border-t border-b-0">IVA 16%</td>
                                                <td className="text-right px-2 border-r border-black border-t border-b-0 font-mono">$ {ivaUSD.toFixed(2)}</td>
                                                <td className="text-right px-2 border-t border-b-0 font-mono">{formatCurrency(displayIva, currencyCode)}</td>
                                            </tr>
                                            <tr className="bg-white font-extrabold">
                                                <td colSpan={5} className="text-center py-1 border-r border-black border-t border-b-0">SUB</td>
                                                <td className="text-right px-2 border-r border-black border-t border-b-0 font-mono">$ {grossUSD.toFixed(2)}</td>
                                                <td className="text-right px-2 border-t border-b-0 font-mono">{formatCurrency(displayGross, currencyCode)}</td>
                                            </tr>
                                        </>
                                    )}

                                    {invoiceData.currencyMode === 'MXN' && invoiceData.paymentMethod === 'CARD' && (
                                        <tr className="bg-white font-extrabold">
                                            <td colSpan={5} className="text-center py-1 border-r border-black border-t border-b-0">카드결제수수료 5%</td>
                                            <td className="text-right px-2 border-r border-black border-t border-b-0 font-mono">$ {feeUSD.toFixed(2)}</td>
                                            <td className="text-right px-2 border-t border-b-0 font-mono">{formatCurrency(displayFee, currencyCode)}</td>
                                        </tr>
                                    )}
                                </tbody>
                                <tfoot>
                                    <tr className="font-extrabold border-t-2 border-black text-sm bg-white">
                                        <td colSpan={5} className="text-center pr-4 py-2 border-r border-black">TOTAL</td>
                                        <td className="text-right px-2 border-r border-black font-mono bg-yellow-300">$ {finalTotalUSD.toFixed(2)}</td>
                                        <td className={`text-right px-2 font-mono ${totalSizeClass}`}>{currencySymbol} {formattedTotal}</td>
                                    </tr>
                                </tfoot>
                            </table>
                            {/* KRW Conversion Display */}
                            <div className="border-t-2 border-black bg-yellow-300 flex justify-end items-center px-2 py-1 gap-3">
                                <span className="text-[10px] font-bold text-black opacity-75">
                                    (1 USD = {invoiceData.krwRate} KRW)
                                </span>
                                <div className="flex items-center gap-1">
                                    <span className="text-xs font-bold text-black">KRW Total:</span>
                                    <span className="text-sm font-extrabold text-black font-mono">₩ {displayTotalInKRW.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                                </div>
                            </div>
                        </div>

                        <div className="mt-8 pl-2">
                            <div className="text-xs text-black space-y-1 font-semibold">
                                 {invoiceSettings.footerNotes.map((note, idx) => (
                                     <p key={idx}>{processFooterNote(note)}</p>
                                 ))}
                                 
                                 {invoiceData.includeIva && (
                                     <div className="bg-red-50 border border-red-200 rounded p-2 my-1">
                                        <p className="text-red-600 font-extrabold">* 2026년 01월 부터 멕시코 세무서에서 일반사업자도 수익의 16% 부가세를 징수해야된다고 합니다</p>
                                        <p className="pl-2 text-red-600 font-extrabold">카드수수료 외에 16% 부가세가 추가로 결제됩니다.</p>
                                     </div>
                                 )}
                            </div>

                            <div className="flex flex-row items-end justify-start gap-12 mt-10 text-black">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center text-gray-400">
                                        <BuildingIcon className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <p className="font-bold text-sm mb-1">한국계좌</p>
                                        <p className="text-xs font-semibold">기업은행 하동근</p>
                                        <p className="font-mono text-sm font-bold mt-0.5">19508668301040</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center text-gray-400">
                                        <BuildingIcon className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <p className="font-bold text-sm mb-1">한국달러계좌</p>
                                        <p className="text-xs font-semibold">하나은행 하동근</p>
                                        <p className="font-mono text-sm font-bold mt-0.5">154-910022-88338</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            </div>

            <Modal isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} title="인보이스 기록 (Historial)" size="lg">
                <div className="max-h-[60vh] overflow-y-auto">
                    {isLoadingHistory ? (
                        <div className="text-center py-10">로딩 중...</div>
                    ) : historyList.length > 0 ? (
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">날짜</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">고객 (Client)</th>
                                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">금액</th>
                                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">관리</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {historyList.map(item => (
                                    <tr key={item.id} onClick={() => loadInvoice(item)} className="hover:bg-indigo-50 cursor-pointer transition-colors">
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{item.date}</td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                            <div className="font-bold">{item.clientName}</div>
                                            <div className="text-xs text-gray-500">{item.companyName}</div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-right font-mono font-bold">
                                            {item.currencyCode || 'MXN'} {formatCurrency(item.totalAmount || item.totalMXN || 0, item.currencyCode || 'MXN')}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                                            <button onClick={(e) => deleteHistoryItem(item.id, e)} className="text-red-600 hover:text-red-900 p-2 hover:bg-red-50 rounded-full">
                                                <TrashIcon className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <div className="text-center py-10 text-gray-500">저장된 인보이스가 없습니다.</div>
                    )}
                </div>
            </Modal>
        </div>
    );
};

export default InvoiceGenerator;
