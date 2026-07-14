/** @typedef {'auto-drafter' | 'auto-dept' | 'auto-draft-date' | 'auto-doc-no'} TemplateAutoFieldType */

import {
  applyTemplateFieldLayoutDomAttrs,
  readTemplateFieldLayoutFromElement,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
} from './TemplateFieldLayout';

/** @type {Record<TemplateAutoFieldType, { label: string, contextKey: string }>} */
export const TEMPLATE_AUTO_FIELD_DEFS = {
  'auto-drafter': { label: '기안자', contextKey: 'drafter' },
  'auto-dept': { label: '기안부서', contextKey: 'draftDept' },
  'auto-draft-date': { label: '기안일', contextKey: 'draftDate' },
  'auto-doc-no': { label: '문서번호', contextKey: 'docNo' },
};

export const TEMPLATE_AUTO_FIELD_TYPES = new Set(Object.keys(TEMPLATE_AUTO_FIELD_DEFS));

export function isTemplateAutoFieldType(type) {
  return TEMPLATE_AUTO_FIELD_TYPES.has(type);
}

export function getTemplateAutoFieldLabel(autoType) {
  return TEMPLATE_AUTO_FIELD_DEFS[autoType]?.label || '';
}

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDraftDate(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!match) return String(dateStr || '');
  return `${match[1]}년 ${Number(match[2])}월 ${Number(match[3])}일`;
}

/**
 * 기안 시 자동항목 표시값 (현재 mock · 추후 백엔드/채번 API 연동)
 * @param {TemplateAutoFieldType} autoType
 * @param {Record<string, unknown>} [context]
 */
export function resolveAutoFieldDisplayValue(autoType, context = {}) {
  if (!isTemplateAutoFieldType(autoType)) {
    return '';
  }

  if (autoType === 'auto-draft-date') {
    return formatDraftDate(getTodayIsoDate());
  }

  if (autoType === 'auto-doc-no') {
    const docNo = context.docNo;
    if (docNo != null && String(docNo).trim() && String(docNo) !== '-') {
      return String(docNo);
    }
    return String(context.docNoPreview || '(저장 시 자동 채번)');
  }

  const { contextKey } = TEMPLATE_AUTO_FIELD_DEFS[autoType];
  const raw = context[contextKey];
  if (raw == null || String(raw).trim() === '') {
    return '-';
  }

  return String(raw);
}

/** design 모드 — 자동 채움 안내 문구 */
export function resolveAutoFieldDesignHint(autoType) {
  const label = getTemplateAutoFieldLabel(autoType);
  return label ? `자동: ${label}` : '';
}

export function buildTemplateAutoFieldExportElement({
  fieldId = '',
  autoType = 'auto-drafter',
  value = '',
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const isInline = fieldPlacement === 'inline';
  const root = document.createElement(isInline ? 'span' : 'div');
  root.className = `pol-template-field pol-template-field--auto pol-template-field--${autoType}${
    isInline ? ' pol-template-field-host--inline' : ''
  }`;
  root.setAttribute('data-template-field-id', fieldId);
  root.setAttribute('data-template-field-type', autoType);
  root.setAttribute('data-template-auto-type', autoType);
  applyTemplateFieldLayoutDomAttrs(root, { fieldWidth, fieldAlign, fieldPlacement });

  const valueEl = document.createElement('span');
  valueEl.className = 'pol-template-auto-value';
  valueEl.textContent = value;
  root.appendChild(valueEl);

  return root;
}

export function readTemplateAutoFieldFromElement(element) {
  if (!(element instanceof HTMLElement)) return null;

  const autoType =
    element.getAttribute('data-template-auto-type') ||
    element.getAttribute('data-template-field-type');
  if (!isTemplateAutoFieldType(autoType)) {
    return null;
  }

  const valueEl = element.querySelector('.pol-template-auto-value');
  const value =
    valueEl instanceof HTMLElement
      ? valueEl.textContent || ''
      : element.getAttribute('data-template-field-value') || '';

  return {
    fieldId: element.getAttribute('data-template-field-id') || '',
    autoType,
    value,
    ...readTemplateFieldLayoutFromElement(element),
  };
}
