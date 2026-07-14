/** 기안 모드 — 표 셀 이미지 첨부 */

import {
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
  $getRoot,
  $isElementNode,
} from 'lexical';
import { $getTableCellNodeFromLexicalNode, $isTableCellNode, getDOMCellFromTarget } from '@lexical/table';

import {
  getImageFileReadErrorMessage,
  insertInlineImage,
  isValidImageSrc,
  openImageFilePicker,
  pickInsertImageFromFile,
  readImageFileAsDataUrl,
} from './LexicalInsertExtras';
import { focusEditorIfAppropriate } from './EditorFocus';
import { $focusTableCellForFieldInsert } from './TemplateFieldInsert';
import { $insertNewInlineImageIntoTableCell } from './InlineImageMove';
import { $isInlineImageNode } from '../nodes/InlineImageNode';
import {
  $normalizeTableCellParagraphs,
  scheduleFitInlineImageToTableCell,
  scheduleNormalizeTableCellParagraphs,
} from './TableImageFit';
import { $syncTableRowHeightFromCellDom } from './TableRowFit';
import { $setTableRowHeightForCell, MIN_ROW_HEIGHT } from './TableCellWidth';

const TEMPLATE_FIELD_SELECTOR =
  '.pol-template-field, .pol-template-checkbox-field-host, .pol-template-radio-field-host, .pol-template-input-field-host, .pol-template-auto-field-host, .pol-template-approval-line-field-host, [data-template-field-type]';

const TABLE_CELL_SELECTOR =
  '.pol-lex-table-cell, td.pol-lex-table-cell, .pol-lex-table-wrap td, .pol-lex-table-wrap th, .pol-lex-table td, .pol-lex-table th, table td, table th';

const APPROVAL_LINE_TABLE_SELECTOR =
  '.pol-template-approval-line-table, .pol-template-approval-line-field-host';

function isApprovalLineTableCell(cell) {
  return (
    cell instanceof HTMLElement && !!cell.closest(APPROVAL_LINE_TABLE_SELECTOR)
  );
}

function normalizeTableCellDom(cell) {
  if (!(cell instanceof HTMLElement)) {
    return null;
  }
  if (isApprovalLineTableCell(cell)) {
    return null;
  }
  return cell;
}

export function isTemplateFieldDomTarget(target) {
  return (
    target instanceof Element && !!target.closest(TEMPLATE_FIELD_SELECTOR)
  );
}

/**
 * @param {EventTarget | null} target
 * @param {{ allowTemplateField?: boolean }} [options]
 */
export function resolveTableCellDomFromTarget(target, options = {}) {
  const { allowTemplateField = false } = options;
  if (!(target instanceof Element)) {
    return null;
  }
  if (!allowTemplateField && isTemplateFieldDomTarget(target)) {
    return null;
  }
  const cell = target.closest(TABLE_CELL_SELECTOR);
  return normalizeTableCellDom(cell instanceof HTMLElement ? cell : null);
}

/** 기안 모드 — 양식 필드 위 클릭·포커스에서도 셀을 찾음 */
export function resolveDraftTableCellDom(target) {
  return resolveTableCellDomFromTarget(target, { allowTemplateField: true });
}

/**
 * pointer/focus 이벤트에서 표 셀 DOM 탐색
 * 빈 셀은 문단 높이가 0이라 클릭 좌표(elementsFromPoint)로 보완
 */
export function resolveDraftTableCellDomFromEvent(editor, event) {
  if (event?.target instanceof Element) {
    const lexicalCell = getDOMCellFromTarget(event.target);
    const fromLexical = normalizeTableCellDom(lexicalCell?.elem);
    if (fromLexical) {
      return fromLexical;
    }

    const fromTarget = resolveDraftTableCellDom(event.target);
    if (fromTarget) {
      return fromTarget;
    }
  }

  const clientX = event?.clientX;
  const clientY = event?.clientY;
  if (typeof clientX !== 'number' || typeof clientY !== 'number') {
    return null;
  }

  const root = editor?.getRootElement?.();
  if (!root) {
    return null;
  }

  const elements = document.elementsFromPoint(clientX, clientY);
  for (const el of elements) {
    if (!(el instanceof HTMLElement) || !root.contains(el)) {
      continue;
    }

    const lexicalCell = getDOMCellFromTarget(el);
    const fromLexical = normalizeTableCellDom(lexicalCell?.elem);
    if (fromLexical) {
      return fromLexical;
    }

    const cell = resolveDraftTableCellDom(el);
    if (cell) {
      return cell;
    }
  }

  return null;
}

export function cellDomHasInlineImage(cellDom) {
  return (
    cellDom instanceof HTMLElement &&
    !!cellDom.querySelector('.pol-lex-inline-image-wrap')
  );
}

/** 마지막으로 포커스·클릭한 표 셀 (이미지 삽입 대상) */
let lastDraftTableCellDom = null;
let lastDraftTableCellKey = null;

export function rememberDraftTableCellDom(cellDom, editor = null) {
  if (!(cellDom instanceof HTMLElement)) {
    return;
  }
  lastDraftTableCellDom = cellDom;
  lastDraftTableCellKey = editor
    ? $resolveTableCellKeyFromDom(editor, cellDom)
    : lastDraftTableCellKey;
}

export function getLastDraftTableCellDom() {
  return lastDraftTableCellDom?.isConnected ? lastDraftTableCellDom : null;
}

export function getLastDraftTableCellKey() {
  return lastDraftTableCellKey || null;
}

export function getDraftTableCellDomFromEditor(editor, cellKey) {
  if (!editor || !cellKey) {
    return null;
  }
  const el = editor.getElementByKey(cellKey);
  return el instanceof HTMLElement ? el : null;
}

export function resolveDraftTableCellKeyFromDom(editor, cellDom) {
  return $resolveTableCellKeyFromDom(editor, cellDom);
}

/** 기안 — 표 셀 Lexical 선택·포커스 (이미지 삽입 대상 표시) */
export function focusDraftTableCell(editor, cellKey) {
  if (!editor || !cellKey) {
    return;
  }

  const wasEditable = editor.isEditable();
  if (!wasEditable) {
    editor.setEditable(true);
  }

  try {
    editor.update(() => {
      const cell = $getNodeByKey(cellKey);
      if ($isTableCellNode(cell)) {
        $focusTableCellForFieldInsert(cell);
      }
    });
    focusEditorIfAppropriate(editor);
  } finally {
    if (!wasEditable) {
      editor.setEditable(false);
    }
  }
}

function $resolveTableCellKeyFromDom(editor, cellDom) {
  if (!(cellDom instanceof HTMLElement)) {
    return null;
  }

  let tableCellKey = null;
  editor.getEditorState().read(() => {
    const resolveFromDom = (dom) => {
      if (!(dom instanceof HTMLElement)) {
        return null;
      }
      const lexicalCell = getDOMCellFromTarget(dom);
      const cellEl = lexicalCell?.elem instanceof HTMLElement ? lexicalCell.elem : dom;
      const anchor = $getNearestNodeFromDOMNode(cellEl);
      const cellNode = $isTableCellNode(anchor)
        ? anchor
        : $getTableCellNodeFromLexicalNode(anchor);
      return $isTableCellNode(cellNode) ? cellNode.getKey() : null;
    };

    tableCellKey = resolveFromDom(cellDom);
    if (tableCellKey) {
      return;
    }

    const inner = cellDom.querySelector(
      '.pol-lex-paragraph, p, [contenteditable="true"]',
    );
    if (inner instanceof HTMLElement) {
      tableCellKey = resolveFromDom(inner);
      if (tableCellKey) {
        return;
      }
    }

    const root = $getRoot();
    const stack = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node) {
        continue;
      }
      if ($isTableCellNode(node)) {
        const el = editor.getElementByKey(node.getKey());
        if (
          el === cellDom ||
          (el instanceof HTMLElement &&
            (el.contains(cellDom) || cellDom.contains(el)))
        ) {
          tableCellKey = node.getKey();
          break;
        }
      }
      if ($isElementNode(node)) {
        stack.push(...node.getChildren());
      }
    }
  });
  return tableCellKey;
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {string} tableCellKey
 */
export function insertInlineImageIntoTableCell(editor, tableCellKey, { src, altText = '' } = {}) {
  if (!isValidImageSrc(src) || !tableCellKey) {
    return false;
  }

  const wasEditable = editor.isEditable();
  if (!wasEditable) {
    editor.setEditable(true);
  }

  let imageKey = null;
  let freezeRowHeight = 0;
  const cellDomBefore = editor.getElementByKey(tableCellKey);
  if (cellDomBefore instanceof HTMLElement) {
    const tr = cellDomBefore.closest('tr');
    const fromAttr = parseFloat(tr?.getAttribute('data-pol-row-height') || '');
    const fromStyle = parseFloat(tr?.style?.height || '');
    if (Number.isFinite(fromAttr) && fromAttr > 0) {
      freezeRowHeight = fromAttr;
    } else if (Number.isFinite(fromStyle) && fromStyle > 0) {
      freezeRowHeight = fromStyle;
    } else {
      freezeRowHeight =
        tr instanceof HTMLElement
          ? Math.round(tr.getBoundingClientRect().height)
          : Math.round(cellDomBefore.getBoundingClientRect().height);
    }
  }

  try {
    editor.update(
      () => {
        const latestCell = $getNodeByKey(tableCellKey);
        if (!$isTableCellNode(latestCell)) {
          return;
        }
        // 이미지 삽입으로 행이 커지지 않도록 현재 행 높이 고정
        if (freezeRowHeight >= MIN_ROW_HEIGHT) {
          $setTableRowHeightForCell(latestCell, freezeRowHeight, editor);
        }
        const result = $insertNewInlineImageIntoTableCell(latestCell, { src, altText });
        imageKey = result.imageNode.getKey();
      },
      { tag: 'draft-table-cell-image-insert' },
    );
  } finally {
    if (!wasEditable) {
      editor.setEditable(false);
    }
  }

  if (!imageKey) {
    return false;
  }

  scheduleNormalizeTableCellParagraphs(editor, tableCellKey);
  scheduleFitInlineImageToTableCell(editor, imageKey, { force: true });
  return true;
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {HTMLElement} cellDom
 */
export function insertInlineImageIntoTableCellDom(editor, cellDom, payload) {
  const tableCellKey = $resolveTableCellKeyFromDom(editor, cellDom);
  if (!tableCellKey) {
    return false;
  }
  return insertInlineImageIntoTableCell(editor, tableCellKey, payload);
}

/** @param {import('lexical').LexicalEditor} editor */
export function removeInlineImagesInTableCellDom(editor, cellDom) {
  let cellKey = null;
  editor.update(() => {
    const cellNode = $getNearestNodeFromDOMNode(cellDom);
    if (!$isTableCellNode(cellNode)) {
      return;
    }
    cellKey = cellNode.getKey();
    const images = [];
    const stack = [cellNode];
    while (stack.length) {
      const node = stack.pop();
      if (!node) {
        continue;
      }
      if ($isInlineImageNode(node)) {
        images.push(node);
      }
      if ($isElementNode(node)) {
        stack.push(...node.getChildren());
      }
    }
    images.forEach((node) => {
      node.remove();
    });
    $normalizeTableCellParagraphs(cellNode);
  });
  if (cellKey) {
    $syncTableRowHeightFromCellDom(editor, cellKey);
  }
}

export const MAX_DRAFT_CELL_IMAGE_BYTES = 15 * 1024 * 1024;

export { readImageFileAsDataUrl };

export function pickImageFileForTableCell(editor, cellDom) {
  if (cellDom instanceof HTMLElement) {
    rememberDraftTableCellDom(cellDom, editor);
  }
  const cellKeyAtPick = getLastDraftTableCellKey();

  const opened = openImageFilePicker({
    onFile(file) {
      insertDraftImageIntoTarget(editor, file, {
        cellDom: getLastDraftTableCellDom() || cellDom,
        tableCellKey: getLastDraftTableCellKey() || cellKeyAtPick,
      });
    },
  });

  if (!opened) {
    window.alert('이미지 파일 선택창을 열지 못했습니다. 다시 시도해 주세요.');
  }
}

function insertDraftImageIntoTarget(
  editor,
  file,
  { cellDom = null, tableCellKey = null } = {},
) {
  readImageFileAsDataUrl(file, MAX_DRAFT_CELL_IMAGE_BYTES)
    .then((src) => {
      const payload = { src, altText: file.name };
      const resolvedCellKey =
        tableCellKey ||
        getLastDraftTableCellKey() ||
        (cellDom instanceof HTMLElement && cellDom.isConnected
          ? $resolveTableCellKeyFromDom(editor, cellDom)
          : null);
      const resolvedCellDom =
        (resolvedCellKey && getDraftTableCellDomFromEditor(editor, resolvedCellKey)) ||
        (cellDom instanceof HTMLElement && cellDom.isConnected ? cellDom : null) ||
        getLastDraftTableCellDom();

      if (resolvedCellKey || resolvedCellDom) {
        const inserted = resolvedCellKey
          ? insertInlineImageIntoTableCell(editor, resolvedCellKey, payload)
          : insertInlineImageIntoTableCellDom(editor, resolvedCellDom, payload);
        if (!inserted) {
          window.alert(
            '이미지를 셀에 넣지 못했습니다. 셀을 다시 선택한 뒤 시도해 주세요.',
          );
          return;
        }
        const freshKey = resolvedCellKey || getLastDraftTableCellKey();
        const freshDom =
          (freshKey && getDraftTableCellDomFromEditor(editor, freshKey)) ||
          resolvedCellDom;
        if (freshDom) {
          rememberDraftTableCellDom(freshDom, editor);
        }
        if (freshKey) {
          focusDraftTableCell(editor, freshKey);
        }
        return;
      }

      insertInlineImage(editor, payload);
    })
    .catch((error) => {
      window.alert(getImageFileReadErrorMessage(error));
    });
}

/**
 * 파일이 이미 선택된 경우(헤더 숨김 input 등) — picker 없이 삽입
 * @param {import('lexical').LexicalEditor} editor
 * @param {File} file
 */
export function insertDraftImageFromFile(editor, file) {
  if (!editor) {
    window.alert('에디터가 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if (!(file instanceof File)) {
    return;
  }

  const active = document.activeElement;
  const activeCell =
    active instanceof Element ? resolveDraftTableCellDom(active) : null;
  const targetCell = activeCell || getLastDraftTableCellDom();

  insertDraftImageIntoTarget(editor, file, {
    cellDom: targetCell,
    tableCellKey: targetCell
      ? getLastDraftTableCellKey() ||
        $resolveTableCellKeyFromDom(editor, targetCell)
      : null,
  });
}

/**
 * 기안 — 표 셀(마지막 선택·포커스) 우선, 없으면 본문 커서 위치에 이미지 삽입
 */
export function pickInsertDraftImage(editor) {
  if (!editor) {
    window.alert('에디터가 준비되지 않았습니다. 잠시 후 다시 시도해 주세요.');
    return false;
  }

  const active = document.activeElement;
  const activeCell =
    active instanceof Element ? resolveDraftTableCellDom(active) : null;
  const targetCell = activeCell || getLastDraftTableCellDom();

  if (targetCell instanceof HTMLElement) {
    pickImageFileForTableCell(editor, targetCell);
    return true;
  }

  focusEditorIfAppropriate(editor);
  pickInsertImageFromFile(editor);
  return true;
}
