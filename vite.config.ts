import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // tailscale serve가 넘기는 Host 헤더를 허용한다.
  preview: { allowedHosts: ['.ts.net'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Hack_app',
        short_name: 'Hack_app',
        lang: 'ko',
        description: '메모와 영어 복습을 위한 개인 앱',
        theme_color: '#176b62',
        background_color: '#f3f7f5',
        display: 'standalone',
        shortcuts: [
          { name: '새 메모', url: '/#/memo/new' },
          { name: '영어 복습', url: '/#/english/review' },
        ],
        share_target: {
          action: '/',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
});
