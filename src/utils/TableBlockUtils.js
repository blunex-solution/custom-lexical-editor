/**
 * 표 블록 DOM·노드 해석 (선택·이동·크기 조절 UI)
 */
import { $isTableNode, getDOMCellFromTarget } from '@lexical/table';
import { $getNearestNodeFromDOMNode, isHTMLElement } from 'lexical';

import { $getBlockControlAncestor } from './DragBlockUtils';
import {
  measureBlockDomInPortalForOverlay,
} from './EditorPortalUtils';
import { $getContainingTableCellForTable } from './NestedTableMove';
import { $getTableBlockDomForNode } from './TableCellWidth';
import { $isInsideLayoutItem } from './TableLayoutUtils';
import { $isTableFlexRowNode } from '../nodes/TableFlexRowNode';
import { $isTableWrapNode } from '../nodes/TableWrapNode';

const CONTROL_HIT_CLASS = 'pol-lex-table-block-control';

function isTableContainerElement(el) {
  return (
    el.classList?.contains('pol-lex-table-scroll-wrapper') ||
    el.classList?.contains('pol-lex-table-wrap') ||
    el.classList?.contains('pol-lex-table-flex-row') ||
    (el.tagName === 'TABLE' && el.classList.contains('pol-lex-table'))
  );
}

/** 클릭 지점에서 가장 안쪽(중첩) 표 컨테이너 */
export function findTableContainerElement(target, root) {
  if (!isHTMLElement(target)) return null;

  let el = target;
  while (el && el !== root) {
    if (isTableContainerElement(el)) {
      return el;
    }
    if (el.tagName === 'TABLE' && el.classList.contains('pol-lex-table')) {
      return (
        el.closest(
          '.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap, .pol-lex-table-flex-row',
        ) || el
      );
    }
    el = el.parentElement;
  }

  const cell = getDOMCellFromTarget(target);
  if (cell?.elem) {
    return cell.elem.closest(
      '.pol-lex-table-wrap, .pol-lex-table-scroll-wrapper, .pol-lex-table-flex-row, table.pol-lex-table',
    );
  }

  return null;
}

function resolveTableContainerFromElement(el, root) {
  if (!isHTMLElement(el) || !root.contains(el)) {
    return null;
  }

  let current = el;
  while (current && current !== root) {
    if (isTableContainerElement(current)) {
      return current;
    }
    if (current.tagName === 'TABLE' && current.classList.contains('pol-lex-table')) {
      return (
        current.closest(
          '.pol-lex-table-scroll-wrapper, .pol-lex-table-wrap, .pol-lex-table-flex-row',
        ) || current
      );
    }
    current = current.parentElement;
  }

  return null;
}

/** 포인터 좌표에서 가장 안쪽(중첩) 표 컨테이너 */
export function findInnermostTableContainerFromPoint(editor, clientX, clientY) {
  const root = editor.getRootElement();
  if (!root) return null;

  const elements = document.elementsFromPoint(clientX, clientY);
  for (const hit of elements) {
    if (!(hit instanceof HTMLElement)) continue;
    if (hit.closest(`.${CONTROL_HIT_CLASS}`)) continue;

    const container = resolveTableContainerFromElement(hit, root);
    if (container) {
      return container;
    }
  }

  return null;
}

export function getTableBlockDomForTopNode(editor, topNode) {
  if (!topNode) return null;

  if ($isTableNode(topNode)) {
    return $getTableBlockDomForNode(topNode, editor);
  }

  const dom = editor.getElementByKey(topNode.getKey());
  if (!dom) return null;

  if ($isTableWrapNode(topNode) || $isTableFlexRowNode(topNode)) {
    return dom;
  }

  const scrollWrapper = dom.querySelector?.('.pol-lex-table-scroll-wrapper');
  if (scrollWrapper) {
    return scrollWrapper;
  }

  return dom;
}

/** DOM 지점에서 가장 안쪽 TableNode (중첩 표 지원) */
export function resolveTableNodeFromElement(editor, element) {
  if (!element) return null;

  return editor.getEditorState().read(() => {
    let el = element;
    const root = editor.getRootElement();
    while (el && el !== root) {
      const node = $getNearestNodeFromDOMNode(el);
      if ($isTableNode(node)) {
        return node;
      }

      if (el.classList?.contains('pol-lex-table-scroll-wrapper')) {
        const tableEl = el.querySelector(':scope > table.pol-lex-table, :scope > table');
        if (tableEl) {
          const tableNode = $getNearestNodeFromDOMNode(tableEl);
          if ($isTableNode(tableNode)) {
            return tableNode;
          }
        }
      }

      if (el.tagName === 'TABLE' && el.classList.contains('pol-lex-table')) {
        const tableNode = $getNearestNodeFromDOMNode(el);
        if ($isTableNode(tableNode)) {
          return tableNode;
        }
      }

      el = el.parentElement;
    }
    return null;
  }, { editor });
}

function resolveTableControlBlock(editor, tableNode) {
  return editor.getEditorState().read(() => {
    const isNested = $getContainingTableCellForTable(tableNode) !== null;
    const inLayoutColumn = $isInsideLayoutItem(tableNode);
    const blockNode =
      isNested || inLayoutColumn ? tableNode : $getBlockControlAncestor(tableNode);
    if (!blockNode) return null;

    const blockDom = $isTableNode(blockNode)
      ? $getTableBlockDomForNode(blockNode, editor)
      : getTableBlockDomForTopNode(editor, blockNode);

    if (!blockDom) return null;

    return { blockNode, blockDom, isNestedTable: isNested };
  }, { editor });
}

/**
 * @returns {{ blockDom: HTMLElement, tableNodeKey: string, blockNodeKey: string, isNestedTable: boolean } | null}
 */
export function resolveTableBlockFromTarget(editor, target, clientX, clientY) {
  if (!isHTMLElement(target)) return null;

  const root = editor.getRootElement();
  const el =
    (typeof clientX === 'number' && typeof clientY === 'number'
      ? findInnermostTableContainerFromPoint(editor, clientX, clientY)
      : null) || findTableContainerElement(target, root);
  if (!el || el === root) return null;

  const tableNode = resolveTableNodeFromElement(editor, el);
  if (!tableNode) return null;

  const control = resolveTableControlBlock(editor, tableNode);
  if (!control) return null;

  return {
    blockDom: control.blockDom,
    tableNodeKey: tableNode.getKey(),
    blockNodeKey: control.blockNode.getKey(),
    isNestedTable: control.isNestedTable,
  };
}

export function measureTableBlockRect(blockDom, portalEl = document.body) {
  return measureBlockDomInPortalForOverlay(blockDom, portalEl);
}
