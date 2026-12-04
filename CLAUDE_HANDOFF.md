# 늘봄 게스트하우스 앱 — 작업 인계 (Claude 점검 결과)

- 배포 주소: https://gen-lang-client-0912692873.web.app/
- Firebase 프로젝트: `gen-lang-client-0912692873`
- 최신 소스: 이 폴더 (`바탕화면/neulbom`)
- GitHub 저장소 `maga10174-lab/NEULBOM01`은 2025-11 버전이라 **오래됨** (인보이스, 일일 객실 현황표, 확인증, 휴지통 기능 없음). 이 폴더를 기준으로 작업할 것.

---

## 1. 이미 완료한 작업 (2026-11-28, Firebase 콘솔에서 적용)

### Firestore 보안 규칙 교체 ✅
- 기존: `match /{document=**} { allow read, write: if request.auth != null; }`
  → 앱이 방문자를 자동 익명 로그인시키므로 **모든 방문자가 예약/인보이스/게스트 정보를 읽기·수정·삭제 가능**했음.
- 신규 규칙: 이 폴더의 `firestore.rules` 참고
  - 관리자 = 익명 아닌 계정 + 이메일 3개만: `maga10174@gmail.com`, `maga101@naver.com`, `srdongkeun@gmail.com`
  - 공개 읽기: `gallery`, `recommendations`, `recommendation_categories`, `stats/visitors`
  - 방문자: `bookings` 생성만 (`status == 'pending'`, `createdAt == request.time`, `houseId` 없음)
  - 방문자 수: 정확히 +1만 허용

### Storage 보안 규칙 교체 ✅
- 기존: `allow read: if true; allow write: if request.auth != null;` (누구나 목록 조회, 익명도 덮어쓰기/삭제 가능)
- 신규 규칙: 이 폴더의 `storage.rules` 참고
  - 관리자만 읽기/쓰기
  - 방문자: `flight-tickets/` 에 이미지/PDF 10MB 이하 업로드만, 업로드 후 10분간 get 허용 (getDownloadURL용)

### Storage 최상위 소스 파일 18개 삭제 ✅
- `.env.local`, `App.tsx`, `vite.config.ts`, `package.json` 등이 버킷 루트에 공개돼 있었음 → 삭제. `cars/`만 남음.
- `.env.local`에 실제 Gemini 키가 있었다면 **키 재발급 필요** (35바이트라 PLACEHOLDER였을 가능성 높음).

### 검증 결과 ✅
- 익명 방문자: 항공권 업로드 + 예약 신청 성공, 관리자 화면에 표시됨
- 익명 방문자: bookings/invoices/houses 읽기, 예약 삭제, confirmed 생성, html 업로드, cars/ 업로드, 목록 조회, 방문자 수 +100 → 모두 차단
- 관리자 화면: 데이터·차량 사진 정상, 콘솔 에러 없음

### ⚠️ 의도적으로 하지 않은 것
- Authentication "회원가입 활성화" 끄기: 익명 로그인도 같은 signUp 경로를 써서 **예약 신청이 막힐 수 있음** → 끄지 않음. 대신 규칙의 이메일 목록으로 관리자 제한.

---

## 2. 반드시 지킬 것

1. **`firebase deploy` 시 규칙 덮어쓰기 주의**: `firebase.json`에 firestore/storage 규칙 파일이 지정돼 있으면, 그 파일 내용이 콘솔 규칙을 덮어씀. 배포 전에 이 폴더의 `firestore.rules`, `storage.rules`가 위 신규 규칙과 같은지 확인하고 `firebase.json`에 연결할 것.
2. 관리자 추가 시: Firebase 콘솔에서 계정 생성 + `firestore.rules`, `storage.rules`의 이메일 목록에 추가 후 배포.
3. 재배포는 **사용자 승인 후**. 수정 → `npm run build` → 로컬 확인(`npm run preview`) → 결과 보고 → 승인 후 `firebase deploy --only hosting`.
4. 프로덕션 데이터에 쓰는 테스트는 하지 말 것 (필요하면 Firebase 에뮬레이터 사용).

---

## 3. 코드 수정 (A~E 완료, 2026-11-28 배포 — 상세는 5번)

### A. 예약 삭제 확인창 없음 ✅ 완료
- 신규 예약 요청 목록의 휴지통 아이콘 → **확인 없이 즉시 삭제**됨.
- 삭제 전 확인 모달 추가 (가능하면 `confirm()` 대신 앱의 Modal 컴포넌트 사용).

### B. 게스트 동시 수정 시 데이터 손실 ✅ 완료
- 게스트가 `houses/{id}.guests` 배열에 저장되고, 입실/퇴실/확정 시 **로컬 state 배열로 문서 전체를 덮어씀** (`updateDoc(houseRef, { guests: updatedGuests })`).
- 관리자 3명이 동시에 쓰면 한쪽 변경이 사라질 수 있음.
- 수정: `checkInGuest`, `checkOutGuest`, `confirmBooking`, 자동 퇴실 등 guests를 바꾸는 모든 곳을 `runTransaction`으로 바꿔 서버의 최신 문서를 읽고 수정.
- 자동 퇴실(setInterval)이 있으면 관리자 기기마다 동시에 돌므로 트랜잭션 필수, 주기도 1초 → 1분 정도로.

### C. 관리자 로그인 시 주택 자동 수정 ✅ 완료
- `hooks/useGuestHouseData.ts` (house initialization): 로그인할 때마다 `defaultHouses`와 비교해 없는 주택을 **재생성**하고 capacity를 airbnb 10 / 게스트하우스 5 **이상으로 강제**.
- 일부러 삭제한 주택이 되살아나고, 수용 인원을 줄일 수 없음.
- 수정: 최초 1회만 실행(예: `settings/init` 플래그)하거나 제거. capacity 강제(`Math.max`)도 제거.

### D. 항공권 파일명 ✅ 완료
- `flight-tickets/${Date.now()}-${flightTicket.name}` → 원래 파일명(개인정보, 특수문자) 그대로 사용.
- 수정: `${Date.now()}-${crypto.randomUUID()}.${확장자}` 형태로. 업로드 전 클라이언트에서도 타입(image/*, pdf)·10MB 검사 (Storage 규칙과 동일하게).

### E. 정적 파일이 배포되지 않음 ✅ 완료
- `/robots.txt`, `/sitemap.xml`, `/google56e758c1e0ab79c4.html`, `/service-worker.js`, `/manifest.webmanifest` 요청 시 모두 **index.html(text/html)이 반환**됨 → SPA 리라이트로 빠짐.
- 영향: 검색엔진 robots/sitemap 미동작, Google Search Console 인증 실패, PWA 서비스워커 미등록.
- 수정: Vite 프로젝트면 이 파일들을 `public/` 폴더로 옮겨 `dist/`에 복사되게. `firebase.json`의 `hosting.public`이 `dist`인지 확인. 빌드 후 `dist/`에 파일이 있는지 확인.

### F. 기타 개선 (여유 있으면) — 아직 안 함
- 방문자 수 증가 로직은 신규 규칙과 호환됨 (`setDoc(..., {count: increment(1)}, {merge:true})`) — 변경 불필요, 동작 확인만.
- 번들 1.4MB 단일 파일 → 관리자 화면 `React.lazy`로 분리.
- `alert()` 85곳 → 토스트 알림.
- 최신 소스를 GitHub에 push해서 저장소 최신화.

---

## 4. 참고: 배포본에서 확인한 Firestore 컬렉션
`houses`, `bookings`, `cars`, `stay_history`, `deleted_guests`, `invoices`, `certificates`, `settings`(invoice), `stats`(visitors), `gallery`, `recommendations`, `recommendation_categories`
- 관리자 전용 구독은 `isAuthenticated`로 가드됨 (houses, bookings(limit 200), cars, stay_history).
- 공개 화면 사용: stats/visitors, gallery, recommendations, recommendation_categories, bookings 생성.

---

## 5. 2026-11-28 작업 기록 (Claude, 호스팅 배포 완료)

배포: `firebase deploy --only hosting --project gen-lang-client-0912692873` (보안 규칙은 배포하지 않음, 콘솔 규칙 유지)
배포 후 확인: 실제 사이트 번들 = 로컬 빌드(`index-WC8yW4NO.js`), 메인 화면 정상·콘솔 오류 없음, 정적 파일 6개 모두 200 + 올바른 Content-Type.

### A~E 처리 내용
- **A** `components/PendingBookingList.tsx`: 휴지통 → 앱 `Modal` 확인창 후 삭제.
- **B** `hooks/useGuestHouseData.ts`: `confirmBooking`, `checkInGuest`, `checkOutGuest`, 자동 퇴실을 `runTransaction`으로 변경 (서버 최신 문서 기준).
  - 이미 확정된 예약은 다시 확정 안 됨, 이미 퇴실한 게스트는 이력 중복 생성 안 함.
  - 자동 퇴실 주기 5초 → 1분, `housesRef` 사용(타이머가 주택 변경마다 재시작되지 않게).
  - `updateHouse`로 `guests` 배열을 넘기는 화면들(RoomList 게스트 추가/수정/삭제, 차량 배정, CarManagement)은 `mergeGuestChanges`로 **변경분만** 서버 최신 배열에 병합.
  - `components/RecycleBin.tsx` 복원도 트랜잭션으로 변경.
- **C** 로그인 시 기본 주택 재생성·capacity 강제(`Math.max`) 코드와 `defaultHouses` 목록 삭제. capacity는 값이 없을 때만 기본값(게스트하우스 5 / 에어비앤비 10) 표시.
- **D** 항공권 저장 경로 `flight-tickets/{시각}-{randomUUID}.{확장자}`. `validateFlightTicket`(이미지/PDF, 10MB 미만)를 파일 선택 시와 업로드 직전 모두 검사. 선택창에서 PDF 허용. (Firestore `flightTicketName`에는 원래 파일명이 계속 저장됨 — 관리자만 읽기 가능)
- **E** robots.txt, sitemap.xml, google56e758c1e0ab79c4.html, service-worker.js, manifest.webmanifest, icon.svg → `public/`. 빈 파일이던 manifest에 기본 내용 작성.
  - **서비스워커는 등록하지 않음** (index.html까지 캐시 우선이라 등록 시 배포 후 예전 화면이 보일 수 있음 → 등록하려면 캐시 전략부터 수정).

### 설정 파일
- `firebase.json` 새로 작성 (이 폴더에 없었음; 홈 폴더의 것은 다른 프로젝트용): `firestore.rules`, `storage.rules` 연결, `hosting.public = dist`, SPA 리라이트, service-worker no-cache, manifest Content-Type.
  - ⚠️ 이제 `firebase deploy`(옵션 없이)를 하면 이 폴더의 규칙 파일이 콘솔 규칙을 덮어씀. 호스팅만 배포할 땐 `--only hosting`.
- `.firebaserc` 새로 작성: default = `gen-lang-client-0912692873`.

### 함께 고친 것 (빌드/실행 오류)
- `components/TaskList.tsx`: 확인증 import 경로 오류(`./components/ReservationCertGenerator` → `./ReservationCertGenerator`).
- `components/RoomList.tsx`: 주택 카드 "이동" 버튼이 잘못된 함수를 호출 → 이동 모달이 열리도록 수정.
- `services/geminiService.ts`: `npm install` 때 `@google/genai`가 `latest`(3.6.1)로 설치되어, API 키 없이 클라이언트를 만들면 **앱 전체가 흰 화면**이 됨 → 키가 있을 때만 생성하도록 수정. (`package.json`은 여전히 `latest` — 버전 고정 권장)

### 주택 숨김 + 주택 관리 화면 (사용자 요청)
- 모든 화면에서 숨김: 아르테알 428, 타알 506, 라골 443, 라골 453, 라골 509, **프리바다6 거리 전체**(현재 415호).
  - DB는 수정하지 않고 `services/streets.ts`의 `DEFAULT_HIDDEN_HOUSES`, `DEFAULT_HIDDEN_STREETS`로 기본 숨김 처리.
  - 주택 문서에 `isHidden`(true/false)이 저장되면 그 값이 우선함 → 관리 화면에서 복원하면 `isHidden: false`.
  - 숨긴 주택도 자동 퇴실은 계속 처리됨.
- 새 화면: 통합 관리 센터 → 기타 관리 → **주택 관리 (Casas)** (`components/HouseSettings.tsx`, AdminView `houseSettings`)
  - 주택 추가(새 거리 직접 입력 가능), 거리·호수·방 수·수용 인원·유형 수정, 삭제(=숨김)·복원.
  - 같은 거리-호수 중복 저장 방지.
  - 거리·호수 변경 시 해당 주택에 배정된 예약의 `houseInfo`도 함께 변경 (숙박 이력·인보이스는 예전 이름 유지).
  - 거리 한글 이름은 주택 문서의 `streetKo`에 저장, 같은 거리의 모든 주택에 동기화.
- 훅: `houses`(보이는 주택만) / `allHouses`(전체, 주택 관리 화면용) / `addHouse`, `updateHouseInfo`, `setHouseHidden`.
- 거리 이름·순서: 각 컴포넌트에 흩어져 있던 `streetKor`, 거리 순서 하드코딩을 `services/streets.ts`(`streetLabel`, `compareHouses`, `getStreetList`)로 통합. `StreetName` 타입은 `string`으로 변경.

### 확인하지 못한 것
- 트랜잭션 동시 수정 동작은 실제로 두 기기에서 시험하지 않음 (프로덕션 데이터 테스트 금지 원칙). 에뮬레이터로 시험 가능.
- 주택 관리 화면의 저장·숨김·복원 버튼은 실제로 눌러 보지 않음 (실데이터 변경).

### 남은 할 일
- 3-F 항목 (번들 분리 — 현재 2.0MB, `alert()` → 토스트, GitHub 최신화). 이 폴더는 git 저장소가 아님.
- `package.json`의 `@google/genai: "latest"` 버전 고정.
- 서비스워커를 쓰려면 캐시 전략(네트워크 우선 등) 수정 후 등록 코드 추가.
- `/index.css`가 index.html에서 참조되지만 파일이 없음 (빌드 경고, 기능 영향 없음).

### 추가: 뉴스 메뉴 삭제 (2026-11-28 배포, 번들 `index-Dllj4Mgk.js`)
- 메인 화면 하단 메뉴에서 "뉴스(Noticias)" 버튼 제거 → 4칸(기본 정보·위치·서비스·추천). `components/BottomNav.tsx`
- `App.tsx`의 뉴스 자동 불러오기(1분마다 Gemini 호출 시도) 제거. 뉴스 화면 코드(`Dashboard.tsx`의 `MexicoNewsModal`)는 남아 있으나 여는 버튼이 없음.
- 검토했던 대안: Cloud Function이 Google 뉴스 RSS를 주기적으로 수집·번역해 Firestore에 저장하는 방식 (Blaze 요금제 + Gemini 키 필요) → 사용자가 메뉴 삭제를 선택.
- 캐시 설정 변경 (배포 완료): 기본 `max-age=3600` 때문에 배포 후 최대 1시간 예전 화면이 보이던 문제 해결.
  - `firebase.json` headers: 모든 경로 `no-cache`(매번 서버에 새 버전 확인), `/assets/**`(파일명에 해시 포함)만 `public, max-age=31536000, immutable`.
  - 배포 후 curl로 확인: `/`, SPA 경로, robots.txt, service-worker.js, manifest → `no-cache` / `/assets/index-*.js` → 1년 캐시.

### 추가: 에어비앤비 보라색 표시·분류 + 유형별 합계 (2026-11-28 배포, 번들 `index-BOjgn-nv.js`)
- `services/streets.ts`에 `compareHousesByType` 추가: 게스트하우스 먼저, 에어비앤비는 뒤로 모아 정렬.
- 주택 카드(`components/RoomList.tsx` HouseCard): 에어비앤비는 공실/예약 대기/입실 중 모두 보라색 계열, 배지도 보라색. 한 화면에 두 유형이 섞이면 "게스트하우스 · N채" / "에어비앤비 · N채" 두 구역으로 분류.
- 일별 객실 현황표(`components/TaskList.tsx`): 게스트하우스 행 다음에 보라색 "에어비앤비 (Airbnb)" 구분 줄, 에어비앤비 행은 보라색. 합계는 게스트하우스 / 에어비앤비 / 전체 합계 세 줄 (에어비앤비가 없으면 "합계" 한 줄).
- 통합 관리 메뉴 에어비앤비 버튼, 공과금 화면, 주택 관리 화면의 에어비앤비 표시도 보라색으로 통일 (기존 분홍색).


### 추가: 갤러리 동영상 파일 직접 업로드 (2026-11-28 배포, 번들 `index-8nPl7fB4.js`)
- 사진 관리 → + 추가 → 종류 "동영상 파일 업로드 (Subir video)". 100MB 이하 `video/*`만 허용, 업로드 진행률 표시. 기존 "유튜브 연결"도 그대로 사용 가능.
- 저장 위치 `gallery/videos/{시각}-{uuid}.{확장자}`, Firestore `gallery` 문서에 `type:'video'`, `videoUrl`, `filePath`. `youtubeId`는 이제 선택값(`types.ts`).
- `hooks/useGuestHouseData.ts`: `GALLERY_VIDEO_MAX_BYTES`, `validateGalleryVideo`, `addGalleryVideoFile`(uploadBytesResumable, 문서 등록 실패 시 파일 삭제). 항목 삭제 시 동영상 파일도 저장소에서 삭제.
- 방문자 갤러리(`Dashboard.tsx`)는 `<video controls>`로 재생, 관리 목록은 "▶ 동영상 / ▶ 유튜브" 표시.
- Storage 규칙 변경 없음 (관리자는 기존 규칙으로 모든 경로 쓰기 가능). 실제 영상 업로드는 사용자가 직접 확인.

### ⚠️ 배포 사고 (2026-11-28)
- 이 폴더에서 `firebase use`의 활성 프로젝트가 `flutter-ai-playground-b69d3`로 바뀌어 있어서(다른 작업에서 바뀐 것으로 추정), `.firebaserc` 기본값 대신 그쪽 호스팅에 neulbom 앱이 한 번 배포됨.
- 앞으로 배포는 반드시 `firebase deploy --only hosting --project gen-lang-client-0912692873` 처럼 프로젝트를 직접 지정할 것.
- ✅ 복구 완료 (2026-11-29, 사용자 승인): `firebase hosting:clone flutter-ai-playground-b69d3@b7f6ddaf01d1ee7f flutter-ai-playground-b69d3:live`로 이전 버전(2025-11-08, Firebase 기본 "Welcome" 페이지)으로 롤백. 출시 기록에 ROLLBACK으로 남음.
- 이 폴더의 `firebase use` 활성 프로젝트는 그대로 둠 (다른 작업에서 쓸 수 있음).

### 추가: 메인 화면 날씨 복구 (2026-11-29 배포, 번들 `index-BoStQvnb.js`)
- 원인: 날씨를 Gemini(구글 검색 도구)로 가져왔는데 API 키가 없어 항상 실패 → 회색 로딩 칸만 표시.
- `services/weatherService.ts` 신규: Open-Meteo(무료, 키 불필요)로 서울·몬테레이 현재 기온/날씨코드 조회 → 한글 설명. 30분 캐시(`weather_info_v2`), 실패 시 예전 값.
- `components/Dashboard.tsx` InfoWidget: 30분마다 갱신, 완전 실패 시 "날씨 보기 ›"(구글 날씨 링크). `geminiService.getWeatherInfo`는 더 이상 쓰지 않음.
- 배포 후 실제 사이트에서 서울 6° · 몬테레이 16° 표시 확인.

### 추가: 메인 화면 뉴스 (2026-11-29 배포, 번들 `index-Cy9r6HdH.js`)
- 중계 서버: Cloudflare Workers `neulbom-news` → https://neulbom-news.neulbom001.workers.dev (코드 `news-worker/`, 배포 `cd news-worker; npx wrangler@4 deploy`). 계정은 사용자 Cloudflare 계정(workers.dev 하위 도메인 `neulbom001`).
- `/news`: Bing 뉴스 RSS 여러 검색어를 합침(구글 뉴스 RSS는 Cloudflare IP에 503을 자주 줘서 예비). 탭: 누에보 레온 / 멕시코 / 한국 관련. 오래된 기사(스페인어 4일, 한국어 30일)·목록 페이지 제외, 비슷한 기사는 단어 겹침+AI로 묶어 대표 1건 + `related`. 제목·요약은 Workers AI로 한국어 번역(10개씩 차례로). 메모리 캐시 30분(번역률 70% 미만이면 5분).
- `/article?url=&mode=summary|full`: 방문자가 누를 때만 기사 본문을 가져와 AI 상세 요약/전체 번역. JSON-LD·<article>·MSN 데이터 주소(assets.msn.com) 사용. 약 70% 기사 성공, Milenio·Infobae 등은 Cloudflare 접속 거부(403). 허용 Origin만.
- 사이트: `components/NewsHeadlines.tsx`(뉴스 칸 + 한국어로 읽기 창), `services/newsService.ts`(서버 주소 상수).
- ⚠️ 2026-11-29 개발 중 시험 호출로 Workers AI 무료 한도(하루 10,000 뉴런, UTC 0시 초기화)를 다 써서 배포 직후 번역이 일시 중단됨. 또 `@cf/google/gemma-3-12b-it`가 "account is not allowed"(5018)로 응답 → 실제로는 비싼 Llama 3.3 70B가 번역을 맡고 있음. 한도 관리(번역 결과 KV 공유 캐시, 저렴한 모델, 갱신 주기) 필요.
- ✅ 무료 한도 절약 개선 (2026-11-29, 뉴스 서버만 배포 — 사이트 변경 없음):
  - KV 네임스페이스 `NEWS_KV`(id 783bb1cea6374484b5090bec4905e998) 추가. `news:v1`(뉴스 목록, 모든 서버 공유), `dict:v1`(원문→번역 사전, 이미 번역한 제목·요약은 AI 재호출 안 함), `article:{mode}:{sha1(url)}`(기사 요약/전체 번역 3일 보관).
  - 모델: 제목·요약·중복판단은 Qwen3 30B → Llama 4 Scout → Llama 3.3 70B 순, 기사 본문은 Scout → 70B. Qwen은 `/no_think` + `<think>` 제거.
  - 한도 초과(4006) 감지 시 다음 UTC 0시까지 AI 호출 중단, 기사 창에 "오늘 무료 AI 번역 사용량을 모두 썼습니다…(몬테레이 오후 6시/한국 오전 9시 이후)" 안내.
  - ⚠️ 배포 시점에 한도가 이미 소진돼 있어 Qwen/Scout 번역 품질·동작은 아직 확인 못 함 → 한도 초기화(UTC 0시) 후 `/news` 번역률(coverage)과 기사 읽기를 확인할 것.

### 추가: 일별 객실 현황표 매일 자동 저장 (2026-11-29, 이 컴퓨터)
- 스크립트: `tools/daily-sheet-export/export.mjs` (firebase-admin 13.10.0). 사이트 OccupancySheetModal과 같은 계산(오늘부터 30일, 숨김 주택 제외, 게스트하우스→에어비앤비 정렬, 출국 표시, 합계 3줄). `node export.mjs --print`로 저장 없이 확인.
- 설정 `tools/daily-sheet-export/config.json`: 키 `C:\Users\병욱\.neulbom\daily-export-key.json`(OneDrive 밖), 저장 폴더 `바탕 화면\늘봄 객실현황`(파일명 `늘봄_일별객실현황_YYYY-MM-DD.csv`, UTF-8 BOM).
- 키: 서비스 계정 `daily-sheet-export@gen-lang-client-0912692873.iam.gserviceaccount.com`, 역할 Cloud Datastore 뷰어(읽기 전용). 권한 확인용 `check-permission.mjs`.
- Windows 작업 스케줄러 "늘봄 객실현황 자동저장": 매일 07:00, 놓치면 켜질 때 실행(StartWhenAvailable), `run-export.cmd` → 로그 `export.log`.
- ✅ 중복 주택 문서 정리 (2026-11-29, 사용자 승인 '전부 삭제'): `houses` 252개 → 21개(실제 주택 21채, 그중 숨김 6). 사이트가 쓰던 문서 ID 순 첫 문서만 남기고 231개 삭제(Firebase CLI 계정으로 Firestore REST commit). 삭제 전 전체 백업 `C:\Users\병욱\.neulbom\backups\houses-backup-2026-11-29T09-38-50-673Z.json`. 중복에만 있던 '입실 중' 장기 손님 2명(413 백형/서연 ~2030-12-22, 447 영감 ~2029-12-30)·옛 메모 11개·지난 손님 48건·예전 공과금 값도 함께 삭제됨(백업에 남음). 삭제 후 사이트 현황표 15채·합계 동일 확인. 분석 스크립트 `tools/daily-sheet-export/analyze-duplicates.mjs`, `inspect-*.mjs`.

## 2026-11-29 뉴스: 번역 안 된 스페인어 기사 숨김 (배포 완료)
- components/NewsHeadlines.tsx: 누에보 레온/멕시코 탭은 titleKo 있는 기사만 표시, 한국 관련 탭은 그대로. 빈 탭은 숨기고, 보일 기사가 없으면 뉴스 칸 전체 숨김.
- 배포: firebase deploy --only hosting --project gen-lang-client-0912692873 (번들 index-CSPIiCww.js)
- 디자인 시안 3안(A 카드형/B 목록형/C 사진+하단탭): https://claude.ai/artifact/XZMF58ntFswNj37PvRJysU (아직 미적용)

## 2026-11-29 일별 객실현황표: 게스트하우스/에어비앤비 구분 (배포 완료)
- components/TaskList.tsx OccupancySheetModal: 엑셀형 표는 그대로. 위에 구분 요약 카드 3개(게스트하우스 초록/에어비앤비 보라/전체: 채 수, 오늘 투숙, 이번 달 입실·퇴실 예정), 표 안에 게스트하우스 초록 띠 + No. 칸 색, 각 묶음 아래 소계 줄. 하단은 전체 합계만.
- totalCheckIn/Out 이 {guesthouse, airbnb} 객체로 바뀜.
- 미리보기 확인: 12채 5명 / 3채 10명 / 15채 15명.
- (추가) 에어비앤비 색을 파스텔 보라(#EADFF8 띠, #F4EEFC/#FBF8FE 칸, 글자 #5E4A84)로 변경. 여전히 미배포.
- 엑셀형+막대 달력 시안 4종(MixBars/MixLine/MixWide/MixPhone)을 디자인 캔버스에 추가. 아직 미적용.

## 2026-11-29 일별 객실현황표: A안(엑셀형 + 막대) 적용 (배포 완료, 번들 index-WcHmWTzq.js)
- TaskList.tsx: 날짜 칸에 입실~출국 막대(게스트하우스 #BFE3CC, 에어비앤비 #E4D7F6, 입실 예정 = 흰 바탕 점선, 출국일 "◀출국"). 같은 날 교대는 칸 반씩.
- 같은 입실·출국일·상태 손님은 막대 하나로 합침(인원 합산). 기간이 겹치면 줄(lane)을 나눠 위아래로.
- 소계/합계 = 그날 묵는 인원(입실일 포함, 출국일 제외). 오늘 칸은 예전과 같음(오늘 15명 확인). 출국일 없는 예약은 기간 끝까지 이어짐.
- 게스트하우스 띠·번호 칸도 파스텔 연두. 머리줄 z-30 (막대 위).

## 2026-11-29 현황표 다듬기 (배포 완료)
- Modal.tsx: 바깥 div에 style margin 0 (부모 .space-y-8 의 margin-top 32px 때문에 전체화면 창이 아래로 밀려 뒤 헤더 '늘봄'이 비쳤음).
- TaskList.tsx 현황표: 출국일 칸 배경 #FDE3DC, 선 #D6D6D0·머리줄 #F3F3EF·오늘 #FFF3C4로 밝게, 글자 gray-800, 소계/합계 숫자 15px extrabold. 인쇄 CSS(검은 선)는 그대로.
- 참고: 이 시점에 447호(Arteal)·231호(PRIVADA3)가 isHidden=true 로 바뀌어 현황표 13채로 보임(코드 변경과 무관, 사이트에서 숨김 처리된 것).

## 공과금 관리 주택별 수정 + 휴대폰 화면 (2026-11-29, 배포 완료 index-qAtsEoak.js)
- components/UtilityList.tsx 전면 개편. App.tsx에서 updateHouse 전달.
- 주택별 '수정' 버튼 → 아래에서 올라오는 수정 창: GAS/수도/전기/인터넷 번호 + 매월 납부일(1~31 숫자) 저장 (updateHouse(house.id, {utilities})).
- 휴대폰: 검색칸(호수), 가로 스크롤 거리 칩, 카드 2x2 칸(번호 누르면 복사), 게하/에어비앤비 색 구분. PC 표·인쇄는 유지(+수정 열).
- 숨긴 주택(isHidden)은 목록에서 제외. 원본 백업: scratchpad/UtilityList.backup.tsx

## 주택 관리 창 입국·출국 항공편 (2026-11-30, 배포 완료 index-DQ33_8LZ.js)
- types.ts Guest에 departureFlightNumber(출국 항공편) 추가. flightNumber = 입국 항공편.
- components/RoomList.tsx: 조회 버튼 없음. 저장된 항공편은 '✈ 입국 AM1234' / '✈ 출국 …' 칩으로 표시, 누르면 구글 항공편 현황 새 창.
- 새 게스트 등록·게스트 수정 폼에 입국/출국 항공편 칸 (대문자·공백 제거 후 저장).
- 메모 속 대문자 항공편 번호(AM1234, KE 081, Y4 945 등)도 자동 인식해 누르면 조회 (FlightLinkText). 주택 카드에도 적용.
- 참고: 2026-11-30 22:34 node_modules/.bin이 사라져 npm install로 복구(lockfile 변경 없음).
- (2026-11-30 추가, 배포 완료 index-D5QsmbFD.js) 새 게스트 등록 폼에 메모 칸(textarea) 추가, 입력 중 '메모 속 항공편' 버튼 미리 표시. 메모 인식 확대: 소문자·섞임도 붙여 쓴 3~4자리(am1234, Ke081)는 인식.
- 미리보기: scratchpad/flighttest/site 를 python http.server 4181로 띄워 크롬에서 확인 (예시 데이터, 실제 DB와 무관).

## 일부 먼저 출국 + 일행 인보이스 (2026-11-30, 배포 완료 index-Dr1H49Eu.js)
- types: Guest.partyId(일행 묶음), StayRecord.partyId/guestCompany 추가.
- RoomList ManageHouseModal: 2명 이상 손님에 '일부 먼저 출국' 버튼 → 인원·출국일·출국 항공편 입력 → 원래 건 인원 감소 + '이름 일행' 새 건(같은 partyId, bookingId 없음, 렌트카 없음). 손님 줄에 인원/일행 배지.
- useGuestHouseData: 퇴실(수동·자동) 이력에 partyId/guestCompany 저장. syncBookingToHouse는 partyId 있는 손님의 인원을 덮어쓰지 않음.
- InvoiceGenerator: initialGuest에 partyId 있으면 주택 손님 + stay_history(partyId로 조회)에서 일행을 모아 '한 장으로 합치기'(기본)/'사람별로 따로' 선택 상자. 자동 항목만 바꿔 끼우고 직접 추가한 항목은 유지.
- 주의: 기존(이번 배포 전) 퇴실 이력에는 partyId가 없음 → 나누기 이후 손님부터 적용.

## 게스트 하우스 위치 (2026-12-01, 배포 완료 index-BkAIHiGw.js)
- 소개 화면(게스트 하우스 소개)의 늘봄 게스트하우스·늘봄 식당 버튼 아래 '게스트 하우스 위치' 버튼 → 구글 지도(알메리아 5단지, Retamar 420 기준 위성 z17) + 단지 사진(components/ComplexMap.tsx, public/complex-map.jpg).
- ComplexMap: 14채 번호 버튼 → 사진 위 노란 원 강조, 사진 누르면 크게 보기(확대/축소). 위치 좌표는 사진 픽셀 기준 SPOTS 배열.
- 주의: 'Ragol 491' 같은 집 주소 검색은 다른 동네 Ragol 길로 잡혀서 쓰지 않음.

## 단지 지도 위치 편집 (2026-12-01, 배포 완료 index-DpLTh2P_.js + firestore.rules)
- 공개 문서 public_info/complex_map {spots:[{houseId,label,x,y,bakedX?,bakedY?}], updatedAt}. 없으면 기본 14채(services/complexMap.ts DEFAULT_SPOTS).
- firestore.rules: public_info 읽기 공개 (쓰기는 기본 규칙=관리자만). 배포 전 실제 규칙과 비교해 이 4줄 외 차이 없음 확인.
- 관리자: 주택 관리 > '지도 위치'(빨간 숫자=지도에 없는 주택 수) → ComplexMapEditor: 위치 지정/교정(사진 탭, ▲▼◀▶ 5px)/지도에서 빼기/저장.
- 손님 ComplexMap: onSnapshot 실시간. 인쇄된 표시와 다른 위치(새 주택·교정)는 앱이 빨간 표시+이름표를 그림(cqw 단위). 인쇄된 원래 표시는 사진에 남음.

## 코드 정리 + 고객 방문 내역 메뉴 (2026-12-04, 빌드 완료 index-BA8X-LTN.js, 아직 미배포)
- 수정 전 백업: C:\Users\병욱\.neulbom\backups\src-before-cleanup-2026-12-04
- 삭제: services/geminiService.ts 전체(키 이름 불일치로 한 번도 작동 안 함 — 예약 음성 알림, 옛 MexicoNewsModal/NewsArticle/NewspaperHeader, 'news' 모달·hasUnreadNews), @google/genai 패키지, env.d.ts, vite.config의 API_KEY define, index.html의 AI Studio importmap과 없는 /index.css 링크, TaskList의 StatCard·OccupancyCalendar, 빈 MusicPlayer, cleanupDefaultData(버튼 없음, 대상 목록도 빈 배열), newsService의 translateLink/translatePageLink, 미사용 import·변수 60여 개. `tsc --noUnusedLocals` 통과.
- 환율: services/exchangeRates.ts 로 공용화(메인 ExchangeRates 카드 + 인보이스). 인보이스 '실시간 환율'은 열 때 표시만, '인보이스에 적용' 버튼을 눌러야 인보이스 환율 변경.
- 새 화면: 통합 관리 → 기타 관리 → 고객 방문 내역 (components/GuestHistory.tsx, AdminView 'guestHistory'). stay_history + allHouses 손님(입실 중·예약)을 읽기만 함. 연도 선택, 월 칩, 이름/회사 검색(6명 이하면 고객 카드), 엑셀형 표(칸=그 달 숙박일수, 횟수·숙박 합계), 월 선택 시 월간 목록, CSV(UTF-8 BOM) 다운로드. 같은 이름은 공백·대소문자 무시로 묶음, 회사명 빈 기록은 같은 이름의 다른 기록으로 채움.
- 확인: 가짜 데이터 임시 페이지로 화면·검색·월 선택 확인(임시 파일 삭제함). 실제 관리자 로그인 화면은 확인 못 함.

## 2026-12-04 일별 객실현황표 거리 칸 어긋남 수정 (배포, 번들 `index-CfdMFmWB.js`)
- TaskList.tsx streetRowInfo: 같은 거리라도 게스트하우스↔에어비앤비가 바뀌면 rowSpan 묶음을 새로 시작. (게하 마지막·에어비앤비 첫 집이 둘 다 라골이라 소계/구분 줄을 건너 합쳐지면서 489·507 거리 칸 누락, 491 거리명이 아래로 밀렸음)

## 2026-12-04 운영·품질 개선 10가지 (2026-12-04 호스팅+Firestore 규칙 배포 완료, 번들 index-CsopN1Xq.js. 텔레그램 비밀값·Worker 재배포는 아직)
- 관리자 첫 화면 맨 위 '오늘 할 일'(`components/TodayTasks.tsx`): 새 예약·오늘 입실/퇴실·입실 처리 안 된 지난 입실·내일 입실, 바로 '입실 처리' 버튼, 텔레그램 알림 테스트 버튼.
- 월별 통계(`components/StatsReport.tsx`, AdminView `stats`): 게스트하우스/에어비앤비 가동률, 입실 손님, 인보이스 매출(페소 환산). 읽기만 함.
- 손님 예약 상태: 예약 신청 시 `booking_status/{예약ID}`(상태·날짜만)를 같은 batch로 생성, 확정·주택 변경·삭제 시 함께 갱신. 손님은 예약 번호/이 기기 기록으로 '내 예약 확인'(`components/MyBookingStatus.tsx`, `services/myBookings.ts`).
  - ⚠️ **firestore.rules에 booking_status 규칙 추가 → 호스팅과 함께 `--only hosting,firestore:rules` 배포 필수.** 규칙 없이 호스팅만 배포하면 손님 예약 신청이 실패함.
- 새 예약 텔레그램 알림: 사이트 → 뉴스 Worker `POST /notify`(허용 Origin, IP당 시간 6회) → 텔레그램. 비밀값 `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`(쉼표로 여러 명) 필요. 대화방 ID 확인: `GET /telegram-chats`. Worker 배포 `cd news-worker; npx wrangler@4 deploy`.
- 손님 화면 언어 선택(`services/lang.ts`, `components/LangSwitch.tsx`): 한국어+Español(기본)/한국어/Español. 메인 버튼·하단 메뉴·예약 화면·내 예약 확인에 적용, 안내 창 본문은 아직 두 언어 병기.
- `alert()` 67곳 → `showToast()`(`services/toast.ts`, `components/ToastHost.tsx`).
- 관리자 화면 `React.lazy` 분리: 첫 화면 JS 1.63MB → 0.82MB.
- package.json 버전 고정(설치된 버전 그대로). `@google/genai`는 이미 사용 안 함.
- 서비스워커 재작성(페이지는 네트워크 우선, /assets 캐시 우선) + 빌드본에서만 등록(`index.tsx`).
- 이 폴더를 git 저장소로 만듦 (원격 push 안 함). `.gitignore`에 .firebase/.wrangler/.vs/.claude, 손님 정보 들어 있는 `duplicates-to-delete.json` 제외.
