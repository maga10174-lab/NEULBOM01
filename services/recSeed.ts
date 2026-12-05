// 추천 장소 보강 자료 (2026-12 조사)
// 관리자 화면 "📥 새 추천 장소 받기" 버튼으로 손님 화면에 반영합니다. (사장님 계정으로 저장)
// - driveMin: 늘봄(Av. Almería 302)에서 OpenStreetMap 길찾기로 계산한 시간 + 15% 여유. 막히는 시간엔 더 걸림
// - priceLevel: 대략적인 가격대 (사장님이 바꿔도 됨)
// - hours/phone: 공식·언론 자료로 확인된 것만 넣음
import type { RecommendationItem } from '../types';

export type RecSeedItem = Omit<RecommendationItem, 'id' | 'imagePath'>;
export type RecSeedUpdate = Partial<Pick<RecommendationItem, 'driveMin' | 'priceLevel' | 'hours' | 'address' | 'phone' | 'website'>>;

const maps = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const WM = (path: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}`;
const US = (id: string) => `https://images.unsplash.com/photo-${id}?q=80&w=900&auto=format&fit=crop`;

export const REC_SEED_NEW: RecSeedItem[] = [
    // ───── 한인 식당 · 마트 ─────
    {
        category: 'korean', name: '수라간 (Surakan)',
        description: '아포다카의 한정식 전문점. 정갈한 상차림이라 손님 접대나 가족 식사에 좋습니다.',
        tags: ['한정식', '아포다카', '접대'], imageUrl: US('1580651315530-69c8e0026377'),
        address: 'Av. Carlos Salinas de Gortari 801, Local 308·309, Col. Moderno, Apodaca, N.L.',
        mapUrl: maps('Surakan Av. Carlos Salinas de Gortari 801 Apodaca'),
        phone: '+52 81 1087 6360', hours: '월~토 11:00–22:00', priceLevel: '$$$', driveMin: null,
        situations: ['missKorean', 'business'],
    },
    {
        category: 'korean', name: '전주 (Jeonju)',
        description: '미겔 알레만 길의 한식당. 라면과 국물 요리가 맛있다는 평이 많습니다.',
        tags: ['한식', '국물요리', '아포다카'], imageUrl: US('1498654896293-37aacf113fd9'),
        address: 'Carr. Miguel Alemán km 14.9, Apodaca, N.L.',
        mapUrl: maps('Jeonju restaurante coreano Miguel Alemán Apodaca'),
        priceLevel: '$$', driveMin: 15, situations: ['missKorean'],
    },
    {
        category: 'korean', name: '본가 · 본가 떡 (Bonga)',
        description: '한식 식사와 떡을 함께 파는 집. 리뷰 평점이 높은 편이고 킴스마트와 같은 플라자에 있습니다.',
        tags: ['한식', '떡', '플라자 라 카스타냐'], imageUrl: US('1553163147-622ab57be1c7'),
        address: 'Blvd. Julián Treviño Elizondo 200 (Plaza La Castaña), Apodaca, N.L.',
        mapUrl: maps('Bonga restaurante coreano Julián Treviño Elizondo 200 Apodaca'),
        priceLevel: '$$', driveMin: 10, situations: ['missKorean'],
    },
    {
        category: 'korean', name: '미락 (MIRAK)',
        description: '센데로 라 페 쇼핑몰 안의 한식당. 쇼핑하면서 들르기 좋습니다.',
        tags: ['한식', '쇼핑몰'], imageUrl: US('1590301157890-4810ed352733'),
        address: 'Plaza Sendero La Fe, Carr. Miguel Alemán km 18, N.L.',
        mapUrl: maps('MIRAK Comida Coreana Sendero La Fe'),
        priceLevel: '$$', driveMin: 15, situations: ['missKorean'],
    },
    {
        category: 'korean', name: '공항가든 (Korean Garden)',
        description: '몬테레이 공항 근처 한식당. 생선 요리와 국물 요리 평이 좋고 리뷰 평점이 매우 높습니다.',
        tags: ['한식', '공항 근처', '생선구이'], imageUrl: US('1583224964978-2257b960c3d3'),
        mapUrl: maps('Korean Garden Monterrey 공항가든 Apodaca'),
        priceLevel: '$$', driveMin: null, situations: ['missKorean'],
    },
    {
        category: 'korean', name: 'A마트 (AMART)',
        description: '킴스마트·본가와 같은 플라자에 있는 한국 식료품점. 한국 아이스크림·과자 종류가 많습니다.',
        tags: ['한인마트', '식료품'], imageUrl: US('1542838132-92c53300491e'),
        address: 'Blvd. Julián Treviño Elizondo 200 (Plaza La Castaña), Apodaca, N.L.',
        mapUrl: maps('AMART tienda coreana Plaza Las Castañas Apodaca'),
        driveMin: 10, situations: ['groceries'],
    },

    // ───── 현지 맛집 ─────
    {
        category: 'food', name: 'Koli Cocina de Origen ⭐',
        description: '미쉐린 가이드 1스타(2024·2025). 누에보레온 토종 식재료로 만드는 코스 요리. 특별한 접대 자리에 추천합니다. 예약 필수.',
        tags: ['미쉐린 1스타', '코스요리', '예약필수'], imageUrl: US('1414235077428-338989a2e8c0'),
        address: 'Río Amazonas 225, Del Valle, San Pedro Garza García, N.L.',
        mapUrl: maps('KOLI Cocina de Origen Río Amazonas 225 San Pedro'),
        website: 'https://resy.com/cities/monterrey-mexico/venues/koli-cocina-de-origen',
        priceLevel: '$$$$', driveMin: 35, situations: ['business'],
    },
    {
        category: 'food', name: 'Pangea ⭐',
        description: '미쉐린 가이드 1스타. 몬테레이를 대표하는 파인다이닝으로, 중요한 손님 접대 자리에 좋습니다.',
        tags: ['미쉐린 1스타', '파인다이닝'], imageUrl: US('1559339352-11d035aa65de'),
        mapUrl: maps('Pangea restaurante San Pedro Garza García'),
        priceLevel: '$$$$', driveMin: 35, situations: ['business'],
    },
    {
        category: 'food', name: 'Tacos Doña Mary La Gritona',
        description: '미쉐린 가이드 빕 구르망(가성비 맛집) 선정 타코집. 몬테레이 사람들이 즐겨 먹는 소박한 타코를 맛볼 수 있습니다.',
        tags: ['미쉐린 빕구르망', '타코', '가성비'], imageUrl: US('1565299585323-38d6b0865b47'),
        mapUrl: maps('Tacos Doña Mary La Gritona Monterrey'),
        priceLevel: '$', driveMin: null, situations: ['mustTry'],
    },
    {
        category: 'food', name: 'Fonda San Francisco',
        description: '미쉐린 가이드 추천 레스토랑. 멕시코 전통 요리를 현대적으로 풀어낸 곳으로 분위기가 좋습니다.',
        tags: ['미쉐린 추천', '멕시코 요리'], imageUrl: US('1600891964092-4316c288032e'),
        mapUrl: maps('Fonda San Francisco San Pedro Garza García'),
        priceLevel: '$$$', driveMin: 35, situations: ['business', 'mustTry'],
    },
    {
        category: 'food', name: 'Vernáculo',
        description: '미쉐린 가이드 추천 레스토랑. 멕시코 북부 식재료를 쓰는 창작 요리.',
        tags: ['미쉐린 추천'], imageUrl: US('1517248135467-4c7edcad34c4'),
        mapUrl: maps('Vernáculo restaurante Monterrey'),
        priceLevel: '$$$', driveMin: null,
    },

    // ───── 쇼핑 · 여가 ─────
    {
        category: 'shopping', name: 'Esfera City Center',
        description: '몬테레이 남쪽의 큰 쇼핑몰. 영화관·식당가·대형 마트가 한곳에 있습니다.',
        tags: ['쇼핑몰', '영화관'], imageUrl: US('1519567241046-7f570eee3ce6'),
        mapUrl: maps('Esfera City Center Monterrey'), driveMin: 40,
    },
    {
        category: 'shopping', name: 'Plaza Fiesta San Agustín',
        description: '산페드로의 오래된 대형 쇼핑몰. 백화점(리버풀·팔라시오)과 다양한 매장이 있습니다.',
        tags: ['쇼핑몰', '백화점'], imageUrl: US('1555529669-e69e7aa0ba9a'),
        mapUrl: maps('Plaza Fiesta San Agustín San Pedro'), driveMin: 35,
    },
    {
        category: 'shopping', name: 'Nuevo Sur',
        description: '시내에서 가까운 복합 쇼핑몰. 업무 보고 시내 들렀다가 쇼핑·식사하기 좋습니다.',
        tags: ['쇼핑몰'], imageUrl: US('1567401893414-76b7b1e5a7a5'),
        mapUrl: maps('Nuevo Sur Monterrey'), driveMin: 30,
    },
    {
        category: 'shopping', name: 'Mercado Indio (기념품 시장)',
        description: '멕시코 전통 공예품·기념품을 파는 시장. 한국에 가져갈 선물 사기 좋습니다.',
        tags: ['기념품', '공예품', '선물'], imageUrl: US('1512813195386-6cf811ad3542'),
        mapUrl: maps('Mercado Indio Monterrey'), driveMin: null,
    },

    // ───── 관광 명소 ─────
    {
        category: 'tour', name: 'Horno3 철강 박물관',
        description: '옛 제철소 용광로를 박물관으로 바꾼 곳. 용광로 꼭대기 전망대와 체험 전시가 있어 아이들도 좋아합니다. 푼디도라 공원 안.',
        tags: ['박물관', '푼디도라', '아이와 함께'], imageUrl: WM('4/4d/Pabell%C3%B3n_Sopladores_del_Museo_del_Acero_en_el_Parque_Fundidora.jpg/960px-Pabell%C3%B3n_Sopladores_del_Museo_del_Acero_en_el_Parque_Fundidora.jpg'),
        mapUrl: maps('Horno3 Museo del Acero Parque Fundidora'),
        hours: '화~목 11:00–18:00 · 금~일 12:00–19:00 · 월 휴관', priceLevel: '$$', driveMin: 30, situations: ['family'],
    },
    {
        category: 'tour', name: 'Museo del Noreste (MUNE)',
        description: '멕시코 북동부와 미국 텍사스의 역사를 보여 주는 박물관. 멕시코 역사 박물관과 표 한 장으로 같이 볼 수 있습니다.',
        tags: ['박물관', '마크로플라사'], imageUrl: WM('7/7a/Museo_de_Historia_Mexicana_y_MUNE.jpg/960px-Museo_de_Historia_Mexicana_y_MUNE.jpg'),
        mapUrl: maps('Museo del Noreste MUNE Monterrey'),
        hours: '화~토 10:00–18:00 · 일 10:00–20:00 · 월 휴관', priceLevel: '$', driveMin: 30, situations: ['family'],
    },
    {
        category: 'tour', name: 'MARCO 현대미술관',
        description: '건축가 레고레타가 설계한 몬테레이 대표 미술관. 입구의 비둘기 조각이 유명합니다. 수요일·일요일은 무료.',
        tags: ['미술관', '수·일 무료'], imageUrl: WM('8/80/Fachada_MARCO.jpg/960px-Fachada_MARCO.jpg'),
        mapUrl: maps('MARCO Museo de Arte Contemporáneo Monterrey'),
        hours: '화~일 10:00–18:00 (수 20:00까지) · 월 휴관', priceLevel: '$', driveMin: 30,
    },
    {
        category: 'tour', name: 'Barrio Antiguo (옛 시가지)',
        description: '17~19세기 집들이 남은 옛 동네. 낮엔 카페·갤러리, 밤엔 바와 음악이 있는 거리입니다. 마크로플라사 바로 옆.',
        tags: ['산책', '카페', '야경'], imageUrl: WM('9/91/Monterrey_Barrio_Antiguo.JPG/960px-Monterrey_Barrio_Antiguo.JPG'),
        mapUrl: maps('Barrio Antiguo Monterrey'), priceLevel: '무료', driveMin: 30, situations: ['mustTry'],
    },
    {
        category: 'tour', name: 'La Huasteca 협곡 공원',
        description: '거대한 석회암 절벽 사이로 난 협곡. 드라이브·산책·암벽 등반 명소입니다. 입장료(1인 약 60페소)를 받을 때가 있습니다.',
        tags: ['자연', '드라이브', '등산'], imageUrl: WM('2/25/Rio_santa_catarina_la_huasteca.jpg/960px-Rio_santa_catarina_la_huasteca.jpg'),
        mapUrl: maps('Parque La Huasteca Santa Catarina'), priceLevel: '$', driveMin: 50, situations: ['dayTrip'],
    },
    {
        category: 'tour', name: 'Santiago · 라 보카 호수',
        description: '‘마법의 마을(Pueblo Mágico)’ 산티아고와 라 보카 호수. 호숫가 식당과 보트, 옛 성당 광장이 있어 반나절 나들이로 좋습니다. 말꼬리 폭포 가는 길.',
        tags: ['푸에블로 마히코', '호수', '반나절'], imageUrl: WM('1/17/Presa_La_Boca%2C_Santiago%2C_Nuevo_Le%C3%B3n%2C_M%C3%A9xico_-_3.jpg/960px-Presa_La_Boca%2C_Santiago%2C_Nuevo_Le%C3%B3n%2C_M%C3%A9xico_-_3.jpg'),
        mapUrl: maps('Presa Rodrigo Gómez La Boca Santiago Nuevo León'), priceLevel: '무료', driveMin: 60, situations: ['dayTrip', 'family'],
    },
    {
        category: 'tour', name: 'Estadio BBVA',
        description: '2026 월드컵 경기가 열린 몬테레이 축구 경기장(CF 몬테레이 홈). 산을 배경으로 한 경기장이 멋집니다.',
        tags: ['축구', '월드컵 경기장'], imageUrl: WM('e/e5/Estadio_BBVA_Bancomer_%281%29.jpg/960px-Estadio_BBVA_Bancomer_%281%29.jpg'),
        mapUrl: maps('Estadio BBVA Guadalupe Nuevo León'), driveMin: 30,
    },
    {
        category: 'tour', name: 'Cerro de la Silla (안장산)',
        description: '말안장 모양의 몬테레이 상징 산. 정상까지 등산로가 있고, 늘봄에서 가까워 아침 일찍 다녀오기 좋습니다.',
        tags: ['등산', '몬테레이 상징'], imageUrl: WM('0/01/Cerro_de_La_Silla_on_a_warm_day_%28Unsplash%29.jpg/960px-Cerro_de_La_Silla_on_a_warm_day_%28Unsplash%29.jpg'),
        mapUrl: maps('Cerro de la Silla sendero Guadalupe'), priceLevel: '무료', driveMin: 20, situations: ['dayTrip'],
    },
];

// 이미 있는 장소에 더할 정보 (이름 앞부분으로 찾음 · 이미 값이 있으면 건드리지 않음)
export const REC_SEED_UPDATES: Record<string, RecSeedUpdate> = {
    '갈비스': { priceLevel: '$$$', driveMin: 15, address: 'Av. Miguel Alemán km 14.2, Apodaca, N.L.' },
    '중국성': { priceLevel: '$$', driveMin: 10 },
    '꼬꼬리꼬': { priceLevel: '$$', driveMin: 15, address: 'Av. Miguel Alemán, Local 109, Apodaca, N.L.' },
    '오마트': { driveMin: 10, address: 'Antiguo Camino a Huinalá 100, El Milagro, Apodaca, N.L.' },
    '골목식당': { priceLevel: '$$' },
    '이자카야 한': { priceLevel: '$$$' },
    '민속촌': { priceLevel: '$$$' },
    '명가': { priceLevel: '$$', driveMin: 10, address: 'Isidoro Sepúlveda Martínez 690, Apodaca, N.L.' },
    '킴스마트': { driveMin: 10, address: 'Blvd. Julián Treviño Elizondo 200, Local 17 (Plaza La Castaña), Apodaca, N.L.', website: 'https://kimsmart.com.mx' },
    '우리 식당': { priceLevel: '$$' },
    'Gallo 71': { priceLevel: '$$$', driveMin: 35 },
    'La Nacional': { priceLevel: '$$$', driveMin: 35 },
    'Sonora Grill': { priceLevel: '$$$$', driveMin: 35 },
    'El Gran Pastor': { priceLevel: '$$', driveMin: 35 },
    'Tacos Orinoco': { priceLevel: '$' },
    'Los Arcos': { priceLevel: '$$$' },
    'Prime Steak': { priceLevel: '$$$$', driveMin: 35 },
    'Mochomos': { priceLevel: '$$$$', driveMin: 35 },
    'El Rey del Cabrito': { priceLevel: '$$$', driveMin: 30 },
    'La Casa Grande': { priceLevel: '$$$' },
    'Paseo La Fe': { driveMin: 15 },
    'Punto Valle': { driveMin: 35 },
    'Pueblo Serena': { driveMin: 40 },
    'Fashion Drive': { driveMin: 35 },
    'Galerías Monterrey': { driveMin: 35 },
    'Bioparque Estrella': { priceLevel: '$$$', driveMin: 80 },
    'Chipinque': { priceLevel: '$', driveMin: 45 },
    'Grutas de García': { priceLevel: '$$', driveMin: 50 },
    'Macroplaza': { priceLevel: '무료', driveMin: 30 },
    'Cola de Caballo': { priceLevel: '$', driveMin: 70 },
    'Paseo Santa Lucía': { priceLevel: '무료', driveMin: 30 },
    'Museo de Historia Mexicana': { priceLevel: '$', driveMin: 30, hours: '화~토 10:00–18:00 · 일 10:00–20:00 · 월 휴관' },
    'Parque Fundidora': { priceLevel: '무료', driveMin: 30 },
    'Mirador del obispado': { priceLevel: '무료' },
    'Hot Springs': { priceLevel: '$$' },
};
