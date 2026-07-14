/**
 * 글 + 표 2열 레이아웃 블록 — 식별 · 마킹
 */
import { LOGO_TITLE_LAYOUT_KIND } from './LogoTitleHeaderLayout';
import { ratioFromTemplate } from './LayoutResizeUtils';

export const LAYOUT_TEXT_TABLE_KIND = 'layout-text-table';
export const LAYOUT_APPROVAL_KIND = 'layout-approval';
export const META_APPROVAL_SPLIT_KIND = 'meta-approval-split';

const DEFAULT_LAYOUT_SPLIT = '0.6667';

export function isTextTableLayoutContainer(el) {
  if (!(el instanceof HTMLElement)) {
    return false;
  }
  if (el.getAttribute('data-lexical-layout-container') !== 'true') {
    return false;
  }
  if (el.getAttribute('data-pol-layout') === LOGO_TITLE_LAYOUT_KIND) {
    return false;
  }
  const items = el.querySelectorAll('[data-lexical-layout-item="true"]');
  return items.length === 2;
}

/** @param {HTMLElement | null | undefined} startEl */
export function findTextTableLayoutContainerFromDom(startEl) {
  if (!(startEl instanceof HTMLElement)) {
    return null;
  }

  let found = null;
  let current = startEl;
  while (current) {
    if (isTextTableLayoutContainer(current)) {
      found = current;
    }
    current = current.parentElement;
  }

  return found;
}

export function inferTextTableLayoutKind(containerEl) {
  if (!(containerEl instanceof HTMLElement)) {
    return LAYOUT_TEXT_TABLE_KIND;
  }
  return (
    containerEl.getAttribute('data-pol-layout-block') ||
    containerEl.getAttribute('data-form-snippet') ||
    containerEl.getAttribute('data-pol-form-block') ||
    LAYOUT_TEXT_TABLE_KIND
  );
}

export function markTextTableLayoutBlockDom(containerEl, kind = LAYOUT_TEXT_TABLE_KIND) {
  if (!(containerEl instanceof HTMLElement)) {
    return;
  }
  containerEl.setAttribute('data-pol-layout-block', kind);
  containerEl.setAttribute('data-form-snippet', kind);
  containerEl.setAttribute('data-pol-form-block', kind);

  if (!containerEl.getAttribute('data-layout-split')) {
    const template =
      containerEl.getAttribute('data-template-columns') ||
      containerEl.style.gridTemplateColumns;
    const ratio = template ? ratioFromTemplate(template) : parseFloat(DEFAULT_LAYOUT_SPLIT);
    containerEl.setAttribute('data-layout-split', String(ratio));
  }
}

/** @param {import('lexical').LexicalEditor} editor @param {string} kind */
export function markLastTextTableLayoutContainer(editor, kind = LAYOUT_TEXT_TABLE_KIND) {
  queueMicrotask(() => {
    const root = editor.getRootElement();
    const containers = root?.querySelectorAll(
      '[data-lexical-layout-container="true"]',
    );
    const container = containers?.[containers.length - 1];
    if (container instanceof HTMLElement && isTextTableLayoutContainer(container)) {
      markTextTableLayoutBlockDom(container, kind);
    }
  });
}

export function isMetaApprovalSplitTable(el) {
  return (
    el instanceof HTMLElement &&
    el.tagName === 'TABLE' &&
    el.getAttribute('data-form-snippet') === META_APPROVAL_SPLIT_KIND
  );
}

/** @returns {[HTMLElement, HTMLElement] | null} */
export function getMetaApprovalSplitCells(tableEl) {
  if (!isMetaApprovalSplitTable(tableEl)) {
    return null;
  }
  const row = tableEl.querySelector(':scope > tbody > tr, :scope > tr');
  if (!row) {
    return null;
  }
  const cells = Array.from(row.children).filter(
    (cell) => cell.tagName === 'TD' || cell.tagName === 'TH',
  );
  if (cells.length !== 2) {
    return null;
  }
  return [cells[0], cells[1]];
}
