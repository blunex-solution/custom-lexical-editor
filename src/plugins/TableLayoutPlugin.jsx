import { mergeRegister, $findMatchingParent } from '@lexical/utils';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import {
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_EDITOR,
  COMMAND_PRIORITY_LOW,
  createCommand,
} from 'lexical';
import { useEffect } from 'react';

import {
  $assertTableFlexRowStructure,
  TableFlexRowNode,
} from '../nodes/TableFlexRowNode';
import { $wrapTemplateApprovalLineNode } from '../utils/TemplateApprovalLineBlock';
import { isApplyingTemplateFieldMetaUpdate } from '../utils/TemplateFieldUpdate';
import { $isTemplateApprovalLineNode } from '../nodes/TemplateApprovalLineNode';
import { $assertTableWrapHasTable, TableWrapNode } from '../nodes/TableWrapNode';
import {
  $getTableNodeInSelection,
  $getTableWrapForTable,
  $groupInlineTableWrap,
  $unwrapTableNode,
  $wrapTableNode,
} from '../utils/TableLayoutUtils';

/** @typedef {'block'|'inline'|'float-left'|'float-right'} TableWrapMode */

export const WRAP_TABLE_COMMAND = createCommand('POL_WRAP_TABLE');
export const UNWRAP_TABLE_COMMAND = createCommand('POL_UNWRAP_TABLE');

/** @type {{ rows: number, cols: number, wrapMode: TableWrapMode } | null} */
let pendingInsertTableWrap = null;
let pendingInsertTableWrapTicks = 0;

export function insertTableWithWrap(editor, rows, cols, wrapMode) {
  pendingInsertTableWrapTicks = 0;
  pendingInsertTableWrap = { rows, cols, wrapMode };
  editor.dispatchCommand(INSERT_TABLE_COMMAND, {
    columns: String(cols),
    rows: String(rows),
    includeHeaders: true,
  });
}

export function wrapTableInSelection(editor, mode) {
  editor.update(() => {
    const table = $getTableNodeInSelection();
    if (table) {
      $wrapTableNode(table, mode);
      return;
    }
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    const lineNode = $findMatchingParent(
      selection.anchor.getNode(),
      $isTemplateApprovalLineNode,
    );
    if (lineNode) {
      $wrapTemplateApprovalLineNode(lineNode, mode || 'block');
    }
  });
}

export function unwrapTableInSelection(editor) {
  editor.update(() => {
    const table = $getTableNodeInSelection();
    if (table) {
      $unwrapTableNode(table);
    }
  });
}

export default function TableLayoutPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    if (!editor.hasNodes([TableWrapNode, TableFlexRowNode])) {
      throw new Error(
        'TableLayoutPlugin: TableWrapNode or TableFlexRowNode not registered'
      );
    }

    return mergeRegister(
      editor.registerUpdateListener(() => {
        if (!pendingInsertTableWrap) return;

        const { wrapMode } = pendingInsertTableWrap;
        let shouldWrap = false;
        editor.getEditorState().read(
          () => {
            const table = $getTableNodeInSelection();
            if (table && !$getTableWrapForTable(table)) {
              shouldWrap = true;
            }
          },
          { editor }
        );

        if (!shouldWrap) {
          pendingInsertTableWrapTicks += 1;
          if (pendingInsertTableWrapTicks > 10) {
            pendingInsertTableWrap = null;
            pendingInsertTableWrapTicks = 0;
          }
          return;
        }

        pendingInsertTableWrap = null;
        pendingInsertTableWrapTicks = 0;
        editor.update(() => {
          const table = $getTableNodeInSelection();
          if (table) {
            $wrapTableNode(table, wrapMode);
          }
        });
      }),
      editor.registerCommand(
        INSERT_TABLE_COMMAND,
        () => {
          if (!pendingInsertTableWrap) {
            return false;
          }
          return false;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        WRAP_TABLE_COMMAND,
        (mode) => {
          wrapTableInSelection(editor, mode || 'block');
          return true;
        },
        COMMAND_PRIORITY_EDITOR
      ),
      editor.registerCommand(
        UNWRAP_TABLE_COMMAND,
        () => {
          unwrapTableInSelection(editor);
          return true;
        },
        COMMAND_PRIORITY_EDITOR
      ),
      editor.registerNodeTransform(TableWrapNode, (node) => {
        if (isApplyingTemplateFieldMetaUpdate()) {
          return;
        }
        if (!$assertTableWrapHasTable(node)) {
          return;
        }
        if (node.getMode() === 'inline') {
          $groupInlineTableWrap(node);
        }
      }),
      editor.registerNodeTransform(TableFlexRowNode, (node) => {
        if (isApplyingTemplateFieldMetaUpdate()) {
          return;
        }
        $assertTableFlexRowStructure(node);
      })
    );
  }, [editor]);

  return null;
}
