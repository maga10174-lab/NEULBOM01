// vite.config.ts 에서 'firebase/firestore' 를 이 파일로 바꿔 연결합니다.
// 보기 전용 관리자(services/viewerMode.ts)일 때 쓰기 함수를 막고, 나머지는 그대로 내보냅니다.
import * as fs from '@firebase/firestore';
import { blockWrite, isViewerActive } from '../viewerMode';

export * from '@firebase/firestore';

type AnyFn = (...args: any[]) => any;
const guard = <T extends AnyFn>(fn: T): T => ((...args: any[]) => blockWrite() ?? fn(...args)) as T;

export const setDoc = guard(fs.setDoc);
export const updateDoc = guard(fs.updateDoc);
export const addDoc = guard(fs.addDoc);
export const deleteDoc = guard(fs.deleteDoc);
export const runTransaction = guard(fs.runTransaction);
export const writeBatch: typeof fs.writeBatch = (db) => {
    const batch = fs.writeBatch(db);
    if (isViewerActive()) batch.commit = () => blockWrite() as Promise<never>;
    return batch;
};
