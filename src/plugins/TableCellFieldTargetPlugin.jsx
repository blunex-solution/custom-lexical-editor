/**
 * 양식 편집 — 표 셀·결재란 표 셀 선택 시 필드 삽입 대상 기억
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getNearestNodeFromDOMNode } from 'lexical';
import { $isTableCellNode } from '@lexical/table';
import { useEffect, useRef } from 'react';

import {
  APPROVAL_LINE_EMBED_ACTIVE_CLASS,
  resolveApprovalLineCellSlot,
  setLastApprovalLineEmbedTarget,
} from '../utils/ApprovalLineEmbeddedField';
import { usePolDraftMode } from '../context/EditorModeContext';
import {
  $focusTableCellForFieldInsert,
  resolveDesignTableCellDom,
  setLastDesignTableCellKey,
} from '../utils/TemplateFieldInsert';

const ACTIVE_CELL_CLASS = 'pol-lex-table-cell--field-insert-active';

export default function TableCellFieldTargetPlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const activeCellDomRef = useRef(null);
  const activeApprovalCellDomRef = useRef(null);

  useEffect(() => {
    if (isDraft) {
      return undefined;
    }

    const clearActiveCellDom = () => {
      if (activeCellDomRef.current) {
        activeCellDomRef.current.classList.remove(ACTIVE_CELL_CLASS);
        activeCellDomRef.current = null;
      }
      setLastDesignTableCellKey(null);
    };

    const clearActiveApprovalCellDom = () => {
      if (activeApprovalCellDomRef.current) {
        activeApprovalCellDomRef.current.classList.remove(APPROVAL_LINE_EMBED_ACTIVE_CLASS);
        activeApprovalCellDomRef.current = null;
      }
      setLastApprovalLineEmbedTarget(null);
    };

    const clearAllTargets = () => {
      clearActiveCellDom();
      clearActiveApprovalCellDom();
    };

    const activateCellDom = (cellDom) => {
      clearActiveApprovalCellDom();
      if (activeCellDomRef.current === cellDom) {
        return;
      }
      if (activeCellDomRef.current) {
        activeCellDomRef.current.classList.remove(ACTIVE_CELL_CLASS);
      }
      activeCellDomRef.current = cellDom;
      cellDom.classList.add(ACTIVE_CELL_CLASS);
    };

    const activateApprovalCellDom = (cellDom, slotTarget) => {
      clearActiveCellDom();
      if (activeApprovalCellDomRef.current === cellDom) {
        setLastApprovalLineEmbedTarget(slotTarget);
        return;
      }
      if (activeApprovalCellDomRef.current) {
        activeApprovalCellDomRef.current.classList.remove(APPROVAL_LINE_EMBED_ACTIVE_CLASS);
      }
      activeApprovalCellDomRef.current = cellDom;
      cellDom.classList.add(APPROVAL_LINE_EMBED_ACTIVE_CLASS);
      setLastApprovalLineEmbedTarget(slotTarget);
    };

    const syncCellFromEvent = (event) => {
      if (!(event.target instanceof Element)) {
        clearAllTargets();
        return;
      }
      if (
        event.target.closest(
          '.approval-form-field-palette, .approval-form-field-property-panel, .approval-form-approval-line-panel',
        )
      ) {
        return;
      }

      // 인라인 이미지 선택/리사이즈를 셀 포커스가 가로채지 않도록
      if (
        event.target.closest(
          '.pol-lex-inline-image-wrap, .pol-lex-image-resizer, .pol-lex-inline-image-align-bar, .pol-lex-inline-image-drag-handle',
        )
      ) {
        return;
      }

      const approvalSlot = resolveApprovalLineCellSlot(event.target);
      if (approvalSlot) {
        const approvalCell = event.target.closest('.pol-template-approval-line-table td');
        if (approvalCell instanceof HTMLTableCellElement) {
          activateApprovalCellDom(approvalCell, approvalSlot);
        }
        return;
      }

      const cellDom = resolveDesignTableCellDom(event.target);
      if (!cellDom) {
        clearAllTargets();
        return;
      }

      activateCellDom(cellDom);
      editor.update(() => {
        const cellNode = $getNearestNodeFromDOMNode(cellDom);
        if (!$isTableCellNode(cellNode)) {
          return;
        }
        setLastDesignTableCellKey(cellNode.getKey());
        $focusTableCellForFieldInsert(cellNode);
      });
    };

    const unregisterRoot = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        clearAllTargets();
        return undefined;
      }

      rootElement.addEventListener('pointerdown', syncCellFromEvent, true);
      rootElement.addEventListener('focusin', syncCellFromEvent, true);
      return () => {
        rootElement.removeEventListener('pointerdown', syncCellFromEvent, true);
        rootElement.removeEventListener('focusin', syncCellFromEvent, true);
      };
    });

    return () => {
      unregisterRoot();
      clearAllTargets();
    };
  }, [editor, isDraft]);

  return null;
}
