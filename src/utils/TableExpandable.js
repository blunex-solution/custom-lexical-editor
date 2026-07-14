/**
 * 표 — 기안 작성 시 행 추가 허용 설정 (WeakMap + DOM data 속성)
 */
import { $isTableNode, $isTableRowNode } from '@lexical/table';
import { $getNodeByKey, $getRoot, $isElementNode } from 'lexical';

export const POL_TABLE_EXPANDABLE_ATTR = 'data-pol-table-expandable';
export const POL_TABLE_TEMPLATE_ROW_ATTR = 'data-pol-table-template-row';
export const POL_TABLE_ROW_DYNAMIC_ATTR = 'data-pol-table-row-dynamic';

const EXPANDABLE_STORES = new WeakMap();
const DYNAMIC_ROW_STORES = new WeakMap();

function getDynamicRowStore(editor) {
  if (!DYNAMIC_ROW_STORES.has(editor)) {
    DYNAMIC_ROW_STORES.set(editor, new Set());
  }
  return DYNAMIC_ROW_STORES.get(editor);
}

export function markTableRowDynamic(editor, rowKey) {
  getDynamicRowStore(editor).add(rowKey);
}

export function clearTableRowDynamic(editor, rowKey) {
  getDynamicRowStore(editor).delete(rowKey);
}

export function isTableRowDynamic(editor, rowKey) {
  if (getDynamicRowStore(editor).has(rowKey)) {
    return true;
  }

  const tr = editor.getElementByKey(rowKey);
  return tr instanceof HTMLTableRowElement && tr.getAttribute(POL_TABLE_ROW_DYNAMIC_ATTR) === '1';
}

export function $syncDynamicTableRowDomFromStore(editor) {
  getDynamicRowStore(editor).forEach((rowKey) => {
    syncTableRowDynamicDom(editor, rowKey, true);
  });
}

export function $hydrateDynamicTableRowsFromEditorDom(editor) {
  editor.getEditorState().read(() => {
    const visit = (node) => {
      if ($isTableNode(node)) {
        node.getChildren().forEach((row) => {
          if (!$isTableRowNode(row)) {
            return;
          }
          if (isTableRowDynamic(editor, row.getKey())) {
            markTableRowDynamic(editor, row.getKey());
          }
        });
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    $getRoot().getChildren().forEach(visit);
  });
}

export function pruneDynamicTableRowStore(editor) {
  const store = getDynamicRowStore(editor);
  const activeKeys = new Set();

  editor.getEditorState().read(() => {
    const visit = (node) => {
      if ($isTableRowNode(node)) {
        activeKeys.add(node.getKey());
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    $getRoot().getChildren().forEach(visit);
  });

  for (const rowKey of store) {
    if (!activeKeys.has(rowKey)) {
      store.delete(rowKey);
    }
  }
}

/** @typedef {{ expandable: boolean, templateRowIndex: number }} TableExpandableConfig */

function getExpandableStore(editor) {
  if (!EXPANDABLE_STORES.has(editor)) {
    EXPANDABLE_STORES.set(editor, new Map());
  }
  return EXPANDABLE_STORES.get(editor);
}

function normalizeTemplateRowIndex(value, rowCount = 1) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return Math.max(0, rowCount - 1);
  }
  return Math.min(Math.max(0, Math.round(num)), Math.max(0, rowCount - 1));
}

export function readTableExpandableFromDom(tableEl) {
  if (!(tableEl instanceof HTMLTableElement)) {
    return { expandable: false, templateRowIndex: 0 };
  }
  const expandable = tableEl.getAttribute(POL_TABLE_EXPANDABLE_ATTR) === '1';
  const templateRowIndex = normalizeTemplateRowIndex(
    tableEl.getAttribute(POL_TABLE_TEMPLATE_ROW_ATTR) || '0',
    tableEl.querySelectorAll('tr').length || 1,
  );
  return { expandable, templateRowIndex };
}

export function applyTableExpandableToDom(tableEl, config) {
  if (!(tableEl instanceof HTMLTableElement)) {
    return;
  }
  if (config.expandable) {
    tableEl.setAttribute(POL_TABLE_EXPANDABLE_ATTR, '1');
  } else {
    tableEl.removeAttribute(POL_TABLE_EXPANDABLE_ATTR);
    tableEl.removeAttribute(POL_TABLE_TEMPLATE_ROW_ATTR);
  }
}

export function syncTableRowDynamicDom(editor, rowKey, dynamic) {
  const tr = editor.getElementByKey(rowKey);
  if (!(tr instanceof HTMLTableRowElement)) {
    return;
  }
  if (dynamic) {
    tr.setAttribute(POL_TABLE_ROW_DYNAMIC_ATTR, '1');
  } else {
    tr.removeAttribute(POL_TABLE_ROW_DYNAMIC_ATTR);
  }
}

/** @param {import('@lexical/table').TableNode} tableNode @param {import('lexical').LexicalEditor} editor */
export function $getTableRowCount(tableNode) {
  if (!$isTableNode(tableNode)) {
    return 0;
  }
  return tableNode.getChildren().filter($isTableRowNode).length;
}

/** @param {import('@lexical/table').TableNode} tableNode @param {import('lexical').LexicalEditor} editor */
export function $readTableExpandableConfig(tableNode, editor) {
  if (!$isTableNode(tableNode)) {
    return { expandable: false, templateRowIndex: 0 };
  }

  const stored = getExpandableStore(editor).get(tableNode.getKey());
  if (stored) {
    return {
      expandable: Boolean(stored.expandable),
      templateRowIndex: normalizeTemplateRowIndex(
        stored.templateRowIndex,
        $getTableRowCount(tableNode),
      ),
    };
  }

  const tableDom = editor.getElementByKey(tableNode.getKey());
  if (tableDom instanceof HTMLTableElement) {
    return readTableExpandableFromDom(tableDom);
  }

  return { expandable: false, templateRowIndex: 0 };
}

/** @param {import('@lexical/table').TableNode} tableNode */
export function $setTableExpandableConfig(tableNode, editor, config) {
  if (!$isTableNode(tableNode)) {
    return;
  }

  const current = $readTableExpandableConfig(tableNode, editor);
  const normalized = {
    expandable: config.expandable !== undefined ? Boolean(config.expandable) : current.expandable,
    templateRowIndex: current.templateRowIndex,
  };

  getExpandableStore(editor).set(tableNode.getKey(), normalized);

  const tableDom = editor.getElementByKey(tableNode.getKey());
  if (tableDom instanceof HTMLTableElement) {
    applyTableExpandableToDom(tableDom, normalized);
  }
}

export function $isExpandableTable(tableNode, editor) {
  return $readTableExpandableConfig(tableNode, editor).expandable;
}

/** @param {import('lexical').LexicalEditor} editor */
export function $forEachTableInDocumentOrder(editor, callback) {
  editor.getEditorState().read(() => {
    const visit = (node) => {
      if ($isTableNode(node)) {
        callback(node);
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    $getRoot().getChildren().forEach(visit);
  });
}

/** @param {import('lexical').LexicalEditor} editor */
export function collectTableExpandableSnapshots(editor) {
  const snapshots = [];
  editor.getEditorState().read(() => {
    const visit = (node) => {
      if ($isTableNode(node)) {
        snapshots.push({
          tableKey: node.getKey(),
          ...$readTableExpandableConfig(node, editor),
        });
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    $getRoot().getChildren().forEach(visit);
  });
  return snapshots;
}

export function applyTableExpandableToExportHtml(html, snapshots) {
  if (!html?.trim() || !snapshots?.length) {
    return html;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-expand-wrap">${html}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-expand-wrap');
  if (!wrap) {
    return html;
  }

  const tables = wrap.querySelectorAll('table.pol-lex-table, table');
  let index = 0;
  tables.forEach((table) => {
    const snapshot = snapshots[index];
    index += 1;
    if (!snapshot) {
      return;
    }
    applyTableExpandableToDom(table, snapshot);
  });

  return wrap.innerHTML;
}

export function syncTableExpandableFromDomToLexical(editor) {
  editor.getEditorState().read(() => {
    const visit = (node) => {
      if ($isTableNode(node)) {
        const tableDom = editor.getElementByKey(node.getKey());
        if (tableDom instanceof HTMLTableElement) {
          $setTableExpandableConfig(node, editor, readTableExpandableFromDom(tableDom));
        }
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    $getRoot().getChildren().forEach(visit);
  });
}

/** @param {import('lexical').LexicalEditor} editor */
export function $hydrateTableExpandableFromSavedHtml(editor, htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-expand-hydrate">${trimmed}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-expand-hydrate');
  if (!wrap) {
    return;
  }

  const sourceTables = Array.from(wrap.querySelectorAll('table.pol-lex-table, table'));
  let sourceIndex = 0;

  editor.getEditorState().read(() => {
    const visit = (node) => {
      if ($isTableNode(node)) {
        const source = sourceTables[sourceIndex];
        sourceIndex += 1;
        if (source instanceof HTMLTableElement) {
          $setTableExpandableConfig(node, editor, readTableExpandableFromDom(source));
        }
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    $getRoot().getChildren().forEach(visit);
  });
}

/** @param {import('@lexical/table').TableNode} tableNode @param {import('lexical').LexicalEditor} editor */
export function $readTableExpandableMeta(tableNode, editor) {
  const config = $readTableExpandableConfig(tableNode, editor);
  const rows = tableNode.getChildren().filter($isTableRowNode);

  return {
    nodeKey: tableNode.getKey(),
    rowCount: rows.length,
    ...config,
  };
}

export function $getTableNodeByKey(tableKey) {
  const node = $getNodeByKey(tableKey);
  return $isTableNode(node) ? node : null;
}
