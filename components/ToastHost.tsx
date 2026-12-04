import React, { useEffect, useState } from 'react';
import { onToast, type ToastItem } from '../services/toast';

const STYLE: Record<ToastItem['kind'], { box: string; icon: string }> = {
    success: { box: 'bg-emerald-600 text-white', icon: '✓' },
    error: { box: 'bg-rose-600 text-white', icon: '!' },
    info: { box: 'bg-gray-900 text-white', icon: 'i' },
};

// 화면 위쪽 가운데에 잠깐 나타났다 사라지는 알림. 눌러도 닫힘.
export const ToastHost: React.FC = () => {
    const [items, setItems] = useState<ToastItem[]>([]);

    useEffect(() => onToast(t => {
        setItems(prev => [...prev.slice(-3), t]);
        // 긴 메시지는 오래 보여 줌 (3.5초 ~ 9초)
        const ms = Math.min(9000, 3500 + t.message.length * 40);
        setTimeout(() => setItems(prev => prev.filter(x => x.id !== t.id)), ms);
    }), []);

    if (!items.length) return null;
    return (
        <div className="fixed top-3 inset-x-0 z-[200] flex flex-col items-center gap-2 px-3 pointer-events-none print:hidden" role="status" aria-live="polite">
            {items.map(t => (
                <button
                    key={t.id}
                    type="button"
                    onClick={() => setItems(prev => prev.filter(x => x.id !== t.id))}
                    className={`pointer-events-auto max-w-md w-full sm:w-auto flex items-start gap-3 px-4 py-3 rounded-2xl shadow-2xl text-left text-sm font-medium leading-snug animate-toast-in ${STYLE[t.kind].box}`}
                >
                    <span className="shrink-0 w-5 h-5 rounded-full bg-white/25 flex items-center justify-center text-xs font-black">{STYLE[t.kind].icon}</span>
                    <span className="whitespace-pre-line break-words">{t.message}</span>
                </button>
            ))}
            <style>{`
                @keyframes toast-in { from { opacity: 0; transform: translateY(-12px) scale(.97); } to { opacity: 1; transform: none; } }
                .animate-toast-in { animation: toast-in .25s ease-out; }
            `}</style>
        </div>
    );
};

export default ToastHost;
