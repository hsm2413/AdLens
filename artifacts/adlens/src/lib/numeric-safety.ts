/**
 * Input and display guards for the AdLens campaign calculator.
 * Input values are intentionally bounded to keep calculations meaningful and
 * to avoid scientific notation and broken responsive card layouts.
 */
export const MAX_CAMPAIGN_VALUE = 999_999_999_999;
export const MAX_SIMULATION_MULTIPLIER = 100;
export const INPUT_TEXT_LIMIT = 24;
/** Maximum number of numeral characters a user can type or paste. */
export const MAX_INPUT_DIGITS = 12;

/** Display-only grouping preserves decimals, trailing dots and empty drafts. */
export function formatNumericInput(raw: string): string {
  if (!/^\d*(?:\.\d*)?$/.test(raw)) return raw;
  const [whole, fraction] = raw.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction === undefined ? '' : `.${fraction}`);
}

/**
 * Limit the count of digits without consuming a digit for the optional decimal
 * point. This works for typing, pasting, and mobile keyboards alike.
 */
export function limitNumericDigits(raw: string, maxDigits = MAX_INPUT_DIGITS): string {
  let digits = 0;
  let result = '';
  for (const char of raw) {
    if (char >= '0' && char <= '9') {
      if (digits >= maxDigits) continue;
      digits++;
    }
    result += char;
  }
  return result;
}


export type CampaignNumberKind = 'money' | 'count';

export function numericInputError(value: string, kind: CampaignNumberKind): string | null {
  if (value.trim() === '') return null;
  if (value.length > INPUT_TEXT_LIMIT || (value.match(/\d/g)?.length ?? 0) > MAX_INPUT_DIGITS) return '숫자는 최대 12자리까지 입력할 수 있습니다.';
  if (kind === 'count' && !/^\d+$/.test(value)) return '0 이상의 정수만 입력해 주세요.';
  if (kind === 'money' && !/^\d+(?:\.\d{0,2})?$/.test(value)) {
    return '0 이상의 숫자를 입력해 주세요. 원 단위 소수는 2자리까지 가능합니다.';
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return '0 이상의 숫자를 입력해 주세요.';
  if (number > MAX_CAMPAIGN_VALUE) return '최대 999,999,999,999까지 입력할 수 있습니다.';
  return null;
}

export function percentInputError(value: string, min: number, max: number, optional = false): string | null {
  if (value.trim() === '') return optional ? null : '값을 입력해 주세요.';
  if (value.length > INPUT_TEXT_LIMIT || (value.match(/\d/g)?.length ?? 0) > MAX_INPUT_DIGITS) return '숫자는 최대 12자리까지 입력할 수 있습니다.';
  if (!/^\d+(?:\.\d{0,2})?$/.test(value)) return '숫자로 입력해 주세요. 소수는 2자리까지 가능합니다.';
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < min || numeric > max) {
    return `${min}~${max.toLocaleString('ko-KR')}% 사이로 입력해 주세요.`;
  }
  return null;
}

export function simulationBudgetError(value: string, currentSpend: number): string | null {
  const valueError = numericInputError(value, 'money');
  if (valueError || value.trim() === '') return valueError;
  if (currentSpend > 0 && Number(value) > currentSpend * MAX_SIMULATION_MULTIPLIER) {
    return `현재 광고비의 최대 ${MAX_SIMULATION_MULTIPLIER}배 이내로 입력해 주세요.`;
  }
  return null;
}

export function isValidNumericInput(value: unknown, kind: CampaignNumberKind, allowEmpty = false): value is string {
  return typeof value === 'string' && (allowEmpty && value === '' || value !== '' && numericInputError(value, kind) === null);
}

export function isSafeCampaignNumber(value: unknown, kind: CampaignNumberKind): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    && value <= MAX_CAMPAIGN_VALUE && (kind === 'money' || Number.isInteger(value));
}

const koNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
const wholeNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
const units = [
  { amount: 1e20, suffix: '해' },
  { amount: 1e16, suffix: '경' },
  { amount: 1e12, suffix: '조' },
  { amount: 1e8, suffix: '억' },
  { amount: 1e4, suffix: '만' },
];

function unitNumber(value: number, threshold: number, digits: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= threshold) {
    const unit = units.find(item => Math.abs(value) >= item.amount);
    if (unit) return `${koNumber.format(Number((value / unit.amount).toFixed(2)))}${unit.suffix}`;
  }
  return digits === 0 ? wholeNumber.format(Math.round(value)) : value.toFixed(digits);
}

export function formatSafeCount(value: number): string {
  return unitNumber(value, 1e8, 0);
}

export function formatSafeMoney(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  return `${sign}₩${unitNumber(Math.abs(value), 1e8, 0)}`;
}

export function formatSafePercent(value: number | null, digits: number, signed = false): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const prefix = signed && value > 0 ? '+' : '';
  // For extreme ratios, avoid 10+ digit percentages and scientific notation.
  return `${prefix}${unitNumber(value, 1e5, digits)}%`;
}

export function formatFullCount(value: number): string {
  return Number.isFinite(value) ? wholeNumber.format(Math.round(value)) : '—';
}

export function formatFullMoney(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  return `${sign}₩${koNumber.format(Math.abs(value))}`;
}
