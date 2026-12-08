import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const guard = (f: string) => fileURLToPath(new URL(`./services/guard/${f}.ts`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    // 보기 전용 관리자일 때 저장·삭제·업로드를 막는 얇은 덮개 (services/viewerMode.ts)
    alias: [
      { find: /^firebase\/firestore$/, replacement: guard('firestore') },
      { find: /^firebase\/storage$/, replacement: guard('storage') },
    ],
  },
  build: {
    outDir: 'dist',
  },
});
