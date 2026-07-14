/** 양식 기본항목 — 단일선택(라디오) 필드 HTML */

import {
  applyTemplateFieldLayoutDomAttrs,
  TEMPLATE_FIELD_PLACEMENT_BLOCK,
} from './TemplateFieldLayout';
import {
  decodeOptionsAttr,
  encodeOptionsAttr,
  readOptionsFromDataAttr,
} from './TemplateFieldCheckbox';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;');
}

function buildRadioOptionsHtml(fieldId, options, selectedValue) {
  const groupName = escapeHtml(fieldId || 'radio-group');
  return options
    .map((optionLabel, index) => {
      const safeLabel = escapeHtml(optionLabel);
      const checkedAttr =
        selectedValue && String(selectedValue) === String(optionLabel)
          ? ' checked'
          : '';
      return `<label class="pol-template-radio-option" contenteditable="false"><input type="radio" class="pol-template-radio-input" name="${groupName}" data-option-index="${index}" value="${safeLabel}"${checkedAttr} /><span class="pol-template-radio-label">${safeLabel}</span></label>`;
    })
    .join('');
}

export function buildTemplateRadioFieldExportElement({
  fieldId = '',
  label = '',
  options = [],
  selectedValue = '',
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = TEMPLATE_FIELD_PLACEMENT_BLOCK,
} = {}) {
  const isInline = fieldPlacement === 'inline';
  const root = document.createElement(isInline ? 'span' : 'div');
  root.className = `pol-template-field pol-template-field--radio pol-template-radio-field-host${
    isInline ? ' pol-template-field-host--inline' : ''
  }`;
  root.setAttribute('data-template-field-id', fieldId);
  root.setAttribute('data-template-field-type', 'radio');
  root.setAttribute('data-template-field-label', label);
  root.setAttribute('data-template-field-options', encodeOptionsAttr(options));
  root.setAttribute('data-template-field-value', selectedValue || '');
  applyTemplateFieldLayoutDomAttrs(root, { fieldWidth, fieldAlign, fieldPlacement });

  if (label) {
    const labelEl = document.createElement(isInline ? 'span' : 'div');
    labelEl.className = isInline
      ? 'pol-template-field-label pol-template-field-label--inline'
      : 'pol-template-field-label';
    labelEl.innerHTML = `<strong>${escapeHtml(label)}</strong>`;
    root.appendChild(labelEl);
  }

  const wrap = document.createElement('span');
  wrap.className = 'pol-template-field-radio';
  wrap.setAttribute('contenteditable', 'false');
  wrap.innerHTML = buildRadioOptionsHtml(fieldId, options, selectedValue);
  root.appendChild(wrap);

  return root;
}

export { readOptionsFromDataAttr, decodeOptionsAttr, encodeOptionsAttr };
