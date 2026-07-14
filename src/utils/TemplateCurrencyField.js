/** 금액(통화) 필드 — 입력값 정규화·천단위 표시 */

/** 숫자만 남김 (정수) */
export function ParseCurrencyRawInput(input) {
  return String(input ?? '').replace(/\D/g, '');
}

/** 천단위 구분 표시 */
export function FormatCurrencyDisplay(raw) {
  const digits = ParseCurrencyRawInput(raw);
  if (!digits) {
    return '';
  }
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export const DEFAULT_CURRENCY_UNIT = '원';
