/**
 * design 모드 — 드롭박스·체크박스·단일선택 필드 클릭 선택 (레거시 HTML 폴백)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getNearestNodeFromDOMNode } from 'lexical';
import { useEffect, useRef } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';
import {
  $findSelectableTemplateFieldByFieldId,
  $readSelectableTemplateField,
} from '../utils/TemplateFieldUpdate';
import { isApprovalLineResizeInteraction } from '../utils/TemplateApprovalLineSizes';

const FIELD_HOST_SELECTOR = [
  '.pol-template-checkbox-field-host',
  '.pol-template-radio-field-host',
  '.pol-template-input-field-host',
  '.pol-template-approval-line-field-host',
  '[data-template-field-type="checkbox"]',
  '[data-template-field-type="radio"]',
  '[data-template-field-type="dropdown"]',
  '[data-template-field-type="approvalLine"]',
  '.pol-template-approval-line-table',
].join(', ');

export default function TemplateFieldSelectPlugin({ onTemplateFieldSelect }) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const callbackRef = useRef(onTemplateFieldSelect);

  useEffect(() => {
    callbackRef.current = onTemplateFieldSelect;
  }, [onTemplateFieldSelect]);

  useEffect(() => {
    if (isDraft || !callbackRef.current) {
      return undefined;
    }

    const resolveFieldMeta = (host) => {
      let meta = null;

      editor.getEditorState().read(() => {
        const node = $getNearestNodeFromDOMNode(host);
        if (node) {
          meta = $readSelectableTemplateField(node);
          return;
        }

        const fieldId = host.getAttribute('data-template-field-id');
        if (fieldId) {
          meta = $findSelectableTemplateFieldByFieldId(editor, fieldId);
        }
      });

      return meta;
    };

    const onPointerDown = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }

      if (
        target.closest('.TableCellResizer__resizer') ||
        target.closest('.pol-template-approval-line-resize-corner') ||
        target.closest('.pol-lex-table-block-control')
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

      const host = target.closest(FIELD_HOST_SELECTOR);
      if (!host) {
        callbackRef.current?.(null);
        return;
      }

      const meta = resolveFieldMeta(host);
      if (!meta) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      callbackRef.current?.(meta);
    };

    const unregisterRoot = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }

      rootElement.addEventListener('pointerdown', onPointerDown, true);
      return () => {
        rootElement.removeEventListener('pointerdown', onPointerDown, true);
      };
    });

    return () => {
      unregisterRoot();
    };
  }, [editor, isDraft]);

  return null;
}
