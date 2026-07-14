/**
 * 2열 레이아웃 + 열 안 표 삽입 (한글 HWP 결재란·메타+표 패턴)
 */
import { $insertNodeToNearestRoot } from '@lexical/utils';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import { $createParagraphNode, $getNodeByKey } from 'lexical';

import { focusEditorIfAppropriate } from './EditorFocus';
import { $createLayoutContainerNode } from '../nodes/LayoutContainerNode';
import { $createLayoutItemNode, $isLayoutItemNode } from '../nodes/LayoutItemNode';
import {
  LAYOUT_APPROVAL_KIND,
  LAYOUT_TEXT_TABLE_KIND,
  markLastTextTableLayoutContainer,
} from './LayoutBlockUtils';
import { INSERT_LAYOUT_COMMAND } from '../plugins/LayoutPlugin';
import { normalizeLayoutTemplate } from './LayoutResizeUtils';
import { getItemsCountFromTemplate } from './TableLayoutUtils';

const DEFAULT_APPROVAL_SPLIT = '0.6667';

export function insertColumnLayout(editor, template = '1fr 1fr') {
  editor.dispatchCommand(INSERT_LAYOUT_COMMAND, template);
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {{
 *   template?: string,
 *   rows?: number,
 *   cols?: number,
 *   tableColumnIndex?: number,
 *   includeHeaders?: boolean,
 * }} [options]
 */
export function insertLayoutWithTableInColumn(
  editor,
  {
    template = '2fr 1fr',
    rows = 2,
    cols = 4,
    tableColumnIndex = 1,
    includeHeaders = true,
  } = {}
) {
  let targetItemKey = null;

  editor.update(() => {
    const normalizedTemplate = normalizeLayoutTemplate(template);
    const container = $createLayoutContainerNode(normalizedTemplate);
    const count = getItemsCountFromTemplate(normalizedTemplate);
    const safeCol = Math.min(Math.max(0, tableColumnIndex), Math.max(0, count - 1));

    for (let i = 0; i < count; i++) {
      container.append($createLayoutItemNode().append($createParagraphNode()));
    }

    $insertNodeToNearestRoot(container);

    const item = container.getChildAtIndex(safeCol);
    if ($isLayoutItemNode(item)) {
      targetItemKey = item.getKey();
      item.selectEnd();
    } else {
      container.selectStart();
    }
  });

  queueMicrotask(() => {
    editor.update(() => {
      if (targetItemKey) {
        const item = $getNodeByKey(targetItemKey);
        if ($isLayoutItemNode(item)) {
          item.selectEnd();
        }
      }
    });
    editor.dispatchCommand(INSERT_TABLE_COMMAND, {
      columns: String(cols),
      rows: String(rows),
      includeHeaders,
    });
    markLastTextTableLayoutContainer(editor, LAYOUT_TEXT_TABLE_KIND);
    focusEditorIfAppropriate(editor);
  });
}

/** 결재란: 왼쪽 글(수신·참조 등) + 오른쪽 4열 표 (A4 본문 2:1 기본) */
export function insertApprovalBlockLayout(editor) {
  insertLayoutWithTableInColumn(editor, {
    template: 'minmax(0, 2fr) minmax(0, 1fr)',
    rows: 2,
    cols: 4,
    tableColumnIndex: 1,
    includeHeaders: true,
  });

  markLastTextTableLayoutContainer(editor, LAYOUT_APPROVAL_KIND);

  queueMicrotask(() => {
    const root = editor.getRootElement();
    const container = root?.querySelector('[data-lexical-layout-container="true"]:last-of-type');
    if (container) {
      container.setAttribute('data-layout-split', DEFAULT_APPROVAL_SPLIT);
    }
  });
}
