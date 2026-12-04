// 브라우저 기본 alert() 대신 쓰는 화면 상단 알림 (토스트)
// 어디서든 showToast('메시지') 로 부르면 App 의 <ToastHost /> 가 보여 줍니다.

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastItem {
    id: number;
    message: string;
    kind: ToastKind;
}

const EVENT = 'neulbom:toast';
let seq = 0;

// 메시지 내용으로 종류를 짐작 (오류/실패 → 빨강, 완료/저장 → 초록)
const guessKind = (msg: string): ToastKind => {
    if (/오류|실패|에러|없습니다|권한|불가|초과|⚠️|🚫|error|fall[oó]|no se pudo|inválid/i.test(msg)) return 'error';
    if (/완료|되었습니다|저장|성공|복원|✅|success|guardad|éxito/i.test(msg)) return 'success';
    return 'info';
};

export const showToast = (message: unknown, kind?: ToastKind) => {
    const text = String(message ?? '');
    const item: ToastItem = { id: ++seq, message: text, kind: kind || guessKind(text) };
    window.dispatchEvent(new CustomEvent<ToastItem>(EVENT, { detail: item }));
};

export const onToast = (fn: (t: ToastItem) => void) => {
    const handler = (e: Event) => fn((e as CustomEvent<ToastItem>).detail);
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
};
