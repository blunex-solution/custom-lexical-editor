/**
 * 표 열 너비·행 높이 조절 유틸
 */
import {
  $computeTableMapSkipCellCheck,
  $getTableCellNodeFromLexicalNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $getTableRowIndexFromTableCellNode,
  $getTableRowNodeFromTableCellNodeOrThrow,
  $isTableCellNode,
  $isTableNode,
  $isTableRowNode,
  $isTableSelection,
  getTableElement,
} from '@lexical/table';
import { $getRoot, $getSelection, $getNodeByKey, $isElementNode, $isRangeSelection } from 'lexical';

import { POL_BACKGROUND_UPDATE_OPTIONS } from './EditorScrollGuard';

export const DEFAULT_COLUMN_WIDTH = 92;
export const MIN_COLUMN_WIDTH = 28;
export const MIN_ROW_HEIGHT = 4;

/** 표 블록 전체 리사이즈 중인 TableNode 키 (다른 표 transform/DOM 동기화 스킵) */
let polTableBlockResizeTargetKey = null;

export function setPolTableBlockResizeTargetKey(key) {
  polTableBlockResizeTargetKey = key;
}

export function getPolTableBlockResizeTargetKey() {
  return polTableBlockResizeTargetKey;
}

const TABLE_ROW_SELECTOR =
  ':scope > tr, :scope > tbody > tr, :scope > thead > tr, :scope > tfoot > tr';

export function $forEachTableNodeInDocumentOrder(callback) {
  const root = $getRoot();
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node) continue;
    if ($isTableNode(node)) {
      callback(node);
    }
    if ($isElementNode(node)) {
      const children = node.getChildren();
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i]);
      }
    }
  }
}

function getTableRowElements(tableEl) {
  return Array.from(tableEl.querySelectorAll(TABLE_ROW_SELECTOR));
}

function parseColWidthsAttribute(value) {
  if (!value) return null;
  const widths = value
    .split(',')
    .map((part) => parseFloat(part.trim()))
    .filter((width) => Number.isFinite(width) && width > 0);
  return widths.length ? widths : null;
}

function applyColgroupWidthsToTableElement(tableEl, colWidths, doc) {
  if (!(tableEl instanceof HTMLTableElement) || !colWidths?.length) {
    return;
  }

  let colGroup = tableEl.querySelector(':scope > colgroup');
  if (!colGroup) {
    colGroup = doc.createElement('colgroup');
    const firstRow = getTableRowElements(tableEl)[0];
    if (firstRow?.parentElement) {
      firstRow.parentElement.insertBefore(colGroup, firstRow);
    } else {
      tableEl.insertBefore(colGroup, tableEl.firstChild);
    }
  }

  colGroup.replaceChildren();
  colWidths.forEach((width) => {
    const col = doc.createElement('col');
    const rounded = Math.round(width);
    col.style.width = `${rounded}px`;
    col.setAttribute('width', String(rounded));
    colGroup.appendChild(col);
  });
}

function applyTableSizeSnapshotToElement(tableEl, snapshot, doc) {
  const { colWidths, rowHeights } = snapshot;

  if (colWidths && colWidths.length) {
    const rounded = colWidths.map((width) => Math.round(width));
    applyColgroupWidthsToTableElement(tableEl, rounded, doc);
    const total = rounded.reduce((sum, width) => sum + width, 0);
    tableEl.style.tableLayout = 'fixed';
    tableEl.style.width = `${total}px`;
    tableEl.style.minWidth = `${total}px`;
    tableEl.style.maxWidth = 'none';
    tableEl.setAttribute('data-pol-col-widths', rounded.join(','));
  }

  const rowElements = getTableRowElements(tableEl);
  rowElements.forEach((tr, rowIndex) => {
    const height = rowHeights[rowIndex];
    if (height !== undefined && height > 0) {
      const rounded = Math.round(height);
      tr.style.height = `${rounded}px`;
      tr.setAttribute('data-pol-row-height', String(rounded));
      tr.setAttribute('data-pol-row-height-manual', '1');
      if (rounded <= 28) {
        tr.setAttribute('data-pol-row-height-compact', '1');
      }
      tr.style.maxHeight = `${rounded}px`;
      tr.querySelectorAll(':scope > td, :scope > th').forEach((cell) => {
        if (!(cell instanceof HTMLElement)) return;
        cell.style.height = `${rounded}px`;
        cell.style.minHeight = `${rounded}px`;
        cell.style.maxHeight = `${rounded}px`;
      });
    }
  });
}

function parseSavedHtmlTables(htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return [];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-hydrate-wrap">${trimmed}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-hydrate-wrap');
  if (!wrap) {
    return [];
  }

  return Array.from(wrap.querySelectorAll('table')).filter(
    (table) => table.getAttribute('data-template-field-type') !== 'approvalLine',
  );
}

function readRowHeightFromTr(tr) {
  if (!(tr instanceof HTMLTableRowElement)) {
    return null;
  }

  let height = parseFloat(tr.getAttribute('data-pol-row-height') || '');
  if (!Number.isFinite(height) || height <= 0) {
    height = parseFloat(tr.style.height);
  }
  if (!Number.isFinite(height) || height <= 0) {
    return null;
  }

  return {
    height,
    manual:
      tr.getAttribute('data-pol-row-height-manual') === '1' ||
      Boolean(tr.style.height),
  };
}

/** Lexical 상태·DOM 기준 표 크기 스냅샷 (HTML export용) */
export function collectTableSizeSnapshots(editor) {
  const snapshots = [];
  $forEachTableNodeInDocumentOrder((tableNode) => {
    const stored = tableNode.getColWidths();
    const fromDom = $readTableColWidthsFromDom(tableNode, editor);
    const colWidths =
      fromDom ||
      (stored && stored.length === tableNode.getColumnCount()
        ? [...stored]
        : $readTableColWidths(tableNode, editor));
    const { tableEl } = $resolveTableDomPair(tableNode, editor);
    const rowElements = tableEl ? getTableRowElements(tableEl) : [];
    const rowNodes = tableNode.getChildren().filter($isTableRowNode);
    snapshots.push({
      colWidths,
      rowHeights: rowNodes.map((row, rowIndex) => {
        const lexicalHeight = row.getHeight();
        if (lexicalHeight !== undefined && lexicalHeight > 0) {
          return lexicalHeight;
        }
        const tr = rowElements[rowIndex];
        const fromDom = readRowHeightFromTr(tr);
        return fromDom?.height;
      }),
    });
  });
  return snapshots;
}

export function applyTableSizesToExportHtml(html, snapshots) {
  if (!snapshots.length) return html;

  const hasSizes = snapshots.some(
    (snapshot) =>
      (snapshot.colWidths && snapshot.colWidths.length > 0) ||
      snapshot.rowHeights.some((height) => height !== undefined && height > 0),
  );
  if (!hasSizes) return html;

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-export-wrap">${html}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-export-wrap');
  if (!wrap) return html;

  const tableElements = wrap.querySelectorAll(
    'table:not([data-template-field-type="approvalLine"])',
  );
  tableElements.forEach((tableEl, index) => {
    const snapshot = snapshots[index];
    if (!snapshot) return;
    applyTableSizeSnapshotToElement(tableEl, snapshot, doc);
  });

  return wrap.innerHTML;
}

/** 저장된 HTML → Lexical 표 노드에 열 너비·행 높이 복원 */
export function $hydrateTableSizesFromDom(editor) {
  if (polTableBlockResizeTargetKey) return;

  $forEachTableNodeInDocumentOrder((tableNode) => {
    const { tableEl } = $resolveTableDomPair(tableNode, editor);
    if (!tableEl) return;

    const columnCount = tableNode.getColumnCount();
    let colWidths = tableNode.getColWidths();
    if (!colWidths || colWidths.length !== columnCount) {
      const fromAttr = parseColWidthsAttribute(
        tableEl.getAttribute('data-pol-col-widths'),
      );
      if (fromAttr && fromAttr.length === columnCount) {
        tableNode.setColWidths(fromAttr);
        colWidths = fromAttr;
      }
    }

    if (!colWidths || colWidths.length !== columnCount) {
      const colGroup = tableEl.querySelector(':scope > colgroup');
      if (colGroup) {
        const fromCols = [];
        colGroup.querySelectorAll(':scope > col').forEach((col) => {
          let width = parseFloat(col.style.width);
          if (!Number.isFinite(width)) {
            width = parseFloat(col.getAttribute('width') || '');
          }
          if (Number.isFinite(width) && width > 0) {
            fromCols.push(width);
          }
        });
        if (fromCols.length === columnCount) {
          tableNode.setColWidths(fromCols);
        }
      }
    }

    const rowNodes = tableNode.getChildren().filter($isTableRowNode);
    const rowElements = getTableRowElements(tableEl);
    rowNodes.forEach((rowNode, index) => {
      const tr = rowElements[index];
      if (!tr) return;

      let height = rowNode.getHeight();
      const fromDom = readRowHeightFromTr(tr);
      if (height === undefined || height <= 0) {
        if (fromDom) {
          height = fromDom.height;
          rowNode.setHeight(height);
        }
      }

      if (Number.isFinite(height) && height > 0) {
        const manual =
          fromDom?.manual ||
          tr.getAttribute('data-pol-row-height-manual') === '1' ||
          Boolean(tr.style.height);
        $syncTableRowHeightDom(rowNode, editor, height, { manual });
      }
    });

    const resolvedColWidths = tableNode.getColWidths();
    if (resolvedColWidths && resolvedColWidths.length === columnCount) {
      $syncTableColumnWidthsDom(tableNode, editor, resolvedColWidths);
    }
  });
}

export function scheduleHydrateTableSizes(editor) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      editor.update(() => {
        $hydrateTableSizesFromDom(editor);
      }, POL_BACKGROUND_UPDATE_OPTIONS);
    });
  });
}

/** 저장 HTML → 표 열 너비 복원 */
export function $hydrateTableColWidthsFromSavedHtml(editor, htmlString) {
  const sourceTables = parseSavedHtmlTables(htmlString);
  if (!sourceTables.length) {
    return;
  }

  let tableIndex = 0;
  $forEachTableNodeInDocumentOrder((tableNode) => {
    const sourceTable = sourceTables[tableIndex];
    tableIndex += 1;
    if (!(sourceTable instanceof HTMLTableElement)) {
      return;
    }

    const columnCount = tableNode.getColumnCount();
    let fromAttr = parseColWidthsAttribute(
      sourceTable.getAttribute('data-pol-col-widths'),
    );

    if (!fromAttr || fromAttr.length !== columnCount) {
      const fromCols = [];
      sourceTable.querySelectorAll(':scope > colgroup > col').forEach((col) => {
        let width = parseFloat(col.style.width);
        if (!Number.isFinite(width)) {
          width = parseFloat(col.getAttribute('width') || '');
        }
        if (Number.isFinite(width) && width > 0) {
          fromCols.push(width);
        }
      });
      if (fromCols.length === columnCount) {
        fromAttr = fromCols;
      }
    }

    if (!fromAttr || fromAttr.length !== columnCount) {
      return;
    }

    const stored = tableNode.getColWidths();
    const changed =
      !stored ||
      stored.length !== columnCount ||
      stored.some(
        (width, index) =>
          Math.round(width) !== Math.round(fromAttr[index] ?? width),
      );

    if (changed) {
      tableNode.setColWidths([...fromAttr]);
    }
  });
}

/** 저장 HTML → 표 행 높이·수동 플래그 복원 (EditorState JSON 복원 후 meta HTML 보조) */
export function $hydrateTableRowSizesFromSavedHtml(editor, htmlString) {
  const sourceTables = parseSavedHtmlTables(htmlString);
  if (!sourceTables.length) {
    return;
  }

  let tableIndex = 0;
  $forEachTableNodeInDocumentOrder((tableNode) => {
    const sourceTable = sourceTables[tableIndex];
    tableIndex += 1;
    if (!(sourceTable instanceof HTMLTableElement)) {
      return;
    }

    const sourceRows = getTableRowElements(sourceTable);
    const rowNodes = tableNode.getChildren().filter($isTableRowNode);
    rowNodes.forEach((rowNode, rowIndex) => {
      const sourceRow = sourceRows[rowIndex];
      const fromHtml = readRowHeightFromTr(sourceRow);
      if (!fromHtml) {
        return;
      }

      const nextHeight = Math.max(MIN_ROW_HEIGHT, Math.round(fromHtml.height));
      const storedHeight = rowNode.getHeight();
      if (
        storedHeight === undefined ||
        Math.round(storedHeight) !== nextHeight
      ) {
        rowNode.setHeight(nextHeight);
      }
      $syncTableRowHeightDom(rowNode, editor, nextHeight, {
        manual: fromHtml.manual,
      });
    });
  });
}

export function scheduleHydrateTableRowSizesFromSavedHtml(editor, htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return;
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      editor.update(() => {
        $hydrateTableRowSizesFromSavedHtml(editor, trimmed);
      }, POL_BACKGROUND_UPDATE_OPTIONS);
    });
  });
}

export function $getSelectedTableCells() {
  const selection = $getSelection();
  if ($isTableSelection(selection)) {
    return selection.getNodes().filter($isTableCellNode);
  }
  if ($isRangeSelection(selection)) {
    const anchorNode = selection.anchor.getNode();
    const cell = $isTableCellNode(anchorNode)
      ? anchorNode
      : $getTableCellNodeFromLexicalNode(anchorNode);
    return cell ? [cell] : [];
  }
  return [];
}

/** 셀 오른쪽 경계에 해당하는 열 인덱스 (colspan 반영) */
export function $getResizeColumnIndex(tableCellNode, tableNode) {
  const [tableMap] = $computeTableMapSkipCellCheck(tableNode, null, null);
  for (let row = 0; row < tableMap.length; row++) {
    for (let column = 0; column < tableMap[row].length; column++) {
      if (tableMap[row][column].cell === tableCellNode) {
        return column + Math.max(tableCellNode.getColSpan(), 1) - 1;
      }
    }
  }
  return undefined;
}

export function $resolveTableDomPair(tableNode, editor) {
  const nodeDom = editor.getElementByKey(tableNode.getKey());
  if (!nodeDom) {
    return { wrapper: null, tableEl: null };
  }

  if (nodeDom.classList?.contains('pol-lex-table-scroll-wrapper')) {
    const tableEl = nodeDom.querySelector(':scope > table');
    return {
      wrapper: nodeDom,
      tableEl: tableEl instanceof HTMLTableElement ? tableEl : null,
    };
  }

  if (nodeDom.tagName === 'TABLE') {
    const tableEl = nodeDom;
    const wrapper = tableEl.closest('.pol-lex-table-scroll-wrapper');
    return {
      wrapper: wrapper instanceof HTMLElement ? wrapper : null,
      tableEl,
    };
  }

  const tableEl = getTableElement(tableNode, nodeDom);
  if (!(tableEl instanceof HTMLTableElement)) {
    return { wrapper: null, tableEl: null };
  }

  const parent = tableEl.parentElement;
  const wrapper =
    parent?.classList?.contains('pol-lex-table-scroll-wrapper')
      ? parent
      : tableEl.closest('.pol-lex-table-scroll-wrapper');

  return {
    wrapper: wrapper instanceof HTMLElement ? wrapper : null,
    tableEl,
  };
}

/** 표 블록 UI(이동·크기)용 DOM — 중첩 표 포함 */
export function $getTableBlockDomForNode(tableNode, editor) {
  if (!$isTableNode(tableNode)) return null;
  const { wrapper, tableEl } = $resolveTableDomPair(tableNode, editor);
  return wrapper || tableEl;
}

/** read 전용 — DOM에서만 열 너비 읽기 (export 동기화용) */
export function $readTableColWidthsFromDom(tableNode, editor) {
  const columnCount = tableNode.getColumnCount();
  const { tableEl: tableElement } = $resolveTableDomPair(tableNode, editor);
  if (!(tableElement instanceof HTMLTableElement) || columnCount <= 0) {
    return null;
  }

  const fromAttr = parseColWidthsAttribute(
    tableElement.getAttribute('data-pol-col-widths'),
  );
  if (fromAttr && fromAttr.length === columnCount) {
    return fromAttr;
  }

  const cols = tableElement.querySelectorAll(':scope > colgroup > col');
  if (cols.length === columnCount) {
    const fromCols = Array.from(cols).map((col) => {
      let parsed = parseFloat(col.style.width);
      if (!Number.isFinite(parsed)) {
        parsed = parseFloat(col.getAttribute('width') || '');
      }
      return Number.isFinite(parsed) && parsed > 0
        ? parsed
        : DEFAULT_COLUMN_WIDTH;
    });
    if (fromCols.length === columnCount) {
      return fromCols;
    }
  }

  return null;
}

/** read 전용 — 노드/DOM에서 열 너비를 읽기만 함 (mutate 금지) */
export function $readTableColWidths(tableNode, editor) {
  const columnCount = tableNode.getColumnCount();
  let colWidths = tableNode.getColWidths();

  if (colWidths && colWidths.length === columnCount) {
    return [...colWidths];
  }

  const fromDom = $readTableColWidthsFromDom(tableNode, editor);
  if (fromDom) {
    return fromDom;
  }

  const { tableEl: tableElement } = $resolveTableDomPair(tableNode, editor);

  if (tableElement && columnCount > 0) {
    const firstRow = tableElement.querySelector(
      ':scope > tbody > tr, :scope > thead > tr, :scope > tfoot > tr, :scope > tr',
    );
    if (firstRow) {
      const cells = Array.from(firstRow.children).filter(
        (el) => el.tagName === 'TD' || el.tagName === 'TH',
      );
      if (cells.length === columnCount) {
        colWidths = cells.map((cell) => {
          const w = cell.offsetWidth;
          return w > 0 ? Math.round(w) : DEFAULT_COLUMN_WIDTH;
        });
      }
    }
  }

  if (!colWidths || colWidths.length !== columnCount) {
    colWidths = Array(columnCount).fill(DEFAULT_COLUMN_WIDTH);
  }

  return colWidths;
}

/** 열 너비 합 = 표 실제 너비 (단일 열 조절 시 다른 열이 늘어나지 않도록 fixed + px 고정) */
export function $syncTableColumnWidthsDom(tableNode, editor, colWidths) {
  const widths = colWidths || tableNode.getColWidths();
  if (!widths?.length) return;

  const total = widths.reduce((sum, width) => sum + width, 0);
  const { wrapper, tableEl } = $resolveTableDomPair(tableNode, editor);
  if (!(tableEl instanceof HTMLTableElement)) return;

  const rounded = widths.map((width) => Math.round(width));
  tableEl.style.tableLayout = 'fixed';
  tableEl.style.width = `${total}px`;
  tableEl.style.minWidth = `${total}px`;
  tableEl.style.maxWidth = 'none';
  tableEl.setAttribute('data-pol-col-widths', rounded.join(','));
  applyColgroupWidthsToTableElement(tableEl, rounded, tableEl.ownerDocument || document);

  if (wrapper instanceof HTMLElement) {
    wrapper.style.width = `${total}px`;
    wrapper.style.minWidth = `${total}px`;
    wrapper.style.maxWidth = 'none';
    wrapper.style.overflow = 'visible';
    wrapper.dataset.polTableTotalWidth = String(total);
    wrapper.dataset.polTableNodeKey = tableNode.getKey();
  }
}

export function $syncTableWrapperWidth(tableNode, editor, colWidths) {
  $syncTableColumnWidthsDom(tableNode, editor, colWidths);
}

function $getWritableColWidths(tableNode, editor) {
  const writable = tableNode.getWritable();
  const columnCount = writable.getColumnCount();
  const stored = writable.getColWidths();
  if (stored && stored.length === columnCount) {
    return [...stored];
  }
  const colWidths = $readTableColWidths(writable, editor);
  writable.setColWidths([...colWidths]);
  return colWidths;
}

export function $ensureTableColWidths(tableNode, editor) {
  const colWidths = $getWritableColWidths(tableNode, editor);
  const writable = tableNode.getWritable();
  $syncTableColumnWidthsDom(writable, editor, colWidths);
  return colWidths;
}

export function $setTableColumnWidth(tableNode, columnIndex, widthPx, editor) {
  const colWidths = $getWritableColWidths(tableNode, editor);
  if (columnIndex < 0 || columnIndex >= colWidths.length) return;
  colWidths[columnIndex] = Math.max(MIN_COLUMN_WIDTH, Math.round(widthPx));
  const writable = tableNode.getWritable();
  const nextColWidths = [...colWidths];
  writable.setColWidths(nextColWidths);
  $syncTableColumnWidthsDom(writable, editor, nextColWidths);
}

export function $adjustTableColumnWidth(tableNode, columnIndex, deltaPx, editor) {
  const colWidths = $getWritableColWidths(tableNode, editor);
  const current = colWidths[columnIndex] ?? DEFAULT_COLUMN_WIDTH;
  $setTableColumnWidth(tableNode, columnIndex, current + deltaPx, editor);
}

export function $getTableTotalWidth(tableNode, editor) {
  const colWidths = $readTableColWidths(tableNode, editor);
  return colWidths.reduce((sum, width) => sum + width, 0);
}

export function $setTableTotalWidth(tableNode, totalWidthPx, editor) {
  const writable = tableNode.getWritable();
  const colWidths = $readTableColWidths(writable, editor);
  const currentTotal = colWidths.reduce((sum, width) => sum + width, 0);
  if (currentTotal <= 0) return;

  const minTotal = MIN_COLUMN_WIDTH * colWidths.length;
  const nextTotal = Math.max(minTotal, Math.round(totalWidthPx));
  const scale = nextTotal / currentTotal;
  const scaled = colWidths.map((width) =>
    Math.max(MIN_COLUMN_WIDTH, Math.round(width * scale)),
  );
  writable.setColWidths(scaled);
  $syncTableWrapperWidth(writable, editor, scaled);
}

function $resolveResizeTableRow(tableCellNode, tableNode) {
  const baseRowIndex = $getTableRowIndexFromTableCellNode(tableCellNode);
  const isFullRowMerge =
    tableCellNode.getColSpan() === tableNode.getColumnCount();
  const tableRowIndex = isFullRowMerge
    ? baseRowIndex
    : baseRowIndex + tableCellNode.getRowSpan() - 1;
  return tableNode.getChildren()[tableRowIndex];
}

/** Lexical DOM 재조합 이후 행 높이 스타일을 다시 반영 */
const pendingRowHeightDomSync = new Map();
let rowHeightDomSyncRaf = 0;

function scheduleSyncTableRowHeightDom(editor, rowKey, heightPx, options = {}) {
  pendingRowHeightDomSync.set(rowKey, { heightPx, options });
  if (rowHeightDomSyncRaf) {
    return;
  }
  rowHeightDomSyncRaf = requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      rowHeightDomSyncRaf = 0;
      const pending = new Map(pendingRowHeightDomSync);
      pendingRowHeightDomSync.clear();
      editor.getEditorState().read(() => {
        pending.forEach(({ heightPx: height, options: syncOptions }, key) => {
          const row = $getNodeByKey(key);
          if ($isTableRowNode(row)) {
            $syncTableRowHeightDom(row, editor, height, syncOptions);
          }
        });
      }, { editor });
    });
  });
}

/** 행 높이(px)에 맞춰 셀 상·하 패딩 축소 */
function getCompactCellPaddingY(heightPx) {
  if (heightPx <= 12) return 0;
  if (heightPx <= 20) return 1;
  if (heightPx <= 28) return 2;
  return null;
}

/** 행 높이를 tr·셀 DOM에 즉시 반영 */
export function $syncTableRowHeightDom(tableRow, editor, heightPx, options = {}) {
  const { manual = false, allowGrow = false } = options;
  const rounded = Math.max(MIN_ROW_HEIGHT, Math.round(heightPx));
  const tr = editor.getElementByKey(tableRow.getKey());
  if (!(tr instanceof HTMLTableRowElement)) return;

  tr.style.height = `${rounded}px`;
  tr.setAttribute('data-pol-row-height', String(rounded));
  if (manual) {
    tr.setAttribute('data-pol-row-height-manual', '1');
    tr.style.maxHeight = allowGrow ? 'none' : `${rounded}px`;
    if (rounded <= 28) {
      tr.setAttribute('data-pol-row-height-compact', '1');
    } else {
      tr.removeAttribute('data-pol-row-height-compact');
    }
  } else {
    tr.removeAttribute('data-pol-row-height-manual');
    tr.removeAttribute('data-pol-row-height-compact');
    tr.style.maxHeight = '';
  }

  const compactPadY = manual && !allowGrow ? getCompactCellPaddingY(rounded) : null;

  tr.querySelectorAll(':scope > td, :scope > th').forEach((cell) => {
    if (!(cell instanceof HTMLElement)) return;
    cell.style.height = allowGrow ? 'auto' : `${rounded}px`;
    cell.style.minHeight = `${rounded}px`;
    if (manual) {
      cell.style.maxHeight = allowGrow ? 'none' : `${rounded}px`;
      cell.style.overflow = allowGrow ? 'visible' : 'hidden';
      if (compactPadY !== null) {
        cell.style.paddingTop = `${compactPadY}px`;
        cell.style.paddingBottom = `${compactPadY}px`;
      } else {
        cell.style.paddingTop = '';
        cell.style.paddingBottom = '';
      }
      if (!allowGrow && rounded <= 20) {
        cell.style.lineHeight = '1';
      } else {
        cell.style.lineHeight = '';
      }
    } else {
      cell.style.maxHeight = '';
      cell.style.overflow = '';
      cell.style.paddingTop = '';
      cell.style.paddingBottom = '';
      cell.style.lineHeight = '';
    }
  });
}

export function $getTableRowHeight(tableRow, editor) {
  const height = tableRow.getHeight();
  if (height !== undefined) return height;

  const tr = editor.getElementByKey(tableRow.getKey());
  if (tr instanceof HTMLTableRowElement) {
    const manual = tr.getAttribute('data-pol-row-height-manual') === '1';
    const fromAttr = parseFloat(tr.getAttribute('data-pol-row-height') || '');
    if (Number.isFinite(fromAttr) && fromAttr > 0) return fromAttr;
    const fromStyle = parseFloat(tr.style.height);
    if (Number.isFinite(fromStyle) && fromStyle > 0) return fromStyle;
    if (!manual && tr.offsetHeight > 0) {
      return tr.offsetHeight;
    }
    if (manual) {
      return MIN_ROW_HEIGHT;
    }
  }

  const rowCells = tableRow.getChildren();
  const heights = rowCells
    .map((cell) => {
      const el = editor.getElementByKey(cell.getKey());
      return el?.offsetHeight ?? el?.clientHeight;
    })
    .filter((h) => typeof h === 'number' && h > 0);
  return heights.length ? Math.max(...heights) : MIN_ROW_HEIGHT;
}

export function $setTableRowHeightForCell(tableCellNode, heightPx, editor) {
  const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
  const tableRow = $resolveResizeTableRow(tableCellNode, tableNode);
  if (!$isTableRowNode(tableRow)) return;
  const nextHeight = Math.max(MIN_ROW_HEIGHT, Math.round(heightPx));
  tableRow.setHeight(nextHeight);
  scheduleSyncTableRowHeightDom(editor, tableRow.getKey(), nextHeight, { manual: true });
}

export function $adjustTableRowHeightForCell(tableCellNode, deltaPx, editor) {
  const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
  const tableRow = $resolveResizeTableRow(tableCellNode, tableNode);
  if (!$isTableRowNode(tableRow)) return;
  const current = $getTableRowHeight(tableRow, editor);
  $setTableRowHeightForCell(tableCellNode, current + deltaPx, editor);
}

export function $getColumnWidthForCell(tableCellNode, editor) {
  const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
  const columnIndex = $getResizeColumnIndex(tableCellNode, tableNode);
  if (columnIndex === undefined) return DEFAULT_COLUMN_WIDTH;
  const colWidths = $readTableColWidths(tableNode, editor);
  return colWidths[columnIndex] ?? DEFAULT_COLUMN_WIDTH;
}

export function $getRowHeightForCell(tableCellNode, editor) {
  const tableRow = $getTableRowNodeFromTableCellNodeOrThrow(tableCellNode);
  return $getTableRowHeight(tableRow, editor);
}

export function currentCellColumnWidth(editor) {
  return editor.getEditorState().read(() => {
    const cells = $getSelectedTableCells();
    if (!cells.length) return DEFAULT_COLUMN_WIDTH;
    return $getColumnWidthForCell(cells[0], editor);
  }, { editor });
}

export function currentCellRowHeight(editor) {
  return editor.getEditorState().read(() => {
    const cells = $getSelectedTableCells();
    if (!cells.length) return MIN_ROW_HEIGHT;
    return $getRowHeightForCell(cells[0], editor);
  }, { editor });
}

export function $applyColumnWidthToSelection(editor, widthPx) {
  const cells = $getSelectedTableCells();
  const seen = new Set();
  cells.forEach((cell) => {
    const tableNode = $getTableNodeFromLexicalNodeOrThrow(cell);
    const tableKey = tableNode.getKey();
    const columnIndex = $getResizeColumnIndex(cell, tableNode);
    if (columnIndex === undefined) return;
    const dedupeKey = `${tableKey}:${columnIndex}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    $setTableColumnWidth(tableNode, columnIndex, widthPx, editor);
  });
}

export function $applyRowHeightToSelection(editor, heightPx) {
  const cells = $getSelectedTableCells();
  const seen = new Set();
  cells.forEach((cell) => {
    const tableNode = $getTableNodeFromLexicalNodeOrThrow(cell);
    const baseRowIndex = $getTableRowIndexFromTableCellNode(cell);
    const isFullRowMerge =
      cell.getColSpan() === tableNode.getColumnCount();
    const rowIndex = isFullRowMerge
      ? baseRowIndex
      : baseRowIndex + cell.getRowSpan() - 1;
    const dedupeKey = `${tableNode.getKey()}:${rowIndex}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    $setTableRowHeightForCell(cell, heightPx, editor);
  });
}

/** export 직전 — 화면 DOM의 행 높이를 Lexical TableRowNode에 반영 */
export function syncTableRowHeightsFromDomToLexical(editor) {
  editor.update(() => {
    $forEachTableNodeInDocumentOrder((tableNode) => {
      const { tableEl } = $resolveTableDomPair(tableNode, editor);
      if (!tableEl) {
        return;
      }

      const rowNodes = tableNode.getChildren().filter($isTableRowNode);
      const rowElements = getTableRowElements(tableEl);
      rowNodes.forEach((rowNode, index) => {
        const tr = rowElements[index];
        const fromDom = readRowHeightFromTr(tr);
        if (!fromDom) {
          return;
        }

        const nextHeight = Math.max(MIN_ROW_HEIGHT, Math.round(fromDom.height));
        const storedHeight = rowNode.getHeight();
        if (
          storedHeight === undefined ||
          Math.round(storedHeight) !== nextHeight
        ) {
          rowNode.setHeight(nextHeight);
        }
      });
    });
  }, POL_BACKGROUND_UPDATE_OPTIONS);
}

/** export 직전 — 화면 DOM의 열 너비를 Lexical TableNode에 반영 */
export function syncTableColWidthsFromDomToLexical(editor) {
  editor.update(() => {
    $forEachTableNodeInDocumentOrder((tableNode) => {
      const columnCount = tableNode.getColumnCount();
      const fromDom = $readTableColWidthsFromDom(tableNode, editor);
      if (!fromDom || fromDom.length !== columnCount) {
        return;
      }

      const stored = tableNode.getColWidths();
      const changed =
        !stored ||
        stored.length !== columnCount ||
        stored.some(
          (width, index) =>
            Math.round(width) !== Math.round(fromDom[index] ?? width),
        );

      if (changed) {
        tableNode.setColWidths([...fromDom]);
      }
    });
  }, POL_BACKGROUND_UPDATE_OPTIONS);
}
