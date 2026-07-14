import { createContext, useCallback, useContext } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getNodeByKey } from 'lexical';

import { usePolDraftMode } from './EditorModeContext';
import { $readSelectableTemplateField } from '../utils/TemplateFieldUpdate';
import { isApprovalLineResizeInteraction } from '../utils/TemplateApprovalLineSizes';

/** @typedef {{ selectedNodeKey: string | null, onSelectTemplateField: ((meta: object | null) => void) | null }} TemplateFieldSelectContextValue */

export const TemplateFieldSelectContext = createContext(
  /** @type {TemplateFieldSelectContextValue} */ ({
    selectedNodeKey: null,
    onSelectTemplateField: null,
  }),
);

export function usePolTemplateFieldSelect() {
  return useContext(TemplateFieldSelectContext);
}

export function usePolSelectedTemplateFieldKey() {
  return useContext(TemplateFieldSelectContext).selectedNodeKey;
}

/** design 모드 — 선택형 필드 클릭 시 속성 패널 연동 */
export function usePolDesignTemplateFieldSelect(nodeKey) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const { onSelectTemplateField } = usePolTemplateFieldSelect();

  return useCallback(
    (event) => {
      if (isDraft || !onSelectTemplateField) {
        return;
      }

      const target = event.target;
      if (target instanceof Element) {
        if (
          target.closest('.TableCellResizer__resizer') ||
          target.closest('.pol-template-approval-line-resize-corner')
        ) {
          return;
        }
        const approvalTable = target.closest('.pol-template-approval-line-table');
        if (approvalTable instanceof HTMLTableElement) {
          const approvalCell = target.closest('.pol-template-approval-line-table td');
          if (
            isApprovalLineResizeInteraction(
              approvalTable,
              approvalCell instanceof HTMLTableCellElement ? approvalCell : null,
              event.clientX,
              event.clientY,
            )
          ) {
            return;
          }
        }
      }

      event.preventDefault();
      event.stopPropagation();

      editor.getEditorState().read(() => {
        const node = $getNodeByKey(nodeKey);
        if (!node) {
          return;
        }
        const meta = $readSelectableTemplateField(node);
        if (meta) {
          onSelectTemplateField(meta);
        }
      });
    },
    [editor, isDraft, nodeKey, onSelectTemplateField],
  );
}
