// 보기 전용 관리자 모드
// - VIEWER_EMAILS 계정으로 로그인하면: 화면 전체를 스페인어로 보여 주고, 저장·삭제·업로드를 막음
// - 서버(firestore.rules / storage.rules)에서도 이 계정은 읽기만 허용 → 여기는 화면에서 미리 막고 안내하는 역할
// - 관리자 화면 한국어 문구 사전: services/adminEs.ts
import { ADMIN_ES, ADMIN_ES_UNITS } from './adminEs';
import { getLang, setLang, type Lang } from './lang';
import { showToast, type ToastItem } from './toast';

// firestore.rules / storage.rules 의 isViewer() 목록과 같게 유지하세요.
export const VIEWER_EMAILS = ['transporteshana1@gmail.com'];
export const isViewerEmail = (email?: string | null) => !!email && VIEWER_EMAILS.includes(email.trim().toLowerCase());

let active = false;
export const isViewerActive = () => active;

// ───────── 번역 ─────────
const HANGUL = /[가-힣]/;
const exact = new Map<string, string>();
const patterns: { re: RegExp; es: string; weight: number }[] = [];
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const [ko, es] of ADMIN_ES) {
    if (ko.includes('{}')) {
        const parts = ko.split('{}');
        patterns.push({ re: new RegExp('^' + parts.map(escapeRe).join('([\\s\\S]+?)') + '$'), es, weight: parts.join('').length });
    } else exact.set(ko, es);
}
patterns.sort((a, b) => b.weight - a.weight);

const fill = (es: string, caps: string[]) => { let i = 0; return es.replace(/\{\}/g, () => caps[i++] ?? ''); };

const translateCore = (core: string, prev?: string | null, depth = 0): string | null => {
    if (!HANGUL.test(core)) return null;
    if (prev && /\d\s*$/.test(prev) && core in ADMIN_ES_UNITS) return ADMIN_ES_UNITS[core];
    const hit = exact.get(core);
    if (hit !== undefined) return hit;
    if (depth < 2) {
        for (const p of patterns) {
            const m = core.match(p.re);
            if (m) return fill(p.es, m.slice(1).map(c => translateCore(c.trim(), null, depth + 1) ?? c));
        }
    }
    // '한국어 (Español)' → 'Español'
    const bi = core.match(/^([\s\S]*?)\s*\(([^()]*)\)\s*([:：]?)$/);
    if (bi && HANGUL.test(bi[1]) && !HANGUL.test(bi[2]) && /[A-Za-zÁÉÍÓÚáéíóúñÑ]{2}/.test(bi[2])) {
        const lead = bi[1].match(/^[^가-힣A-Za-z0-9]*/)?.[0] || ''; // 앞의 이모지·기호는 남김
        return `${lead}${bi[2].trim()}${bi[3]}`;
    }
    // '한국어 / Español' → 'Español'
    const sl = core.match(/^([\s\S]*[가-힣][\s\S]*?)\s+\/\s+([^가-힣]*[A-Za-z]{2}[^가-힣]*)$/);
    if (sl) return sl[2].trim();
    // 끝의 ':' 만 다른 경우
    const colon = core.match(/^(.*?)\s*:$/);
    if (colon && exact.has(colon[1])) return exact.get(colon[1]) + ':';
    return null;
};

export const translateKo = (s: string, prev?: string | null): string => {
    if (!s || !HANGUL.test(s)) return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
    const t = translateCore(m[2].replace(/\s+/g, ' '), prev);
    return t === null ? s : m[1] + t + m[3];
};

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const SKIP_SELECTOR = 'script,style,textarea,[contenteditable="true"],[data-no-translate]';

const translateTextNode = (n: Text) => {
    const v = n.nodeValue || '';
    if (!HANGUL.test(v)) return;
    if (n.parentElement?.closest(SKIP_SELECTOR)) return;
    // 숫자 뒤 단위 판단용 앞 글자 (<span>명</span> 처럼 감싸진 경우 부모의 앞 글자)
    const prev = n.previousSibling ? n.previousSibling.textContent : n.parentElement?.previousSibling?.textContent;
    const t = translateKo(v, prev);
    if (t !== v) n.nodeValue = t;
};
const translateAttrs = (el: Element) => {
    for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (v && HANGUL.test(v)) {
            const t = translateKo(v);
            if (t !== v) el.setAttribute(a, t);
        }
    }
};
const translateTree = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) { translateTextNode(root as Text); return; }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const el = root as Element;
    if (el.closest(SKIP_SELECTOR)) return;
    translateAttrs(el);
    el.querySelectorAll('[placeholder],[title],[aria-label],[alt]').forEach(translateAttrs);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) translateTextNode(n as Text);
};

let observer: MutationObserver | null = null;
let titleTimer = 0;

// ───────── 수정 막기 ─────────
let lastBlocked = 0;
let lastNotice = 0;
const READ_ONLY_MSG = '👁 Modo solo lectura: puede ver la información, pero no guardar, modificar ni eliminar.';

// 쓰기 함수(파이어스토어·스토리지)가 부르면: 보기 전용이면 막고 거절된 Promise, 아니면 null
export const blockWrite = (): Promise<never> | null => {
    if (!active) return null;
    lastBlocked = Date.now();
    // 사용자가 직접 누른 경우에만 안내 (자동 퇴실 등 화면이 스스로 하는 저장은 조용히 막음)
    const userAction = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive ?? true;
    if (userAction && Date.now() - lastNotice > 2500) { lastNotice = Date.now(); showToast(READ_ONLY_MSG, 'info'); }
    const err = Object.assign(new Error('read-only viewer'), { code: 'permission-denied' });
    return Promise.reject(err);
};
const recentlyBlocked = () => active && Date.now() - lastBlocked < 3000;

// 막힌 직후 따라 나오는 "저장 실패" 류 오류 알림은 숨김 (ToastHost 보다 먼저 등록되도록 모듈 로드 시 설치)
if (typeof window !== 'undefined') {
    window.addEventListener('neulbom:toast', (e) => {
        const d = (e as CustomEvent<ToastItem>).detail;
        if (recentlyBlocked() && d.kind === 'error') e.stopImmediatePropagation();
    });
}

const orig = typeof window !== 'undefined'
    ? { alert: window.alert.bind(window), confirm: window.confirm.bind(window), prompt: window.prompt.bind(window) }
    : null;

let savedLang: Lang | null = null;

export const startViewerMode = () => {
    if (active || typeof window === 'undefined' || !orig) return;
    active = true;
    savedLang = getLang();
    setLang('es');
    document.documentElement.dataset.viewer = '1';

    window.alert = (msg?: unknown) => { if (recentlyBlocked()) return; orig.alert(translateKo(String(msg ?? ''))); };
    window.confirm = (msg?: string) => orig.confirm(translateKo(String(msg ?? '')));
    window.prompt = (msg?: string, def?: string) => orig.prompt(translateKo(String(msg ?? '')), def);

    translateTree(document.body);
    observer = new MutationObserver(list => {
        for (const m of list) {
            if (m.type === 'characterData') translateTextNode(m.target as Text);
            else if (m.type === 'attributes') translateAttrs(m.target as Element);
            else m.addedNodes.forEach(translateTree);
        }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    titleTimer = window.setInterval(() => {
        const t = translateKo(document.title);
        if (t !== document.title) document.title = t;
    }, 1000);
};

export const stopViewerMode = () => {
    if (!active || !orig) return;
    active = false;
    observer?.disconnect();
    observer = null;
    clearInterval(titleTimer);
    window.alert = orig.alert;
    window.confirm = orig.confirm;
    window.prompt = orig.prompt;
    delete document.documentElement.dataset.viewer;
    if (savedLang) setLang(savedLang);
    savedLang = null;
};
