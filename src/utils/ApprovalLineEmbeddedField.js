/** 결재란 표 셀 — 기본/자동 항목 임베드 */

import { $getNodeByKey } from 'lexical';

import { markFieldInsertPreservedCellTarget } from './TemplateFieldInsert';
import { SerializeJsonArrayAttr, ParseJsonArrayAttr } from './TemplateApprovalLineConfig';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';

export const APPROVAL_LINE_EMBED_ACTIVE_CLASS =
  'pol-template-approval-line-cell--field-insert-active';

/** @typedef {{ slot: string, fieldId: string, fieldType: string, label?: string, placeholder?: string, options?: string[] }} ApprovalLineEmbeddedField */

/** @type {{ nodeKey: string, slot: string } | null} */
let lastApprovalLineEmbedTarget = null;

export function getLastApprovalLineEmbedTarget() {
  return lastApprovalLineEmbedTarget;
}

/** @param {{ nodeKey: string, slot: string } | null} target */
export function setLastApprovalLineEmbedTarget(target) {
  lastApprovalLineEmbedTarget = target;
}

/** @param {unknown} raw */
export function normalizeEmbeddedField(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const slot = String(raw.slot || '').trim();
  const fieldId = String(raw.fieldId || '').trim();
  const fieldType = String(raw.fieldType || '').trim();
  if (!slot || !fieldId || !fieldType || fieldType === 'approvalLine') {
    return null;
  }
  return {
    slot,
    fieldId,
    fieldType,
    label: String(raw.label || ''),
    placeholder: String(raw.placeholder || ''),
    options: Array.isArray(raw.options) ? raw.options.map(String).filter(Boolean) : [],
  };
}

/** @param {ApprovalLineEmbeddedField[]} rows */
export function normalizeEmbeddedFields(rows) {
  if (!Array.isArray(rows)) {
    return [];
  }
  const seen = new Set();
  const next = [];
  rows.forEach((row) => {
    const normalized = normalizeEmbeddedField(row);
    if (!normalized || seen.has(normalized.slot)) {
      return;
    }
    seen.add(normalized.slot);
    next.push(normalized);
  });
  return next;
}

/** @param {EventTarget | null} target */
export function resolveApprovalLineCellSlot(target) {
  if (!(target instanceof Element)) {
    return null;
  }
  const cell = target.closest('.pol-template-approval-line-table td');
  const table = target.closest('.pol-template-approval-line-table');
  if (!(cell instanceof HTMLTableCellElement) || !(table instanceof HTMLTableElement)) {
    return null;
  }
  const nodeKey = table.getAttribute('data-template-approval-line-node-key');
  if (!nodeKey) {
    return null;
  }

  if (cell.classList.contains('pol-template-approval-line-extra-cell')) {
    const row = cell.closest('.pol-template-approval-line-extra-row');
    const rowKey = row?.getAttribute('data-extra-row-key') || 'extra';
    const segmentIndex = cell.getAttribute('data-approval-line-segment-index') || '0';
    return { nodeKey, slot: `extra:${rowKey}:${segmentIndex}` };
  }
  if (cell.classList.contains('pol-template-approval-line-sign')) {
    const row = cell.parentElement;
    const cells = row
      ? [...row.querySelectorAll('.pol-template-approval-line-sign')]
      : [];
    const colIndex = cells.indexOf(cell);
    return { nodeKey, slot: `sign:${Math.max(0, colIndex)}` };
  }
  if (cell.classList.contains('pol-template-approval-line-header')) {
    const row = cell.parentElement;
    const cells = row
      ? [...row.querySelectorAll('.pol-template-approval-line-header')]
      : [];
    const colIndex = cells.indexOf(cell);
    return { nodeKey, slot: `header:${Math.max(0, colIndex)}` };
  }
  if (cell.classList.contains('pol-template-approval-line-box-name')) {
    return { nodeKey, slot: 'box' };
  }
  if (cell.classList.contains('pol-template-approval-line-row-label')) {
    const row = cell.closest('tr');
    const rowKey = row?.getAttribute('data-extra-row-key') || 'label';
    return { nodeKey, slot: `row-label:${rowKey}` };
  }

  return null;
}

/** @param {object} field @param {string} slot */
export function buildEmbeddedFieldFromPalette(field, slot) {
  return normalizeEmbeddedField({
    slot,
    fieldId: field?.id,
    fieldType: field?.type,
    label: field?.label,
    placeholder: field?.placeholder,
    options: field?.options,
  });
}

/** @param {object} field */
export function $embedTemplateFieldInApprovalLine(field) {
  const target = getLastApprovalLineEmbedTarget();
  if (!target || field?.type === 'approvalLine') {
    return false;
  }

  const embedded = buildEmbeddedFieldFromPalette(field, target.slot);
  if (!embedded) {
    return false;
  }

  const node = $getNodeByKey(target.nodeKey);
  if (!$isTemplateApprovalLineNode(node)) {
    return false;
  }

  node.setEmbeddedField(embedded);
  markFieldInsertPreservedCellTarget();
  return true;
}

export function serializeEmbeddedFieldsAttr(embeddedFields) {
  const normalized = normalizeEmbeddedFields(embeddedFields);
  return SerializeJsonArrayAttr(normalized);
}

export function parseEmbeddedFieldsAttr(raw) {
  return normalizeEmbeddedFields(ParseJsonArrayAttr(raw));
}
