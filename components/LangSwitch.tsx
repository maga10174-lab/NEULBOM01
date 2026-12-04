import React, { useEffect, useRef, useState } from 'react';
import { useLang, type Lang } from '../services/lang';

// 상단 바 언어 선택: 한국어+스페인어 / 한국어 / Español
const OPTIONS: { v: Lang; label: string; short: string }[] = [
    { v: 'both', label: '한국어 + Español', short: '한·ES' },
    { v: 'ko', label: '한국어만', short: '한국어' },
    { v: 'es', label: 'Solo español', short: 'ES' },
];

export const LangSwitch: React.FC = () => {
    const { lang, setLang } = useLang();
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    const cur = OPTIONS.find(o => o.v === lang) || OPTIONS[0];
    return (
        <div ref={ref} className="relative">
            <button
                onClick={() => setOpen(o => !o)}
                className="flex items-center gap-1 h-8 px-2.5 rounded-full border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-100"
                aria-label="언어 선택 / Idioma"
                aria-expanded={open}
            >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.7}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>
                {cur.short}
            </button>
            {open && (
                <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl shadow-xl ring-1 ring-black/5 py-1 z-50">
                    {OPTIONS.map(o => (
                        <button
                            key={o.v}
                            onClick={() => { setLang(o.v); setOpen(false); }}
                            className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-gray-50 ${o.v === lang ? 'font-bold text-primary-700' : 'text-gray-700'}`}
                        >
                            {o.label}{o.v === lang && <span>✓</span>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default LangSwitch;
