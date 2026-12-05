// 늘봄 데이터 자동 백업 (Firestore 전체 + 사진·동영상 파일)
// Google 서비스가 멈추거나 계정이 막혀도 데이터를 잃지 않도록, 매주 컴퓨터(OneDrive)에 복사해 둡니다.
//
// 사용법:
//   node backup.mjs            → 백업
//   node backup.mjs --no-files → 데이터만 (사진·동영상 내려받기 생략)
//
// 설정 (config.json, 이 폴더):
//   { "keyFile": "서비스 계정 키(JSON) 경로", "outDir": "백업 폴더", "keep": 12 }
//   - keyFile 이 없으면 ../daily-sheet-export/config.json 의 키를 같이 씁니다.
//   - keep: 데이터 백업을 몇 번치 남길지 (오래된 것부터 지움). 사진 파일은 지우지 않음.
//
// 백업 폴더 구조:
//   데이터/2026-12-06/<컬렉션>.json   ← 날짜별 전체 데이터 (하위 컬렉션 포함)
//   데이터/2026-12-06/_요약.json       ← 컬렉션별 문서 수, 파일 수
//   파일/<저장소 경로>                  ← 사진·동영상 원본 (새로 생긴 것만 추가로 내려받음)
//
// Firestore를 '읽기만' 합니다. 아무것도 쓰거나 지우지 않습니다.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp, GeoPoint, DocumentReference } from 'firebase-admin/firestore';

const here = path.dirname(fileURLToPath(import.meta.url));
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const config = fs.existsSync(path.join(here, 'config.json')) ? readJson(path.join(here, 'config.json')) : {};
const keyFile = config.keyFile || readJson(path.join(here, '..', 'daily-sheet-export', 'config.json')).keyFile;
const outDir = config.outDir || path.join(here, 'out');
const keep = Number(config.keep) || 12;
const withFiles = !process.argv.includes('--no-files');

const log = (...a) => console.log(new Date().toISOString(), ...a);

initializeApp({ credential: cert(readJson(keyFile)) });
const db = getFirestore();

// ---------- Firestore 값 → JSON (복원할 때 원래 형식으로 되돌릴 수 있게 표시) ----------
const fileUrls = new Set();
const STORAGE_URL = /^https:\/\/(firebasestorage\.googleapis\.com|storage\.googleapis\.com)\//;

const toJson = (v) => {
    if (v === null || v === undefined) return v ?? null;
    if (v instanceof Timestamp) return { __type: 'timestamp', value: v.toDate().toISOString() };
    if (v instanceof GeoPoint) return { __type: 'geopoint', lat: v.latitude, lng: v.longitude };
    if (v instanceof DocumentReference) return { __type: 'ref', path: v.path };
    if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { __type: 'bytes', base64: Buffer.from(v).toString('base64') };
    if (Array.isArray(v)) return v.map(toJson);
    if (typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toJson(x)]));
    if (typeof v === 'string' && STORAGE_URL.test(v)) fileUrls.add(v);
    return v;
};

// 컬렉션 하나를 하위 컬렉션까지 통째로 읽기
const dumpCollection = async (col) => {
    const snap = await col.get();
    const docs = [];
    for (const d of snap.docs) {
        const entry = { id: d.id, data: toJson(d.data()) };
        const subs = await d.ref.listCollections();
        if (subs.length) {
            entry.subcollections = {};
            for (const s of subs) entry.subcollections[s.id] = await dumpCollection(s);
        }
        docs.push(entry);
    }
    return docs;
};

const countDocs = (docs) =>
    docs.reduce((n, d) => n + 1 + Object.values(d.subcollections || {}).reduce((m, s) => m + countDocs(s), 0), 0);

// ---------- 저장소 URL → 파일 경로 ----------
const storagePath = (url) => {
    const u = new URL(url);
    if (u.hostname === 'firebasestorage.googleapis.com') {
        const m = u.pathname.match(/\/o\/(.+)$/);
        return m ? decodeURIComponent(m[1]) : null;
    }
    // storage.googleapis.com/<bucket>/<path>
    const parts = u.pathname.split('/').filter(Boolean);
    return parts.length > 1 ? decodeURIComponent(parts.slice(1).join('/')) : null;
};
const safe = (p) => p.split('/').map((s) => s.replace(/[<>:"\\|?*]/g, '_')).join(path.sep);

// ---------- 실행 ----------
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Monterrey', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dataRoot = path.join(outDir, '데이터');
const snapDir = path.join(dataRoot, today);
const filesDir = path.join(outDir, '파일');
fs.mkdirSync(snapDir, { recursive: true });

const summary = { date: today, createdAt: new Date().toISOString(), project: 'gen-lang-client-0912692873', collections: {}, files: {} };

const cols = await db.listCollections();
for (const c of cols) {
    const docs = await dumpCollection(c);
    fs.writeFileSync(path.join(snapDir, `${c.id}.json`), JSON.stringify(docs, null, 1));
    summary.collections[c.id] = countDocs(docs);
}
log(`데이터 저장: 컬렉션 ${cols.length}개, 문서 ${Object.values(summary.collections).reduce((a, b) => a + b, 0)}개 → ${snapDir}`);

// 사진·동영상: 데이터에 들어 있는 저장소 주소를 따라 내려받음 (이미 받은 파일은 건너뜀)
let got = 0, had = 0, failed = 0;
const failures = [];
if (withFiles) {
    for (const url of fileUrls) {
        const rel = storagePath(url);
        if (!rel) continue;
        const dest = path.join(filesDir, safe(rel));
        if (fs.existsSync(dest) && fs.statSync(dest).size > 0) { had++; continue; }
        try {
            const r = await fetch(url);
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
            got++;
        } catch (e) {
            failed++;
            failures.push({ path: rel, error: String(e.message || e) });
        }
    }
    log(`파일: 새로 ${got}개, 이미 있음 ${had}개, 실패 ${failed}개 → ${filesDir}`);
}
summary.files = { referenced: fileUrls.size, downloaded: got, alreadyHad: had, failed, failures };
fs.writeFileSync(path.join(snapDir, '_요약.json'), JSON.stringify(summary, null, 1));

// 오래된 데이터 백업 정리 (날짜 폴더만, 최근 keep개 유지)
const snaps = fs.readdirSync(dataRoot).filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort();
for (const old of snaps.slice(0, Math.max(0, snaps.length - keep))) {
    fs.rmSync(path.join(dataRoot, old), { recursive: true, force: true });
    log(`오래된 백업 정리: ${old}`);
}
log('백업 완료');
process.exit(0);
