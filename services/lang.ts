import { useEffect, useState } from 'react';

// 손님 화면 언어: 'both'(한국어 + 스페인어, 기존 모양) / 'ko'(한국어만) / 'es'(스페인어만)
export type Lang = 'both' | 'ko' | 'es';
const KEY = 'neulbom_lang_v1';
const EVENT = 'neulbom:lang';

const initial = (): Lang => {
    try {
        const saved = localStorage.getItem(KEY) as Lang | null;
        if (saved === 'both' || saved === 'ko' || saved === 'es') return saved;
    } catch { /* noop */ }
    return 'both';
};

let current: Lang = initial();

export const getLang = () => current;

export const setLang = (l: Lang) => {
    current = l;
    try { localStorage.setItem(KEY, l); } catch { /* noop */ }
    document.documentElement.lang = l === 'es' ? 'es' : 'ko';
    window.dispatchEvent(new Event(EVENT));
};

// t('한국어', 'Español') → 언어에 맞게
export const tr = (ko: string, es: string, lang: Lang = current) =>
    lang === 'ko' ? ko : lang === 'es' ? es : `${ko} (${es})`;

// bi('예약하기 (Reservar)') → 끝의 괄호를 스페인어로 보고 나눔
export const bi = (text: string, lang: Lang = current) => {
    const m = text.match(/^([\s\S]*?)\s*\(([^()]*)\)\s*$/);
    if (!m) return text;
    return lang === 'ko' ? m[1] : lang === 'es' ? m[2] : text;
};

export const useLang = () => {
    const [lang, set] = useState<Lang>(current);
    useEffect(() => {
        const h = () => set(current);
        window.addEventListener(EVENT, h);
        return () => window.removeEventListener(EVENT, h);
    }, []);
    return {
        lang,
        setLang,
        t: (ko: string, es: string) => tr(ko, es, lang),
        bi: (text: string) => bi(text, lang),
    };
};
