/** 양식 기본항목 — 체크박스 필드 HTML·레거시 DOM 보정 */

import {
  applyTemplateFieldLayoutDomAttrs,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
} from './TemplateFieldLayout';

const CHECKBOX_FIELD_SNAPSHOTS = new WeakMap();

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;');
}

export function encodeOptionsAttr(options) {
  return encodeURIComponent(JSON.stringify(options));
}

export function decodeOptionsAttr(raw) {
  if (!raw) {
    return null;
  }

  const candidates = [raw];
  try {
    candidates.push(decodeURIComponent(raw));
  } catch {
    // ignore
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed) && parsed.length) {
        return parsed.map((label) => String(label));
      }
    } catch {
      // try next
    }
  }

  return null;
}

export function readOptionsFromDataAttr(element) {
  if (!(element instanceof HTMLElement)) {
    return null;
  }
  return decodeOptionsAttr(element.getAttribute('data-template-field-options'));
}

function buildCheckboxOptionsHtml(entries) {
  return entries
    .map((entry, index) => {
      const safeLabel = escapeHtml(entry.label);
      const checkedAttr = entry.checked ? ' checked' : '';
      return `<label class="pol-template-checkbox-option" contenteditable="false"><input type="checkbox" class="pol-template-checkbox-input" data-option-index="${index}" value="${safeLabel}"${checkedAttr} /><span class="pol-template-checkbox-label">${safeLabel}</span></label>`;
    })
    .join('');
}

export function buildTemplateCheckboxFieldExportElement({
  fieldId = '',
  label = '',
  options = [],
  checkedLabels = [],
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const checkedSet = new Set(checkedLabels || []);
  const entries = (options || []).map((optionLabel) => ({
    label: String(optionLabel),
    checked: checkedSet.has(String(optionLabel)),
  }));
  const isInline = fieldPlacement === 'inline';
  const root = document.createElement(isInline ? 'span' : 'p');
  root.className = `pol-template-field pol-template-field--checkbox${
    isInline ? ' pol-template-field-host--inline' : ''
  }`;
  root.setAttribute('data-template-field-id', fieldId);
  root.setAttribute('data-template-field-type', 'checkbox');
  if (label) {
    root.setAttribute('data-template-field-label', label);
  }
  root.setAttribute('data-template-field-options', encodeOptionsAttr(options));
  applyTemplateFieldLayoutDomAttrs(root, { fieldWidth, fieldAlign, fieldPlacement });

  let inner = '';
  if (label) {
    inner += `<span class="pol-template-field-label pol-template-field-label--inline"><strong>${escapeHtml(label)}</strong></span>`;
  }
  inner += `<span class="pol-template-field-checkbox" contenteditable="false">${buildCheckboxOptionsHtml(entries)}</span>`;
  root.innerHTML = inner;
  return root;
}

export function buildTemplateCheckboxFieldHtml(field) {
  const options = Array.isArray(field?.options) ? field.options.map(String) : [];
  const element = buildTemplateCheckboxFieldExportElement({
    fieldId: field?.id || '',
    options,
    checkedLabels: [],
  });
  return element.outerHTML;
}

export function collectCheckboxFieldsFromHtml(htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return [];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-checkbox-wrap">${trimmed}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-checkbox-wrap');
  if (!wrap) {
    return [];
  }

  return Array.from(wrap.querySelectorAll('[data-template-field-type="checkbox"]')).map(
    (element) => ({
      id: element.getAttribute('data-template-field-id') || '',
      label: '',
      options:
        readOptionsFromDataAttr(element) ||
        Array.from(element.querySelectorAll('.pol-template-checkbox-label'))
          .map((el) => el.textContent?.trim())
          .filter(Boolean),
    }),
  );
}

export function registerCheckboxFieldSnapshots(editor, htmlString, { replace = false } = {}) {
  if (!editor) {
    return;
  }

  const next = collectCheckboxFieldsFromHtml(htmlString);
  if (replace || !CHECKBOX_FIELD_SNAPSHOTS.has(editor)) {
    CHECKBOX_FIELD_SNAPSHOTS.set(editor, next);
    return;
  }

  const prev = CHECKBOX_FIELD_SNAPSHOTS.get(editor) || [];
  CHECKBOX_FIELD_SNAPSHOTS.set(editor, [...prev, ...next]);
}

/** @param {import('lexical').LexicalEditor} editor */
export function scheduleHydrateTemplateCheckboxFields(editor) {
  queueMicrotask(() => {
    requestAnimationFrame(() => {
      const root = editor.getRootElement();
      if (!root) {
        return;
      }
      root.querySelectorAll('.pol-template-checkbox-field-host').forEach((host) => {
        host.style.display = 'block';
        host.style.width = '100%';
      });
    });
  });
}

export function hydrateTemplateCheckboxFields() {
  // DecoratorNode 전환 후 레거시 DOM 보정은 사용하지 않음
}

export function hydrateTemplateCheckboxFieldParagraph() {
  return false;
}
