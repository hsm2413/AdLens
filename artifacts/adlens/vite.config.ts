import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import publication from './config/publication.json';
import { assertPublication, adsTxt, verificationAccount } from './src/lib/publication';

const rawPort = Number(process.env.PORT ?? 5173);
const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 5173;
const basePath = process.env.BASE_PATH || '/';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, import.meta.dirname, ''), ...process.env };
  const environment = env.VERCEL_ENV || 'development';
  const ads = { mode: env.ADSENSE_MODE || 'off', publisherId: env.ADSENSE_PUBLISHER_ID || '', adsTxtLine: env.ADSENSE_ADS_TXT_LINE || '' };
  assertPublication(publication, ads, environment);
  const preparation: Plugin = {
    name: 'adlens-publication-guard',
    transformIndexHtml() {
      const account = verificationAccount(ads, environment);
      return [
        ...(environment !== 'production' ? [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' as const }] : []),
        ...(account ? [{ tag: 'meta', attrs: { name: 'google-adsense-account', content: account }, injectTo: 'head' as const }] : []),
      ];
    },
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'ads.txt', source: adsTxt(ads, environment) }); },
    configureServer(server) {
      server.middlewares.use('/ads.txt', (_req, res) => { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end(adsTxt(ads, environment)); });
    },
  };
  return {
  base: basePath,
  plugins: [react(), tailwindcss(), preparation],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(import.meta.dirname, '..', '..', 'attached_assets'),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: { port, strictPort: true, host: '0.0.0.0', allowedHosts: true, fs: { strict: true } },
  preview: { port, host: '0.0.0.0', allowedHosts: true },
  };
});
