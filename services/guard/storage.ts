// vite.config.ts 에서 'firebase/storage' 를 이 파일로 바꿔 연결합니다.
// 보기 전용 관리자(services/viewerMode.ts)일 때 업로드·삭제를 막고, 나머지는 그대로 내보냅니다.
import * as st from '@firebase/storage';
import { blockWrite, isViewerActive } from '../viewerMode';

export * from '@firebase/storage';

type AnyFn = (...args: any[]) => any;
const guard = <T extends AnyFn>(fn: T): T => ((...args: any[]) => blockWrite() ?? fn(...args)) as T;

export const uploadBytes = guard(st.uploadBytes);
export const uploadString = guard(st.uploadString);
export const deleteObject = guard(st.deleteObject);
export const updateMetadata = guard(st.updateMetadata);
export const uploadBytesResumable: typeof st.uploadBytesResumable = (...args) => {
    if (isViewerActive()) {
        blockWrite()?.catch(() => { /* 안내만 */ });
        throw Object.assign(new Error('read-only viewer'), { code: 'storage/unauthorized' });
    }
    return st.uploadBytesResumable(...args);
};
