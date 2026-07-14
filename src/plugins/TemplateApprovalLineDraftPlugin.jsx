/**
 * 기안 모드 — 레거시 HTML 결재선(React DecoratorNode 외) 보조 hydrate
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect, useRef } from 'react';

import { applyCellDiagonalToElement } from '../utils/TableCellDiagonal';
import { usePolDraftMode, usePolEditorMode } from '../context/EditorModeContext';

function hydrateLegacyApprovalLineTables(root, steps, showSignName) {
  root
    .querySelectorAll('[data-template-field-type="approvalLine"]')
    .forEach((table) => {
      if (!(table instanceof HTMLTableElement)) {
        return;
      }
      if (table.hasAttribute('data-template-approval-line-node-key')) {
        return;
      }

      const signCells = table.querySelectorAll('.pol-template-approval-line-sign');
      if (signCells.length) {
        signCells.forEach((cell, index) => {
          const step = steps[index];
          const skipped = Boolean(step?.skipped);
          cell.textContent = skipped || !showSignName
            ? ''
            : step?.name?.split(' ')[0] || step?.name || '';
          cell.style.textAlign = 'center';
          cell.style.verticalAlign = 'middle';
          cell.classList.toggle('is-skipped', skipped);
          applyCellDiagonalToElement(cell, skipped);
        });
        return;
      }

      const dataRow = table.rows[1];
      if (!dataRow) {
        return;
      }

      Array.from(dataRow.cells)
        .slice(1)
        .forEach((cell, index) => {
          const step = steps[index];
          const skipped = Boolean(step?.skipped);
          cell.textContent = skipped || !showSignName
            ? ''
            : step?.name?.split(' ')[0] || step?.name || '';
          cell.style.textAlign = 'center';
          cell.style.verticalAlign = 'middle';
        });
    });
}

export default function TemplateApprovalLineDraftPlugin({
  approvalSteps = [],
}) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const isWriteDraft = usePolEditorMode() === 'draft';
  const showSignName = !isWriteDraft;
  const stepsRef = useRef(approvalSteps);
  const showSignNameRef = useRef(showSignName);

  useEffect(() => {
    stepsRef.current = approvalSteps;
    showSignNameRef.current = showSignName;
  }, [approvalSteps, showSignName]);

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }

    const hydrate = () => {
      const root = editor.getRootElement();
      if (!root) {
        return;
      }
      hydrateLegacyApprovalLineTables(
        root,
        stepsRef.current || [],
        showSignNameRef.current,
      );
    };

    hydrate();

    return editor.registerUpdateListener(() => {
      requestAnimationFrame(hydrate);
    });
  }, [editor, isDraft]);

  useEffect(() => {
    if (!isDraft) {
      return undefined;
    }
    const root = editor.getRootElement();
    if (!root) {
      return undefined;
    }

    const observer = new MutationObserver(() => {
      requestAnimationFrame(() => {
        hydrateLegacyApprovalLineTables(
          root,
          stepsRef.current || [],
          showSignNameRef.current,
        );
      });
    });

    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [editor, isDraft, approvalSteps]);

  return null;
}
