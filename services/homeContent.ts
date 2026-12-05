import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

// PC 첫 화면 아래 "몬테레이 생활" 카드에 쓰는 공개 데이터
// - public_info/home_content : 손님 후기, 이번 주 몬테레이 일정 (관리 화면에서 입력)
// public_info 는 누구나 읽기, 쓰기는 관리자만 (firestore.rules)
// 손님 이름·연락처는 절대 넣지 않음

export interface HomeReview { id: string; text: string; who: string; stars: number }
export interface HomeEvent { id: string; date: string; title: string; detail: string }
export interface HomeContent { reviews: HomeReview[]; events: HomeEvent[] }

const contentRef = () => doc(db, 'public_info', 'home_content');

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const subscribeHomeContent = (cb: (c: HomeContent) => void) =>
    onSnapshot(contentRef(), snap => {
        const d = snap.data() || {};
        cb({ reviews: Array.isArray(d.reviews) ? d.reviews : [], events: Array.isArray(d.events) ? d.events : [] });
    }, () => cb({ reviews: [], events: [] }));

export const saveHomeContent = (c: HomeContent) =>
    setDoc(contentRef(), { reviews: c.reviews, events: c.events, updatedAt: serverTimestamp() });
