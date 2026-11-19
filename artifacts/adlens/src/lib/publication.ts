export type Publication = {
  status: string; operatorName: string; privacyOfficer: string; contactEmail: string;
  effectiveDate: string; processingBasis: string; providerRetention: string;
  thirdPartyDisclosure: string; processors: string; internationalTransfers: string;
  rightsProcedure: string; safetyMeasures: string; reviewed: boolean;
};
export type AdPreparation = { mode: string; publisherId: string; adsTxtLine: string };
const publisher = /^ca-pub-\d{16}$/;
export function publicationErrors(p: Publication): string[] {
  const errors: string[] = [];
  if (p.status !== 'published' || p.reviewed !== true) errors.push('Privacy policy is not reviewed/published');
  for (const key of ['operatorName', 'privacyOfficer', 'contactEmail', 'effectiveDate', 'processingBasis',
    'providerRetention', 'thirdPartyDisclosure', 'processors', 'internationalTransfers', 'rightsProcedure', 'safetyMeasures'] as const) {
    if (!p[key].trim() || /미정|확인 필요|TODO|example\.com/i.test(p[key])) errors.push('Missing reviewed field: ' + key);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.contactEmail)) errors.push('Invalid contact email');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.effectiveDate) || !Number.isFinite(Date.parse(p.effectiveDate))
    || new Date(p.effectiveDate).toISOString().slice(0, 10) !== p.effectiveDate) errors.push('Invalid effective date');
  return errors;
}
export function validateAdPreparation(a: AdPreparation): void {
  if (!['off', 'verify'].includes(a.mode)) throw new Error('Live ads are disabled: approved site, commercial hosting, provider disclosures and certified CMP integration must be reviewed first');
  if (a.publisherId && !publisher.test(a.publisherId)) throw new Error('Invalid AdSense publisher ID');
  if (a.mode === 'verify' && !publisher.test(a.publisherId)) throw new Error('Verification requires the real AdSense publisher ID');
  if (a.adsTxtLine) {
    if (!publisher.test(a.publisherId)) throw new Error('ads.txt requires matching publisher ID');
    const expected = 'google.com, ' + a.publisherId.slice(3) + ', DIRECT, f08c47fec0942fa0';
    if (a.adsTxtLine.trim() !== expected) throw new Error('Paste the exact matching Google DIRECT ads.txt account entry; other relationships require review');
  }
}
export function assertPublication(p: Publication, a: AdPreparation, environment: string): void {
  validateAdPreparation(a);
  if (environment === 'production') {
    const errors = publicationErrors(p);
    if (errors.length) throw new Error('Production privacy publication blocked: ' + errors.join('; '));
  }
}
export function verificationAccount(a: AdPreparation, environment: string): string | null {
  validateAdPreparation(a);
  return environment === 'production' && a.mode === 'verify' ? a.publisherId : null;
}
export function adsTxt(a: AdPreparation, environment: string): string {
  validateAdPreparation(a);
  return environment === 'production' && a.mode === 'verify' && a.adsTxtLine
    ? a.adsTxtLine.trim() + '\n'
    : '# AdLens: advertising is not enabled. No authorized seller entry configured.\n';
}

