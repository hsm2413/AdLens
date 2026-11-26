// Compatibility guard only. No advertising mode or account configuration is supported.
export function rejectLegacyAdvertising(env: Record<string, string | undefined>): void {
  if ((env.ADSENSE_MODE !== undefined && env.ADSENSE_MODE !== '' && env.ADSENSE_MODE !== 'off')
    || env.ADSENSE_PUBLISHER_ID?.trim() || env.ADSENSE_ADS_TXT_LINE?.trim()) {
    throw new Error('Advertising is not supported. Remove legacy advertising configuration; ADSENSE_MODE may only be off or unset.');
  }
}
