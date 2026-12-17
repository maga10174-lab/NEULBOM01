
// 거리 이름은 '주택 관리' 화면에서 자유롭게 추가할 수 있으므로 문자열로 둡니다.
// (기본 거리: Arteal, Retamar, Tahal, Ubedas, Ragol, Vera, PRIVADA3, PRIVADA6)
export type StreetName = string;
export type PublicView = 'intro' | 'booking';
export type AdminView = 'home' | 'dashboard' | 'integratedManagement' | 'management' | 'vacantList' | 'occupiedList' | 'gallery' | 'allHousesStatus' | 'confirmedList' | 'carManagement' | 'airbnbList' | 'reservedList' | 'utilities' | 'recommendationManagement' | 'pendingList' | 'invoice' | 'reservationCert' | 'recycleBin' | 'houseSettings' | 'guestHistory' | 'stats' | 'homeContent' | 'reservationRequests';
export type HouseType = 'guesthouse' | 'airbnb';

export interface Guest {
  id: string;
  bookingId?: string; // To link guest to a booking for easier deletion
  guestName: string;
  guestCompany: string;
  rentalCar: string;
  numberOfGuests: number;
  checkInDate: string;
  checkOutDate: string;
  isCheckedIn?: boolean;
  scheduledCheckoutTime?: string; // ISO string for auto-checkout
  flightNumber?: string; // Added flight number
  departureFlightNumber?: string; // 출국 항공편
  partyId?: string; // 같은 일행(일부 먼저 출국으로 나눈 경우) 묶음 표시
  memo?: string; // Added guest-specific memo
}

export interface DeletedGuest extends Guest {
  originalHouseId: string;
  originalHouseStreet: StreetName;
  originalHouseNumber: string;
  deletedAt: any; // Firestore Timestamp
}

// New Interface for historical data
export interface StayRecord {
  id: string;
  guestName: string;
  numberOfGuests: number;
  checkInDate: string;
  checkOutDate: string;
  houseStreet?: string;
  houseNumber?: string;
  checkoutTimestamp?: any; 
  guestCompany?: string;
  partyId?: string; // 일행 묶음 (인보이스 합치기용)
}

export interface HouseUtilities {
  gas?: string;
  gasPaymentDate?: string;
  
  water?: string;
  waterPaymentDate?: string;
  
  electricity?: string;
  electricityPaymentDate?: string;
  
  internet?: string;
  internetPaymentDate?: string;
  
  paymentDate?: string; // General fallback or Legacy
}

export interface House {
  id:string;
  street: StreetName;
  number: string;
  rooms: number;
  capacity: number;
  beds?: number; // 침대 수 (일별 객실 현황표에서 입력)
  guests: Guest[];
  memo?: {
    text: string;
    color: string;
    fontSize: 'small' | 'medium' | 'large';
  };
  utilities?: HouseUtilities;
  houseType?: HouseType;
  streetKo?: string; // 거리 한글 이름 (새로 추가한 거리용)
  isHidden?: boolean; // true면 모든 화면에서 숨김 ('주택 관리'에서 복원 가능)
  hasUnreadChanges?: boolean; // Flag for update tracking
  lastUpdated?: any; // Timestamp of the last update
}

export interface Booking {
  id: string; // Changed from number
  guestName: string;
  phoneNumber?: string; // Added phone number field
  arrivalDate: string;
  departureDate: string;
  flightTicketUrl?: string; // Changed from File
  flightTicketName?: string;
  kakaoId: string;
  flightNumber: string;
  status: 'pending' | 'confirmed';
  numberOfGuests?: number;
  houseId?: string;
  houseInfo?: { street: StreetName, number: string };
  createdAt?: any; // Firestore Timestamp of creation
}

export type GalleryCategory = 'guesthouse' | 'restaurant';

export type GalleryImage = {
  id: string;
  type: 'image';
  url: string;
  filePath?: string; // Add this line for stable deletes
  alt: string;
  category: GalleryCategory;
  order: number; // Added for sorting
  isVisible?: boolean;
};

export type GalleryVideo = {
  id: string;
  type: 'video';
  /** 유튜브 영상 ID (유튜브 연결 방식일 때) */
  youtubeId?: string;
  /** 직접 올린 동영상 파일의 주소 (파일 업로드 방식일 때) */
  videoUrl?: string;
  /** 직접 올린 동영상 파일의 저장 경로 (삭제용) */
  filePath?: string;
  title: string;
  category: GalleryCategory;
  order: number; // Added for sorting
  isVisible?: boolean;
};

export type GalleryMediaItem = GalleryImage | GalleryVideo;

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success';
}

export type CarStatus = 'available' | 'rented' | 'maintenance';

export interface Car {
  id: string;
  model: string;
  plateNumber: string;
  status: CarStatus;
  currentGuest?: string;
  rentalDate?: string; // Added rental date
  notes?: string;
  imageUrl?: string;
  imagePath?: string;
}

export type RecommendationCategory = 'food' | 'shopping' | 'tour' | 'korean';

export interface RecommendationItem {
    id: string;
    category: RecommendationCategory;
    name: string;
    description: string;
    tags: string[];
    imageUrl: string;
    imagePath?: string; // For storage cleanup
    mapUrl: string;
    imagePosition?: 'object-center' | 'object-top' | 'object-bottom' | 'object-left' | 'object-right';
    // 추천 화면 개편 (2026-12) — 모두 선택 입력
    driveMin?: number | null;   // 늘봄에서 차로 몇 분
    priceLevel?: string;        // '$' ~ '$$$$' 또는 '무료'
    tip?: string;               // 사장님 한마디
    situations?: string[];      // 상황별 묶음 키 (REC_SITUATIONS)
    phone?: string;             // 전화번호
    hours?: string;             // 영업시간 (예: 월~토 11:00–22:00)
    address?: string;           // 주소
    website?: string;           // 홈페이지·예약 링크
}

export interface RecommendationCategoryConfig {
    id: RecommendationCategory;
    title: string;
    sub: string;
    imageUrl: string;
    imagePath?: string;
}
