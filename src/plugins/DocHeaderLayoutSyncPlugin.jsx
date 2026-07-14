/**
 * 문서정보 표 + 결재선(doc-header) — 기안 화면에서 좌·우 표 높이 맞춤
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { isEditorComposing } from '../utils/EditorComposition';
import { usePolEditorMode } from '../context/EditorModeContext';

function parsePx(value) {
  const parsed = parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function syncDocHeaderPairHeights(rowEl) {
  const wraps = rowEl.querySelectorAll(':scope > .pol-lex-table-wrap');
  if (wraps.length < 2) {
    return;
  }

  const metaTable = wraps[0].querySelector('table.pol-lex-table');
  const approvalTable = wraps[1].querySelector('table.pol-template-approval-line-table');
  if (!(metaTable instanceof HTMLTableElement) || !(approvalTable instanceof HTMLTableElement)) {
    return;
  }

  const metaHeight = Math.round(metaTable.getBoundingClientRect().height);
  const approvalHeight = Math.round(approvalTable.getBoundingClientRect().height);
  const delta = metaHeight - approvalHeight;
  if (Math.abs(delta) <= 1) {
    return;
  }

  const extraRows = approvalTable.querySelectorAll('.pol-template-approval-line-extra-row');
  if (!extraRows.length) {
    return;
  }

  const baseExtraRowHeight = parsePx(
    approvalTable.getAttribute('data-approval-line-extra-row-height'),
  );
  const share = Math.max(1, Math.round(delta / extraRows.length));

  extraRows.forEach((row) => {
    const rowEl = /** @type {HTMLTableRowElement} */ (row);
    const measured = Math.round(rowEl.getBoundingClientRect().height);
    const base = baseExtraRowHeight || measured;
    const nextHeight = Math.max(base, measured + share);
    rowEl.querySelectorAll('td').forEach((cell) => {
      if (cell instanceof HTMLTableCellElement) {
        cell.style.height = `${nextHeight}px`;
        cell.style.minHeight = `${nextHeight}px`;
      }
    });
  });
}

function syncAllDocHeaderPairs(root) {
  root
    .querySelectorAll('.pol-lex-table-flex-row--doc-header')
    .forEach((row) => {
      if (row instanceof HTMLElement) {
        syncDocHeaderPairHeights(row);
      }
    });
}

export default function DocHeaderLayoutSyncPlugin() {
  const [editor] = useLexicalComposerContext();
  const isWriteDraft = usePolEditorMode() === 'draft';

  useEffect(() => {
    if (!isWriteDraft) {
      return undefined;
    }

    let frame = 0;
    const schedule = () => {
      if (isEditorComposing(editor)) {
        return;
      }
      if (frame) {
        cancelAnimationFrame(frame);
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        const root = editor.getRootElement();
        if (root) {
          syncAllDocHeaderPairs(root);
        }
      });
    };

    schedule();

    const unregisterUpdate = editor.registerUpdateListener(() => {
      schedule();
    });

    const root = editor.getRootElement();
    const observer = root
      ? new ResizeObserver(() => {
          schedule();
        })
      : null;
    if (root && observer) {
      observer.observe(root);
    }

    return () => {
      unregisterUpdate();
      observer?.disconnect();
      if (frame) {
        cancelAnimationFrame(frame);
      }
    };
  }, [editor, isWriteDraft]);

  return null;
}
