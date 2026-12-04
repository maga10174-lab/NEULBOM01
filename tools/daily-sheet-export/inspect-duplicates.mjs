// 중복 주택 문서 안의 손님·메모·공과금 내용 확인 (읽기만 함)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backupDir = 'C:\\Users\\병욱\\.neulbom\\backups';
const latest = fs.readdirSync(backupDir).filter(f => f.startsWith('houses-backup-')).sort().pop();
const docs = JSON.parse(fs.readFileSync(path.join(backupDir, latest), 'utf8'));
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const groups = new Map();
for (const d of docs) {
  const h = d.data;
  if (!h.street || typeof h.number === 'undefined') continue;
  const key = `${h.street}-${h.number}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(d);
}

const guestKey = (g) => `${g.guestName}|${g.checkInDate}|${g.checkOutDate}`;
const report = { today, currentOrFutureOnlyInDuplicates: [], pastOnlyInDuplicates: 0, alsoInKept: 0, memos: [], utilitiesSample: null, utilitiesDiffer: 0 };

for (const [key, list] of groups) {
  const [keep, ...dups] = list;
  const keptGuests = new Set((keep.data.guests || []).map(guestKey));
  for (const d of dups) {
    for (const g of d.data.guests || []) {
      if (keptGuests.has(guestKey(g))) { report.alsoInKept++; continue; }
      const active = (g.isCheckedIn && (!g.checkOutDate || g.checkOutDate >= today)) || (!g.isCheckedIn && g.checkInDate >= today);
      if (active) report.currentOrFutureOnlyInDuplicates.push(`${key} [${d.id}] ${g.guestName} (${g.guestCompany || '-'}) ${g.checkInDate}~${g.checkOutDate || '?'} ${g.isCheckedIn ? '입실중' : '예약'} ${g.numberOfGuests}명`);
      else report.pastOnlyInDuplicates++;
    }
    const memoText = typeof d.data.memo === 'string' ? d.data.memo : d.data.memo?.text;
    const keepMemo = typeof keep.data.memo === 'string' ? keep.data.memo : keep.data.memo?.text;
    if (memoText && memoText !== keepMemo) report.memos.push(`${key} [${d.id}]: ${String(memoText).slice(0, 80)}`);
    const u = JSON.stringify(d.data.utilities ?? d.data.utilityInfo ?? null);
    const ku = JSON.stringify(keep.data.utilities ?? keep.data.utilityInfo ?? null);
    if (!report.utilitiesSample && u !== 'null') report.utilitiesSample = u.slice(0, 200);
    if (u !== ku) report.utilitiesDiffer++;
  }
}
report.keptMemoSample = [...groups].slice(0, 3).map(([k, l]) => `${k}: ${JSON.stringify(l[0].data.memo ?? null).slice(0, 60)}`);
console.log(JSON.stringify(report, null, 2));
