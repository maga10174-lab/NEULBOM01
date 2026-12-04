// 늘봄 일별 객실 현황표 → CSV 자동 저장
// 사이트의 '일별 객실 현황표 (Hoja Diaria)'와 같은 계산으로 오늘부터 30일치를 만듭니다.
// (components/TaskList.tsx OccupancySheetModal, services/streets.ts 와 같은 규칙)
//
// 사용법:
//   node export.mjs                 → 저장
//   node export.mjs --print         → 저장하지 않고 화면에만 출력 (확인용)
// 설정 (config.json, 이 폴더):
//   { "keyFile": "서비스 계정 키(JSON) 경로", "outDir": "저장 폴더" }
//
// Firestore를 '읽기만' 합니다. 키는 읽기 전용 권한(Cloud Datastore 뷰어)으로 만드는 것을 권장합니다.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const printOnly = process.argv.includes('--print');

// ---------- 거리 이름·순서·숨김 (services/streets.ts 와 동일) ----------
const DEFAULT_STREET_LABELS = {
  Arteal: '아르테알', Retamar: '레타마르', Tahal: '타알', Ubedas: '우베다스',
  Ragol: '라골', Vera: '베라', PRIVADA3: '프리바다3', PRIVADA6: '프리바다6',
};
const DEFAULT_STREET_ORDER = ['Arteal', 'Retamar', 'Tahal', 'Ubedas', 'Ragol', 'Vera', 'PRIVADA3', 'PRIVADA6'];
const DEFAULT_HIDDEN_HOUSES = new Set(['Arteal-428', 'Tahal-506', 'Ragol-443', 'Ragol-453', 'Ragol-509']);
const DEFAULT_HIDDEN_STREETS = new Set(['PRIVADA6']);

const isHouseHidden = (h) =>
  typeof h.isHidden === 'boolean'
    ? h.isHidden
    : DEFAULT_HIDDEN_HOUSES.has(`${h.street}-${h.number}`) || DEFAULT_HIDDEN_STREETS.has(h.street);

// ---------- 몬테레이 기준 날짜 ----------
const mexicoToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
};

// ---------- 데이터 읽기 ----------
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(config.keyFile, 'utf8'))) });
const db = getFirestore();
const snap = await db.collection('houses').get();
// 같은 거리·호수 문서가 여러 개면 첫 번째(문서 ID 순)만 사용 — 사이트(useGuestHouseData)와 같은 규칙
const unique = new Map();
for (const d of snap.docs) {
  const h = d.data();
  if (!h.street || typeof h.number === 'undefined') continue;
  const key = `${h.street}-${h.number}`;
  if (!unique.has(key)) unique.set(key, { id: d.id, guests: [], ...h, houseType: h.houseType || 'guesthouse' });
}
const allHouses = [...unique.values()];

// 거리 이름(주택 문서의 streetKo 우선)과 순서
const labels = { ...DEFAULT_STREET_LABELS };
const extra = new Set();
for (const h of allHouses) {
  if (h.streetKo && String(h.streetKo).trim()) labels[h.street] = String(h.streetKo).trim();
  if (h.street && !DEFAULT_STREET_ORDER.includes(h.street)) extra.add(h.street);
}
const order = [...DEFAULT_STREET_ORDER, ...[...extra].sort((a, b) => a.localeCompare(b))];
const streetIdx = (s) => (order.indexOf(s) === -1 ? order.length : order.indexOf(s));
const streetLabelWithEn = (s) => (labels[s] && labels[s] !== s ? `${labels[s]} ${s}` : s);

const houses = allHouses
  .filter((h) => !isHouseHidden(h))
  .sort((a, b) => {
    const ta = a.houseType === 'airbnb' ? 1 : 0;
    const tb = b.houseType === 'airbnb' ? 1 : 0;
    if (ta !== tb) return ta - tb;
    const d = streetIdx(a.street) - streetIdx(b.street);
    if (d !== 0) return d;
    return String(a.number).localeCompare(String(b.number), undefined, { numeric: true });
  });

// ---------- 표 만들기 ----------
const today = mexicoToday();
const dates = Array.from({ length: 30 }, (_, i) => addDays(today, i));
const header = ['No.', '거리', '호수', '유형', '고객'];
let prevMonth = null;
for (const ds of dates) {
  const [, m, d] = ds.split('-').map(Number);
  const label = `${m}.${d}`;
  header.push(ds === today ? `${label}(오늘)` : label);
  prevMonth = m;
}

const n = (g) => Number(g.numberOfGuests) || 0;
const totals = { guesthouse: new Array(30).fill(0), airbnb: new Array(30).fill(0) };
const rows = [header];

houses.forEach((house, idx) => {
  const guests = Array.isArray(house.guests) ? house.guests : [];
  const isAirbnb = house.houseType === 'airbnb';

  // 오늘 머무는 손님 + 오늘 도착 예정 손님 (이름 · 회사)
  const active = guests.filter((g) => {
    const resident = g.isCheckedIn && (!g.checkOutDate || g.checkOutDate > today);
    const arriving = !g.isCheckedIn && g.checkInDate === today;
    return resident || arriving;
  });
  const names = active.map((g) => [g.guestName, g.guestCompany].filter(Boolean).join(' ')).join(' / ');

  const cells = dates.map((ds, i) => {
    let count = 0;
    let out = 0;
    for (const g of guests) {
      // 도착일이 지났는데 아직 입실 안 한 예약은 제외
      if (!g.isCheckedIn && g.checkInDate < today) continue;
      if (g.checkOutDate === ds) out += n(g);
      if (ds === today) {
        const resident = g.isCheckedIn && (!g.checkOutDate || g.checkOutDate > today);
        const arriving = !g.isCheckedIn && g.checkInDate === today;
        if (resident || arriving) count += n(g);
      } else if (!g.isCheckedIn && g.checkInDate === ds) {
        count += n(g); // 앞으로의 날짜는 입실 예정일에만 표시
      }
    }
    (isAirbnb ? totals.airbnb : totals.guesthouse)[i] += count;
    return [count ? String(count) : '', out ? `출국: ${out}명` : ''].filter(Boolean).join(' ');
  });

  rows.push([String(idx + 1), streetLabelWithEn(house.street), String(house.number), isAirbnb ? '에어비앤비' : '게스트하우스', names, ...cells]);
});

const blank = ['', '', '', ''];
const fmt = (arr) => arr.map((v) => (v ? String(v) : ''));
rows.push(['게스트하우스 합계', ...blank, ...fmt(totals.guesthouse)]);
if (houses.some((h) => h.houseType === 'airbnb')) rows.push(['에어비앤비 합계', ...blank, ...fmt(totals.airbnb)]);
rows.push(['전체 합계', ...blank, ...fmt(totals.guesthouse.map((v, i) => v + totals.airbnb[i]))]);

// ---------- CSV 저장 ----------
const esc = (v) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = rows.map((r) => r.map((v) => esc(String(v ?? ''))).join(',')).join('\r\n') + '\r\n';

if (printOnly) {
  console.log(csv);
  console.log(`(확인용 출력 · 주택 ${houses.length}채 · ${today} 기준)`);
} else {
  fs.mkdirSync(config.outDir, { recursive: true });
  const file = path.join(config.outDir, `늘봄_일별객실현황_${today}.csv`);
  fs.writeFileSync(file, '﻿' + csv, 'utf8'); // BOM: 엑셀·MR Office에서 한글이 깨지지 않게
  console.log(`${new Date().toISOString()} 저장 완료: ${file} (주택 ${houses.length}채)`);
}
