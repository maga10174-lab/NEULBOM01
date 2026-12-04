// 키(서비스 계정)에 Firestore 읽기 권한이 실제로 있는지 확인 (아무것도 바꾸지 않음)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert } from 'firebase-admin/app';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const key = JSON.parse(fs.readFileSync(config.keyFile, 'utf8'));
const { access_token } = await cert(key).getAccessToken();
const res = await fetch(`https://cloudresourcemanager.googleapis.com/v1/projects/${key.project_id}:testIamPermissions`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ permissions: ['datastore.entities.get', 'datastore.entities.list', 'datastore.databases.getMetadata'] }),
});
console.log('계정:', key.client_email);
console.log('HTTP', res.status, JSON.stringify(await res.json()));
