// 숙소 단지 지도(public/complex-map.jpg) 위 주택 위치
// - 손님(익명)도 볼 수 있도록 공개 문서 public_info/complex_map 에 저장 (쓰기는 관리자만: firestore.rules)
// - 손님은 주택 목록(houses)을 읽을 수 없으므로 표시 이름(label)을 함께 저장
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export const MAP_W = 1301;
export const MAP_H = 1440;

export type MapSpot = {
    houseId?: string;   // 연결된 주택 문서 id
    label: string;      // 예: "Ragol 491"
    x: number;          // 사진 픽셀 좌표 (0~MAP_W)
    y: number;          // 사진 픽셀 좌표 (0~MAP_H)
    bakedX?: number;    // 사진에 원래 인쇄된 표시 위치 (있으면 같은 자리일 때 따로 그리지 않음)
    bakedY?: number;
};

// 사진에 이미 번호·이름이 인쇄된 14채 (저장된 정보가 없을 때 기본값)
const BAKED: [string, number, number][] = [
    ['Ragol 507', 433, 115], ['Ragol 491', 628, 28], ['Ragol 489', 660, 67],
    ['Ubedas 433', 608, 421], ['Ubedas 407', 893, 868], ['Retamar 420', 345, 797],
    ['Retamar 418', 345, 836], ['Arteal 447', 224, 380], ['Arteal 432', 55, 685],
    ['Arteal 431', 222, 708], ['Arteal 416', 65, 1016], ['Arteal 415', 235, 1030],
    ['Arteal 413', 238, 1073], ['Vera 528', 770, 1337],
];
export const DEFAULT_SPOTS: MapSpot[] = BAKED.map(([label, x, y]) => ({ label, x, y, bakedX: x, bakedY: y }));

/** 사진에 인쇄된 표시와 같은 자리면 true (앱이 따로 표시를 그리지 않음) */
export const isOnBakedMark = (s: MapSpot) =>
    s.bakedX !== undefined && s.bakedY !== undefined && Math.abs(s.x - s.bakedX) < 4 && Math.abs(s.y - s.bakedY) < 4;

const ref = () => doc(db, 'public_info', 'complex_map');

const clean = (raw: any): MapSpot[] | null => {
    if (!raw || !Array.isArray(raw.spots)) return null;
    return raw.spots
        .filter((s: any) => s && typeof s.label === 'string' && Number.isFinite(s.x) && Number.isFinite(s.y))
        .map((s: any) => {
            const spot: MapSpot = { label: s.label, x: s.x, y: s.y };
            if (s.houseId) spot.houseId = s.houseId;
            if (Number.isFinite(s.bakedX) && Number.isFinite(s.bakedY)) { spot.bakedX = s.bakedX; spot.bakedY = s.bakedY; }
            return spot;
        });
};

/** 저장된 지도 위치를 실시간으로 받음. 저장된 게 없거나 읽기 실패 시 기본 14채. */
export const subscribeComplexMap = (cb: (spots: MapSpot[], saved: boolean) => void) => {
    try {
        return onSnapshot(
            ref(),
            snap => {
                const spots = snap.exists() ? clean(snap.data()) : null;
                cb(spots || DEFAULT_SPOTS, !!spots);
            },
            () => cb(DEFAULT_SPOTS, false),
        );
    } catch {
        cb(DEFAULT_SPOTS, false);
        return () => {};
    }
};

/** 관리자 전용: 지도 위치 저장 */
export const saveComplexMap = async (spots: MapSpot[]) => {
    const data = spots.map(s => {
        const o: any = { label: s.label, x: Math.round(s.x), y: Math.round(s.y) };
        if (s.houseId) o.houseId = s.houseId;
        if (s.bakedX !== undefined && s.bakedY !== undefined) { o.bakedX = s.bakedX; o.bakedY = s.bakedY; }
        return o;
    });
    await setDoc(ref(), { spots: data, updatedAt: serverTimestamp() });
};
