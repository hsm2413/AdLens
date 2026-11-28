import path from 'path';
import fs from 'node:fs';
import { seoPages, siteOrigin } from './src/lib/seo';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import publication from './config/publication.json';
import { rejectLegacyAdvertising } from './src/lib/no-advertising';
import { assertPublication } from './src/lib/publication';

const rawPort = Number(process.env.PORT ?? 5173);
const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 5173;
const basePath = process.env.BASE_PATH || '/';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, import.meta.dirname, ''), ...process.env };
  const environment = env.VERCEL_ENV || 'development';
  rejectLegacyAdvertising(env);
  assertPublication(publication, environment);
  const preparation: Plugin = {
    name: 'adlens-publication-guard',
    transformIndexHtml(html) {
      return { html: html.replace('<html lang="ko">', `<html lang="ko" data-indexing="${environment === 'production' ? 'production' : 'preview'}">`), tags:
      [
        ...(environment !== 'production' ? [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' as const }] : []),
      ] };
    },
    closeBundle() {
      const out = path.resolve(import.meta.dirname, 'dist/public');
      const template = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
      const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
      for (const [route, page] of Object.entries(seoPages)) {
        if (route === '/') continue;
        let html = template.replace(/<title>.*?<\/title>/, `<title>${page.title}</title>`)
          .replace(/(<meta name="description" content=")[^"]*/, '$1' + escape(page.description))
          .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, '$1' + escape(page.title))
          .replace(/(<meta (?:property="og:description"|name="twitter:description") content=")[^"]*/g, '$1' + escape(page.description))
          .replace(/(<link rel="canonical" href=")[^"]*/, '$1' + siteOrigin + route)
          .replace(/(<meta property="og:url" content=")[^"]*/, '$1' + siteOrigin + route)
          .replace(/<div id="root">[\s\S]*?<\/main><\/div>/, `<div id="root"><main><h1>${page.title}</h1><p>${page.description}</p><a href="/">AdLens 홈</a><a href="/input">광고 KPI 계산기</a><a href="/privacy">개인정보처리방침</a></main></div>`);
        if (!page.index && !html.includes('name="robots"')) html = html.replace('</head>', '<meta name="robots" content="noindex, nofollow" /></head>');
        fs.mkdirSync(path.join(out, route.slice(1)), {recursive:true});
        fs.writeFileSync(path.join(out, route.slice(1), 'index.html'), html);
      }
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
