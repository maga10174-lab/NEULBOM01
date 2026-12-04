// 중복 주택 문서 분석 + 전체 백업 (읽기만 함, 아무것도 바꾸지 않음)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(config.keyFile, 'utf8'))) });
const db = getFirestore();

const toPlain = (v) =>
  v instanceof Timestamp ? { __timestamp: v.toDate().toISOString() }
  : Array.isArray(v) ? v.map(toPlain)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toPlain(x)]))
  : v;

const housesSnap = await db.collection('houses').get();
const docs = housesSnap.docs.map((d) => ({ id: d.id, data: d.data() }));

// 1) 전체 백업
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = 'C:\\Users\\병욱\\.neulbom\\backups';
fs.mkdirSync(backupDir, { recursive: true });
const backupFile = path.join(backupDir, `houses-backup-${stamp}.json`);
fs.writeFileSync(backupFile, JSON.stringify(docs.map((d) => ({ id: d.id, data: toPlain(d.data) })), null, 2), 'utf8');

// 2) 거리-호수별로 묶기 (문서 ID 순 첫 문서 = 사이트가 쓰는 문서)
const groups = new Map();
const broken = [];
for (const d of docs) {
  const h = d.data;
  if (!h.street || typeof h.number === 'undefined') { broken.push(d.id); continue; }
  const key = `${h.street}-${h.number}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(d);
}

// 3) 다른 컬렉션이 중복 문서 ID를 가리키는지
const refCount = new Map();
const countRefs = async (col, field) => {
  const s = await db.collection(col).get();
  for (const d of s.docs) {
    const id = d.get(field);
    if (id) refCount.set(id, (refCount.get(id) || 0) + 1);
  }
  return s.size;
};
const sizes = {
  bookings: await countRefs('bookings', 'houseId'),
  stay_history: await countRefs('stay_history', 'houseId').catch(() => 'n/a'),
};

const meaningful = (h) => {
  const notes = [];
  if (Array.isArray(h.guests) && h.guests.length) notes.push(`손님 ${h.guests.length}명`);
  if (h.memo && (h.memo.text || typeof h.memo === 'string')) notes.push('메모');
  if (h.utilities || h.utilityInfo) notes.push('공과금');
  return notes;
};

const toDelete = [];
const warnings = [];
let keepCount = 0;
for (const [key, list] of groups) {
  keepCount++;
  const [keep, ...dups] = list;
  for (const d of dups) {
    const notes = meaningful(d.data);
    const refs = refCount.get(d.id) || 0;
    if (notes.length || refs) warnings.push(`${key} 중복 ${d.id}: ${[...notes, refs ? `다른 문서가 ${refs}번 참조` : ''].filter(Boolean).join(', ')}`);
    toDelete.push({ key, id: d.id, keepId: keep.id, hidden: d.data.isHidden, type: d.data.houseType || 'guesthouse' });
  }
}

const summary = {
  backupFile,
  total: docs.length,
  uniqueHouses: keepCount,
  toDelete: toDelete.length,
  brokenDocs: broken,
  checked: sizes,
  perHouse: [...groups].map(([k, l]) => `${k}: ${l.length}개 (유지 ${l[0].id}${l[0].data.isHidden ? ', 숨김' : ''}${l[0].data.houseType === 'airbnb' ? ', 에어비앤비' : ''})`),
  warnings,
};
fs.writeFileSync(path.join(here, 'duplicates-to-delete.json'), JSON.stringify(toDelete, null, 2), 'utf8');
console.log(JSON.stringify(summary, null, 2));
