// Future integration seam, not called by the application in this release.
// A boolean from localStorage or a custom popup is NOT a certified CMP signal.
// Connect an audited Google-certified CMP adapter before enabling any caller.
export type AdvertisingPermission = {
  environment: string; publisherId: string; siteApproved: boolean;
  privacyPublished: boolean; commercialHostingReviewed: boolean;
  certifiedCmpReady: boolean; consent: 'unknown' | 'denied' | 'granted';
};
export function ensureAdSenseScript(doc: Document, p: AdvertisingPermission): boolean {
  if (p.environment !== 'production' || !/^ca-pub-\d{16}$/.test(p.publisherId)
    || !p.siteApproved || !p.privacyPublished || !p.commercialHostingReviewed
    || !p.certifiedCmpReady || p.consent !== 'granted') return false;
  // Existing scripts are never duplicated, even if inserted by another integration.
  if (doc.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) return true;
  const script = doc.createElement('script');
  script.async = true; script.crossOrigin = 'anonymous';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + p.publisherId;
  doc.head.appendChild(script);
  return true;
}

