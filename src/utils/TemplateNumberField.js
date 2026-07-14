/** 숫자·합계 필드 — 입력값 정규화·천단위 표시 */

export function ParseNumberRawInput(input) {
  return String(input ?? '').replace(/\D/g, '');
}

export function FormatNumberDisplay(raw) {
  const digits = ParseNumberRawInput(raw);
  if (!digits) {
    return '';
  }
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** @param {string} fieldType */
export function ParseNumericTemplateFieldValue(fieldType, value) {
  if (fieldType === 'number' || fieldType === 'currency' || fieldType === 'sum') {
    const digits = ParseNumberRawInput(value);
    return digits ? Number(digits) : 0;
  }
  if (fieldType === 'text') {
    const trimmed = String(value ?? '').trim().replace(/,/g, '');
    if (!trimmed || !/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return 0;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function IsSummableTemplateInputFieldType(fieldType) {
  return fieldType === 'number' || fieldType === 'currency' || fieldType === 'text';
}
