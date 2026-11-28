import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { seoPages, siteOrigin } from '../lib/seo';

export function SeoMetadata() {
  const [location] = useLocation();
  useEffect(() => {
    const page = seoPages[location];
    document.title = page?.title || '페이지를 찾을 수 없습니다 | AdLens';
    const set = (selector: string, value: string) => document.querySelector(selector)?.setAttribute('content', value);
    set('meta[name="description"]', page?.description || '요청한 페이지를 찾을 수 없습니다.');
    set('meta[property="og:title"]', document.title);
    set('meta[name="twitter:title"]', document.title);
    set('meta[property="og:description"]', page?.description || '');
    set('meta[name="twitter:description"]', page?.description || '');
    set('meta[property="og:url"]', siteOrigin + location);
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', siteOrigin + location);
    // An initial Preview noindex must survive client-side navigation.
    const preview = document.documentElement.dataset.indexing !== 'production';
    let robots = document.querySelector('meta[name="robots"]');
    if (preview || !page?.index) {
      if (!robots) { robots = document.createElement('meta'); robots.setAttribute('name','robots'); document.head.appendChild(robots); }
      robots.setAttribute('content','noindex, nofollow');
    } else robots?.remove();
  }, [location]);
  return null;
}
