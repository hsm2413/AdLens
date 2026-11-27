export type Publication = {
  status: string; operatorName: string; privacyOfficer: string; contactEmail: string;
  effectiveDate: string; processingBasis: string; providerRetention: string;
  thirdPartyDisclosure: string; processors: string; internationalTransfers: string;
  rightsProcedure: string; safetyMeasures: string; reviewed: boolean;
  legalReview: Record<string, {
    applicability: string;
    reason: string;
    evidence: string[];
    requirements: Record<string, string>;
  }>;
};
// Mandatory scope inventory: deleting an unresolved entry must not permit publication.
export const reviewRequirements = {
  campaignDisclosure: ['basis', 'disclosure'],
  campaignProcessing: ['contract', 'safeguards'],
  campaignTransfer: ['basis', 'disclosure', 'safeguards'],
  serviceDisclosure: ['basis', 'disclosure'],
  vercelProcessing: ['contract', 'safeguards'],
  vercelTransfer: ['basis', 'disclosure', 'safeguards'],
  naverProcessing: ['contract', 'safeguards'],
  naverTransfer: ['basis', 'disclosure', 'safeguards'],
} as const;
function reviewedText(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim() && !/미정|확인 필요|TODO|example\.com/i.test(value);
}
export function publicationErrors(p: Publication): string[] {
  const errors: string[] = [];
  if (p.status !== 'published' || p.reviewed !== true) errors.push('Privacy policy is not reviewed/published');
  const requiredFields = ['operatorName', 'privacyOfficer', 'contactEmail', 'effectiveDate', 'processingBasis',
    'providerRetention', 'rightsProcedure', 'safetyMeasures'] as const;
  for (const key of requiredFields) {
    if (!reviewedText(p[key])) errors.push('Missing reviewed field: ' + key);
  }
  for (const [scope, requirements] of Object.entries(reviewRequirements)) {
    const review = p.legalReview?.[scope];
    if (!review || !['applicable', 'not_applicable', 'unknown'].includes(review.applicability)) {
      errors.push('Missing applicability assessment: ' + scope);
      continue;
    }
    if (!reviewedText(review.reason) || !Array.isArray(review.evidence) || !review.evidence.length || !review.evidence.every(reviewedText)) {
      errors.push('Missing assessment evidence: ' + scope);
    }
    if (review.applicability === 'unknown') errors.push('Unresolved applicability: ' + scope);
    for (const requirement of requirements) {
      const expected = review.applicability === 'not_applicable' ? 'not_applicable' : 'met';
      if (review.requirements?.[requirement] !== expected) errors.push('Unmet requirement: ' + scope + '.' + requirement);
    }
  }
  for (const [field, scopes] of Object.entries({
    thirdPartyDisclosure: ['campaignDisclosure', 'serviceDisclosure'],
    processors: ['campaignProcessing', 'vercelProcessing', 'naverProcessing'],
    internationalTransfers: ['campaignTransfer', 'vercelTransfer', 'naverTransfer'],
  })) {
    if (scopes.some(scope => p.legalReview?.[scope]?.applicability !== 'not_applicable') && !reviewedText(p[field as keyof Publication])) {
      errors.push('Missing reviewed field: ' + field);
    }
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
