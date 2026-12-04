// 거리 이름(한글 표시)과 정렬 순서를 한곳에서 관리합니다.
// 새 거리는 '주택 관리' 화면에서 주택을 추가할 때 한글 이름과 함께 등록되며,
// 주택 문서의 streetKo 값으로 저장됩니다.

export const DEFAULT_STREET_LABELS: Record<string, string> = {
    Arteal: '아르테알',
    Retamar: '레타마르',
    Tahal: '타알',
    Ubedas: '우베다스',
    Ragol: '라골',
    Vera: '베라',
    PRIVADA3: '프리바다3',
    PRIVADA6: '프리바다6',
};

export const DEFAULT_STREET_ORDER: string[] = [
    'Arteal', 'Retamar', 'Tahal', 'Ubedas', 'Ragol', 'Vera', 'PRIVADA3', 'PRIVADA6',
];

let streetLabels: Record<string, string> = { ...DEFAULT_STREET_LABELS };
let streetOrder: string[] = [...DEFAULT_STREET_ORDER];

/** 주택 목록에서 거리 이름·순서를 다시 계산합니다. (useGuestHouseData가 주택을 받을 때마다 호출) */
export const registerHouseStreets = (houses: { street: string; streetKo?: string }[]) => {
    const labels: Record<string, string> = { ...DEFAULT_STREET_LABELS };
    const extraStreets = new Set<string>();

    houses.forEach(h => {
        if (!h.street) return;
        if (h.streetKo && h.streetKo.trim()) labels[h.street] = h.streetKo.trim();
        if (!DEFAULT_STREET_ORDER.includes(h.street)) extraStreets.add(h.street);
    });

    streetLabels = labels;
    streetOrder = [
        ...DEFAULT_STREET_ORDER,
        ...Array.from(extraStreets).sort((a, b) => a.localeCompare(b)),
    ];
};

/** 거리의 한글 이름 (없으면 원래 이름) */
export const streetLabel = (street?: string): string => {
    if (!street) return '';
    return streetLabels[street] || street;
};

/** "한글 (영문)" 형태 */
export const streetLabelWithEn = (street?: string): string => {
    if (!street) return '';
    const ko = streetLabels[street];
    return ko && ko !== street ? `${ko} (${street})` : street;
};

const streetIndex = (street: string) => {
    const i = streetOrder.indexOf(street);
    return i === -1 ? streetOrder.length : i;
};

/** 거리 순서 → 호수(숫자) 순서로 주택 정렬 비교 */
export const compareHouses = (
    a: { street: string; number: string },
    b: { street: string; number: string }
): number => {
    const diff = streetIndex(a.street) - streetIndex(b.street);
    if (diff !== 0) return diff;
    return String(a.number).localeCompare(String(b.number), undefined, { numeric: true });
};

/** 게스트하우스 먼저, 에어비앤비는 뒤로 분류한 뒤 거리·호수 순 정렬 */
export const compareHousesByType = (
    a: { street: string; number: string; houseType?: string },
    b: { street: string; number: string; houseType?: string }
): number => {
    const ta = a.houseType === 'airbnb' ? 1 : 0;
    const tb = b.houseType === 'airbnb' ? 1 : 0;
    if (ta !== tb) return ta - tb;
    return compareHouses(a, b);
};

/** 주어진 주택들에 실제로 있는 거리 목록 (정렬됨) */
export const getStreetList = (houses: { street: string }[]): string[] => {
    const set = new Set(houses.map(h => h.street).filter(Boolean));
    return Array.from(set).sort((a, b) => streetIndex(a) - streetIndex(b));
};

/** 처음부터 모든 화면에서 숨길 주택 (관리 화면에서 '복원'하면 다시 보입니다) */
export const DEFAULT_HIDDEN_HOUSES = new Set<string>([
    'Arteal-428',
    'Tahal-506',
    'Ragol-443',
    'Ragol-453',
    'Ragol-509',
]);

/** 처음부터 모든 화면에서 숨길 거리 (이 거리의 주택은 모두 숨김, 관리 화면에서 주택별로 복원 가능) */
export const DEFAULT_HIDDEN_STREETS = new Set<string>([
    'PRIVADA6',
]);

export const houseKey = (h: { street: string; number: string }) => `${h.street}-${h.number}`;

/** 숨김 여부: 관리자가 직접 정한 값(isHidden)이 있으면 그 값을, 없으면 기본 숨김 목록을 따릅니다. */
export const isHouseHidden = (h: { street: string; number: string; isHidden?: boolean }) =>
    typeof h.isHidden === 'boolean'
        ? h.isHidden
        : DEFAULT_HIDDEN_HOUSES.has(houseKey(h)) || DEFAULT_HIDDEN_STREETS.has(h.street);
