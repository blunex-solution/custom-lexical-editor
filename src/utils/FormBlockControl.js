/**
 * 기타 메뉴·로고+제목 등 양식 블록 — 선택 · 삭제
 */
import { $getNearestNodeFromDOMNode, $getSelection, $isRangeSelection } from 'lexical';

import { $getTopLevelBlockAncestor } from './DragBlockUtils';
import { deleteLogoTitleHeaderFromDom } from './LogoTitleHeaderDelete';
import {
  findTextTableLayoutContainerFromDom,
  inferTextTableLayoutKind,
  isTextTableLayoutContainer,
  LAYOUT_APPROVAL_KIND,
  LAYOUT_TEXT_TABLE_KIND,
  markTextTableLayoutBlockDom,
} from './LayoutBlockUtils';
import {
  findLogoTitleHeaderContainerFromDom,
  LOGO_TITLE_LAYOUT_KIND,
} from './LogoTitleHeaderLayout';
import { FORM_SNIPPET_LABELS } from '../templates/formSnippets';

export const FORM_BLOCK_CONTROL_CLASS = 'pol-lex-form-block-control';
const SELECTED_CLASS = 'pol-lex-form-block--selected';

function readBlockId(el) {
  if (!(el instanceof HTMLElement)) {
    return null;
  }
  return (
    el.getAttribute('data-pol-form-block') ||
    el.getAttribute('data-form-snippet') ||
    (el.getAttribute('data-pol-layout') === LOGO_TITLE_LAYOUT_KIND
      ? LOGO_TITLE_LAYOUT_KIND
      : null)
  );
}

function resolveBlockElement(el) {
  if (!(el instanceof HTMLElement)) {
    return null;
  }

  const logo = findLogoTitleHeaderContainerFromDom(el);
  if (logo) {
    return logo;
  }

  const textTableLayout = findTextTableLayoutContainerFromDom(el);
  if (textTableLayout) {
    return textTableLayout;
  }

  let current = el;
  while (current) {
    const blockId = readBlockId(current);
    if (blockId) {
      if (current.matches('table')) {
        const wrap = current.closest('.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap');
        if (wrap instanceof HTMLElement) {
          return wrap;
        }
      }
      return current;
    }

    if (
      current.matches('.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap') ||
      current.matches('table.pol-lex-table')
    ) {
      const table = current.matches('table.pol-lex-table')
        ? current
        : current.querySelector('table[data-pol-form-block], table[data-form-snippet], table.pol-lex-table');
      const wrapper = current.matches('.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap')
        ? current
        : table?.closest('.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap');
      const target = (wrapper || table);
      if (target instanceof HTMLElement) {
        const id = readBlockId(target) || readBlockId(table);
        if (id) {
          return target;
        }
      }
    }

    current = current.parentElement;
  }

  return null;
}

/** @param {HTMLElement | null | undefined} startEl */
export function findFormBlockFromDom(startEl) {
  const el = resolveBlockElement(startEl);
  if (!(el instanceof HTMLElement)) {
    return null;
  }

  const layoutKind = isTextTableLayoutContainer(el)
    ? inferTextTableLayoutKind(el)
    : null;

  const blockId =
    layoutKind ||
    readBlockId(el) ||
    readBlockId(el.querySelector('table[data-pol-form-block], table[data-form-snippet]'));

  if (!blockId) {
    return null;
  }

  return {
    el,
    blockId,
    label: FORM_SNIPPET_LABELS[blockId] || '양식 블록',
    isLogoHeader: blockId === LOGO_TITLE_LAYOUT_KIND,
    isTextTableLayout: Boolean(layoutKind),
  };
}

/** @param {import('lexical').LexicalEditor} editor */
export function findFormBlockFromEditor(editor) {
  const root = editor.getRootElement();
  if (!root) {
    return null;
  }

  let startDom = null;

  editor.getEditorState().read(() => {
    const sel = $getSelection();
    if (!$isRangeSelection(sel)) {
      return;
    }
    startDom = editor.getElementByKey(sel.anchor.getNode().getKey());
  });

  if (!(startDom instanceof HTMLElement)) {
    const nativeSelection = window.getSelection?.();
    const anchor = nativeSelection?.anchorNode;
    if (anchor instanceof HTMLElement) {
      startDom = anchor;
    } else if (anchor?.parentElement instanceof HTMLElement) {
      startDom = anchor.parentElement;
    }
  }

  return findFormBlockFromDom(startDom);
}

export function setFormBlockSelected(blockEl, selected) {
  const root = blockEl?.closest?.('.pol-lexical-content-editable');
  root?.querySelectorAll(`.${SELECTED_CLASS}`).forEach((el) => {
    if (el !== blockEl) {
      el.classList.remove(SELECTED_CLASS);
    }
  });
  if (blockEl instanceof HTMLElement) {
    blockEl.classList.toggle(SELECTED_CLASS, selected);
  }
}

function markBlockElement(el, blockId) {
  if (!(el instanceof HTMLElement)) {
    return;
  }
  el.setAttribute('data-pol-form-block', blockId);
  if (!el.hasAttribute('data-form-snippet')) {
    el.setAttribute('data-form-snippet', blockId);
  }
}

/** @param {import('lexical').LexicalEditor} editor */
export function hydrateFormBlockDomAttributes(editor) {
  const root = editor.getRootElement();
  if (!root) {
    return;
  }

  root.querySelectorAll('[data-form-snippet]').forEach((el) => {
    if (!(el instanceof HTMLElement)) {
      return;
    }
    const id = el.getAttribute('data-form-snippet');
    if (!id) {
      return;
    }
    markBlockElement(el, id);
    const wrap = el.closest('.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap');
    if (wrap instanceof HTMLElement) {
      markBlockElement(wrap, id);
    }
  });

  root
    .querySelectorAll(`[data-pol-layout="${LOGO_TITLE_LAYOUT_KIND}"]`)
    .forEach((el) => {
      if (el instanceof HTMLElement) {
        markBlockElement(el, LOGO_TITLE_LAYOUT_KIND);
      }
    });

  root
    .querySelectorAll('[data-lexical-layout-container="true"]')
    .forEach((el) => {
      if (!(el instanceof HTMLElement) || !isTextTableLayoutContainer(el)) {
        return;
      }
      const kind = inferTextTableLayoutKind(el);
      markTextTableLayoutBlockDom(el, kind);
    });
}

export { LAYOUT_APPROVAL_KIND, LAYOUT_TEXT_TABLE_KIND, markTextTableLayoutBlockDom };

/** @param {import('lexical').LexicalEditor} editor @param {string[]} nodeKeys @param {string} blockId */
export function markFormBlockDom(editor, nodeKeys, blockId) {
  nodeKeys.forEach((key) => {
    const dom = editor.getElementByKey(key);
    if (!(dom instanceof HTMLElement)) {
      return;
    }

    markBlockElement(dom, blockId);

    const wrapper = dom.matches('.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap')
      ? dom
      : dom.querySelector('.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap');
    if (wrapper instanceof HTMLElement) {
      markBlockElement(wrapper, blockId);
    }

    const table = dom.matches('table') ? dom : dom.querySelector('table');
    if (table instanceof HTMLElement) {
      markBlockElement(table, blockId);
    }
  });
}

/** @param {import('lexical').LexicalEditor} editor */
export function deleteFormBlockFromDom(editor, blockInfo) {
  if (!blockInfo?.el) {
    return false;
  }

  if (blockInfo.isLogoHeader) {
    return deleteLogoTitleHeaderFromDom(editor, blockInfo.el);
  }

  editor.update(() => {
    const node = $getNearestNodeFromDOMNode(blockInfo.el);
    if (!node) {
      return;
    }
    const top = $getTopLevelBlockAncestor(node);
    (top || node).remove();
  });

  return true;
}
