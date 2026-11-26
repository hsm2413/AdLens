export type Publication = {
  status: string; operatorName: string; privacyOfficer: string; contactEmail: string;
  effectiveDate: string; processingBasis: string; providerRetention: string;
  thirdPartyDisclosure: string; processors: string; internationalTransfers: string;
  rightsProcedure: string; safetyMeasures: string; reviewed: boolean;
};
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
export function assertPublication(p: Publication, environment: string): void {
  if (environment === 'production') {
    const errors = publicationErrors(p);
    if (errors.length) throw new Error('Production privacy publication blocked: ' + errors.join('; '));
  }
}
