import { $getNearestNodeFromDOMNode, $getNodeByKey, $nodesOfType } from 'lexical';

import {
  $isTemplateApprovalLineNode,
  TemplateApprovalLineNode,
} from '../nodes/TemplateApprovalLineNode';
import {
  ApplyApprovalLineSizesToTable,
  ReadApprovalLineSizesFromTable,
} from './TemplateApprovalLineSizes';
import { POL_BACKGROUND_UPDATE_OPTIONS } from './EditorScrollGuard';

function parseSavedHtmlApprovalLineTables(htmlString) {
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

  return Array.from(
    wrap.querySelectorAll('table[data-template-field-type="approvalLine"]'),
  );
}

/** 저장 HTML → 결재선 노드에 열·행 크기 복원 (EditorState JSON 복원 후 보조) */
export function $hydrateApprovalLineSizesFromSavedHtml(editor, htmlString) {
  const sourceTables = parseSavedHtmlApprovalLineTables(htmlString);
  if (!sourceTables.length) {
    return;
  }

  let tableIndex = 0;
  $nodesOfType(TemplateApprovalLineNode).forEach((node) => {
    const sourceTable = sourceTables[tableIndex];
    tableIndex += 1;
    if (!(sourceTable instanceof HTMLTableElement)) {
      return;
    }

    const sizes = ReadApprovalLineSizesFromTable(sourceTable);
    if (!sizes) {
      return;
    }

    node.setApprovalLineSizes(sizes);

    const host = editor.getElementByKey(node.getKey());
    const table = host?.querySelector?.('table[data-template-field-type="approvalLine"]');
    if (table instanceof HTMLTableElement) {
      ApplyApprovalLineSizesToTable(
        table,
        sizes,
        node.getMaxApprovers(),
        { isDraft: false },
      );
    }
  });
}

export function scheduleHydrateApprovalLineSizesFromSavedHtml(editor, htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return;
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      editor.update(() => {
        $hydrateApprovalLineSizesFromSavedHtml(editor, trimmed);
      }, POL_BACKGROUND_UPDATE_OPTIONS);
    });
  });
}

/** export 직전 — 화면 DOM의 결재선 크기를 Lexical 노드에 반영 */
export function syncApprovalLineSizesFromDomToLexical(editor) {
  const root = editor.getRootElement();
  if (!root) {
    return;
  }

  editor.update(() => {
    root
      .querySelectorAll('table[data-template-field-type="approvalLine"]')
      .forEach((table) => {
        if (!(table instanceof HTMLTableElement)) {
          return;
        }

        const sizes = ReadApprovalLineSizesFromTable(table);
        if (!sizes) {
          return;
        }

        let node = null;
        const nodeKey = table.getAttribute('data-template-approval-line-node-key');
        if (nodeKey) {
          const candidate = $getNodeByKey(nodeKey);
          if ($isTemplateApprovalLineNode(candidate)) {
            node = candidate;
          }
        }

        if (!node) {
          const host =
            table.closest('.pol-template-approval-line-field-host') ||
            table.closest('.pol-template-field--approvalLine') ||
            table;
          const candidate = $getNearestNodeFromDOMNode(host);
          if ($isTemplateApprovalLineNode(candidate)) {
            node = candidate;
          }
        }

        if (node) {
          node.setApprovalLineSizes(sizes);
        }
      });
  }, POL_BACKGROUND_UPDATE_OPTIONS);
}
