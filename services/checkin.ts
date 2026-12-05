import type { Guest } from '../types';

// 멕시코(몬테레이) 기준 오늘 날짜 YYYY-MM-DD
export const mexicoToday = () => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

// 화면에 "입실 중"으로 보여 줄지: 입실 확인을 눌렀고, 입실일이 오늘이거나 지났을 때만.
// 입실일 전에 실수로 누른 입실 확인은 저장은 그대로 두고, 입실일이 되면 자동으로 입실 중으로 보임.
export const isCheckedInNow = (g: Pick<Guest, 'isCheckedIn' | 'checkInDate'>, today: string = mexicoToday()) =>
    !!g.isCheckedIn && (!g.checkInDate || g.checkInDate.slice(0, 10) <= today);

// 입실일 전에 미리 입실 확인이 눌린 손님
export const isEarlyCheckedIn = (g: Pick<Guest, 'isCheckedIn' | 'checkInDate'>, today: string = mexicoToday()) =>
    !!g.isCheckedIn && !isCheckedInNow(g, today);
