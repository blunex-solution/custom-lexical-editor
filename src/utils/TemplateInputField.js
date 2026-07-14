/** 양식 기본항목 — 텍스트·본문·드롭박스·날짜·시간·기간·금액 필드 HTML */

import {
  normalizeFieldAlign,
  normalizeFieldPlacement,
  normalizeFieldWidthForPlacement,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
} from './TemplateFieldLayout';
import {
  DEFAULT_CURRENCY_UNIT,
  FormatCurrencyDisplay,
  ParseCurrencyRawInput,
} from './TemplateCurrencyField';
import {
  FormatNumberDisplay,
  ParseNumberRawInput,
} from './TemplateNumberField';

export const TEMPLATE_INPUT_FIELD_TYPES = new Set([
  'title',
  'text',
  'content',
  'dropdown',
  'date',
  'time',
  'period',
  'currency',
  'number',
  'sum',
]);

export function escapeTemplateHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;');
}

export function encodeTemplateOptionsAttr(options) {
  return encodeURIComponent(JSON.stringify(options || []));
}

export function decodeTemplateOptionsAttr(raw) {
  if (!raw) return [];
  const candidates = [raw];
  try {
    candidates.push(decodeURIComponent(raw));
  } catch {
    /* ignore */
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed)) {
        return parsed.map(String).filter(Boolean);
      }
    } catch {
      /* try next */
    }
  }
  return [];
}

function buildIconInputHtml({ fieldType, value, placeholder = '', readOnly = true }) {
  const inputType =
    fieldType === 'time' ? 'time' : fieldType === 'date' ? 'date' : 'text';
  const readOnlyAttr = readOnly ? ' readonly' : '';
  const placeholderAttr = placeholder
    ? ` placeholder="${escapeTemplateHtml(placeholder)}"`
    : '';
  return `<input type="${inputType}" class="pol-template-input pol-template-input--${fieldType}" value="${escapeTemplateHtml(value)}"${placeholderAttr}${readOnlyAttr} />`;
}

export function buildTemplateInputFieldExportElement({
  fieldId = '',
  fieldType = 'title',
  label = '',
  placeholder = '',
  options = [],
  value = '',
  valueEnd = '',
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const normalizedPlacement = normalizeFieldPlacement(fieldPlacement);
  const isInline = normalizedPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;
  const root = document.createElement(isInline ? 'span' : 'div');
  root.className = `pol-template-field pol-template-field--${fieldType} pol-template-input-field-host${
    isInline ? ' pol-template-input-field-host--inline' : ''
  }`;
  root.setAttribute('data-template-field-id', fieldId);
  root.setAttribute('data-template-field-type', fieldType);
  root.setAttribute('data-template-field-label', label);
  root.setAttribute('data-template-field-placeholder', placeholder);
  root.setAttribute('data-template-field-placement', normalizedPlacement);
  root.setAttribute(
    'data-template-field-width',
    String(normalizeFieldWidthForPlacement(fieldWidth, normalizedPlacement)),
  );
  root.setAttribute('data-template-field-align', normalizeFieldAlign(fieldAlign));
  if (options.length) {
    root.setAttribute('data-template-field-options', encodeTemplateOptionsAttr(options));
  }
  root.setAttribute('data-template-field-value', value);
  if (fieldType === 'period') {
    root.setAttribute('data-template-field-value-end', valueEnd);
  }

  const labelEl = document.createElement('div');
  labelEl.className = 'pol-template-field-label';
  labelEl.textContent = label;

  const control = document.createElement('div');
  control.className = 'pol-template-field-control';
  control.setAttribute('contenteditable', 'false');

  if (fieldType === 'content') {
    const textarea = document.createElement('textarea');
    textarea.className = 'pol-template-input pol-template-input--content';
    textarea.readOnly = true;
    textarea.placeholder = placeholder;
    textarea.textContent = value;
    control.appendChild(textarea);
  } else if (fieldType === 'dropdown') {
    const select = document.createElement('select');
    select.className = 'pol-template-input pol-template-input--dropdown';
    select.disabled = true;
    if (placeholder) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = placeholder;
      select.appendChild(opt);
    }
    options.forEach((optLabel) => {
      const opt = document.createElement('option');
      opt.value = optLabel;
      opt.textContent = optLabel;
      if (optLabel === value) opt.selected = true;
      select.appendChild(opt);
    });
    control.appendChild(select);
  } else if (fieldType === 'period') {
    const wrap = document.createElement('div');
    wrap.className = 'pol-template-field-period';
    wrap.innerHTML = `${buildIconInputHtml({ fieldType: 'date', value })}<span class="pol-template-field-period-sep">~</span>${buildIconInputHtml({ fieldType: 'date', value: valueEnd })}`;
    control.appendChild(wrap);
  } else if (fieldType === 'date' || fieldType === 'time') {
    const wrap = document.createElement('div');
    wrap.innerHTML = buildIconInputHtml({ fieldType, value, placeholder });
    control.appendChild(wrap.firstElementChild || wrap);
  } else if (fieldType === 'currency') {
    const wrap = document.createElement('div');
    wrap.className = 'pol-template-field-textfield pol-template-field-currency';
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.className = 'pol-template-input pol-template-input--currency';
    input.readOnly = true;
    input.placeholder = placeholder || '0';
    input.value = FormatCurrencyDisplay(value);
    const unit = document.createElement('span');
    unit.className = 'pol-template-currency-unit';
    unit.textContent = DEFAULT_CURRENCY_UNIT;
    wrap.appendChild(input);
    wrap.appendChild(unit);
    control.appendChild(wrap);
  } else if (fieldType === 'number') {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.className = 'pol-template-input pol-template-input--number';
    input.readOnly = true;
    input.placeholder = placeholder || '0';
    input.value = FormatNumberDisplay(value);
    control.appendChild(input);
  } else if (fieldType === 'sum') {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.className = 'pol-template-input pol-template-input--sum';
    input.readOnly = true;
    input.placeholder = placeholder || '0';
    input.value = FormatNumberDisplay(value);
    control.appendChild(input);
  } else {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = `pol-template-input pol-template-input--${fieldType === 'text' ? 'text' : 'title'}`;
    input.readOnly = true;
    input.placeholder = placeholder;
    input.value = value;
    control.appendChild(input);
  }

  if (label) {
    root.appendChild(labelEl);
  }
  root.appendChild(control);
  return root;
}

export function readTemplateInputFieldFromElement(element) {
  if (!(element instanceof HTMLElement)) return null;
  const fieldType = element.getAttribute('data-template-field-type');
  if (!TEMPLATE_INPUT_FIELD_TYPES.has(fieldType)) {
    return null;
  }

  let value = element.getAttribute('data-template-field-value') || '';
  let valueEnd = element.getAttribute('data-template-field-value-end') || '';

  if (fieldType === 'period') {
    const inputs = element.querySelectorAll('input[type="date"]');
    if (inputs[0] instanceof HTMLInputElement) value = inputs[0].value || value;
    if (inputs[1] instanceof HTMLInputElement) valueEnd = inputs[1].value || valueEnd;
  } else if (fieldType === 'date' || fieldType === 'time') {
    const input = element.querySelector(`input[type="${fieldType}"]`);
    if (input instanceof HTMLInputElement) value = input.value || value;
  } else if (fieldType === 'currency') {
    const input = element.querySelector('.pol-template-input--currency');
    if (input instanceof HTMLInputElement) {
      value = ParseCurrencyRawInput(input.value) || value;
    }
  } else if (fieldType === 'number' || fieldType === 'sum') {
    const input = element.querySelector(`.pol-template-input--${fieldType}`);
    if (input instanceof HTMLInputElement) {
      value = ParseNumberRawInput(input.value) || value;
    }
  }

  return {
    fieldId: element.getAttribute('data-template-field-id') || '',
    fieldType,
    label: element.getAttribute('data-template-field-label') || '',
    placeholder: element.getAttribute('data-template-field-placeholder') || '',
    options: decodeTemplateOptionsAttr(
      element.getAttribute('data-template-field-options'),
    ),
    value,
    valueEnd,
    fieldWidth: normalizeFieldWidthForPlacement(
      element.getAttribute('data-template-field-width') ||
        (normalizeFieldPlacement(element.getAttribute('data-template-field-placement')) ===
        TEMPLATE_FIELD_PLACEMENT_INLINE
          ? 12
          : 100),
      element.getAttribute('data-template-field-placement') || TEMPLATE_FIELD_PLACEMENT_BLOCK,
    ),
    fieldAlign: normalizeFieldAlign(element.getAttribute('data-template-field-align') || 'left'),
    fieldPlacement: normalizeFieldPlacement(
      element.getAttribute('data-template-field-placement') || TEMPLATE_FIELD_PLACEMENT_BLOCK,
    ),
  };
}

/** 레거시 2단 p 마크업 → 단일 필드 div */
export function tryConvertLegacyTemplateInputParagraph(domNode) {
  if (!(domNode instanceof HTMLElement)) return null;
  const legacyType = domNode.getAttribute('data-template-field-type');
  if (!TEMPLATE_INPUT_FIELD_TYPES.has(legacyType)) {
    return null;
  }

  const fieldId = domNode.getAttribute('data-template-field-id') || '';
  const fieldType = legacyType;
  const label = domNode.querySelector('strong')?.textContent?.trim() || '';
  const next = domNode.nextElementSibling;
  let placeholder = '';
  if (next instanceof HTMLElement) {
    placeholder = next.textContent?.trim() || '';
  }

  let options = [];
  if (fieldType === 'dropdown') {
    const match = domNode.textContent?.match(/\[\s*(.+?)\s*\]/);
    if (match) {
      options = match[1].split('/').map((s) => s.trim()).filter(Boolean);
    }
  }

  return {
    fieldId,
    fieldType,
    label,
    placeholder,
    options,
    value: '',
    valueEnd: '',
    skipNextSibling: fieldType === 'title' || fieldType === 'content' || fieldType === 'text',
  };
}
