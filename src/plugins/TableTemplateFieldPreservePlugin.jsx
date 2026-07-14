import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getTableCellNodeFromLexicalNode } from '@lexical/table';
import { $getNodeByKey } from 'lexical';
import { useEffect } from 'react';

import { isHydratingFromSaved } from '../utils/EditorBootstrap';
import { schedulePreserveTableSizesForNodeKey } from '../utils/TableTemplateFieldPreserve';
import { TemplateAutoFieldNode } from '../nodes/TemplateAutoFieldNode';
import { TemplateCheckboxFieldNode } from '../nodes/TemplateCheckboxFieldNode';
import { TemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';
import { TemplateRadioFieldNode } from '../nodes/TemplateRadioFieldNode';

const TEMPLATE_FIELD_NODE_TYPES = [
  TemplateInputFieldNode,
  TemplateAutoFieldNode,
  TemplateCheckboxFieldNode,
  TemplateRadioFieldNode,
];

/** 표 셀에 기본/자동 항목이 들어온 뒤 열·행 크기가 풀리지 않도록 유지 */
export default function TableTemplateFieldPreservePlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    const unregisters = TEMPLATE_FIELD_NODE_TYPES.map((nodeType) =>
      editor.registerMutationListener(nodeType, (mutations) => {
        if (isHydratingFromSaved()) {
          return;
        }

        for (const [nodeKey, mutation] of mutations) {
          if (mutation !== 'created') {
            continue;
          }

          let inTableCell = false;
          editor.getEditorState().read(() => {
            const node = $getNodeByKey(nodeKey);
            if (node) {
              inTableCell = Boolean($getTableCellNodeFromLexicalNode(node));
            }
          });

          if (inTableCell) {
            schedulePreserveTableSizesForNodeKey(editor, nodeKey);
          }
        }
      }),
    );

    return () => {
      unregisters.forEach((unregister) => unregister());
    };
  }, [editor]);

  return null;
}
