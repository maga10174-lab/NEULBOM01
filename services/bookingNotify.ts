// 새 예약이 들어오면 뉴스 서버(Cloudflare Worker)의 /notify 로 보내 관리자 텔레그램에 알림
// 실패해도 예약 신청에는 영향을 주지 않습니다.
import { blockWrite } from './viewerMode';

const NOTIFY_URL = 'https://neulbom-news.neulbom001.workers.dev/notify';

export const notifyNewBooking = (b: {
    guestName?: string; numberOfGuests?: number; arrivalDate?: string; departureDate?: string;
    flightNumber?: string; phoneNumber?: string; kakaoId?: string; hasTicket?: boolean;
}) => {
    try {
        fetch(NOTIFY_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(b),
            keepalive: true,
        }).catch(() => { /* 알림 실패는 무시 */ });
    } catch { /* noop */ }
};

// 관리자 화면 '알림 테스트' 버튼용
export const sendTestNotification = async (): Promise<{ ok: boolean; reason?: string }> => {
    // 보기 전용 관리자는 테스트 알림도 보내지 않음
    const blocked = blockWrite();
    if (blocked) { blocked.catch(() => { /* 안내만 */ }); return { ok: false, reason: 'read-only' }; }
    try {
        const r = await fetch(NOTIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test: true }) });
        return await r.json();
    } catch (e: any) {
        return { ok: false, reason: e?.message || 'network' };
    }
};

// 투숙 손님 요청 (PC 첫 화면 '필요한 게 있으세요?') → 관리자 텔레그램
export const sendGuestRequest = async (req: { type: string; house: string; name?: string; message?: string }): Promise<{ ok: boolean; reason?: string }> => {
    try {
        const r = await fetch(NOTIFY_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'request', ...req }) });
        return await r.json();
    } catch (e: any) {
        return { ok: false, reason: e?.message || 'network' };
    }
};
