import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => {
  // "preview" genera un único HTML autocontenido para revisar el diseño
  if (mode === 'preview') {
    return {
      plugins: [react(), viteSingleFile()],
      resolve: { alias: { 'virtual:pwa-register': '/src/pwa-stub.ts' } },
      build: { outDir: 'dist-preview' }
    }
  }
  return {
    // GitHub Pages: https://munstudioar.github.io/mun-vital/
    base: '/mun-vital/',
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'MUN VITAL · Personal Wellness',
          short_name: 'MUN VITAL',
          description: 'Hábitos, entrenamiento, ayuno, hidratación, alimentación y descanso.',
          lang: 'es-AR',
          theme_color: '#EEEEEC',
          background_color: '#EEEEEC',
          display: 'standalone',
          start_url: '/mun-vital/',
          scope: '/mun-vital/',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] }
      })
    ]
  }
})
