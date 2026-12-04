// 주택별 공과금(가스·수도·전기·인터넷 번호, 납부일): 유지 문서 값 vs 중복 문서 값 비교 (읽기만 함)
import fs from 'node:fs';
import path from 'node:path';

const backupDir = 'C:\\Users\\병욱\\.neulbom\\backups';
const latest = fs.readdirSync(backupDir).filter(f => f.startsWith('houses-backup-')).sort().pop();
const docs = JSON.parse(fs.readFileSync(path.join(backupDir, latest), 'utf8'));

const groups = new Map();
for (const d of docs) {
  const h = d.data;
  if (!h.street || typeof h.number === 'undefined') continue;
  const key = `${h.street}-${h.number}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(d);
}
const FIELDS = ['gas', 'water', 'electricity', 'internet', 'paymentDate'];
for (const [key, list] of groups) {
  const [keep, ...dups] = list;
  const ku = keep.data.utilities || {};
  const lines = [];
  for (const f of FIELDS) {
    const others = [...new Set(dups.map(d => (d.data.utilities || {})[f]).filter(v => v !== undefined && v !== ''))];
    const kv = ku[f] ?? '';
    const diff = others.filter(v => v !== kv);
    if (diff.length) lines.push(`${f}: 유지="${kv}" / 중복=${JSON.stringify(diff)}`);
  }
  if (lines.length) console.log(`${key}\n  ` + lines.join('\n  '));
}
