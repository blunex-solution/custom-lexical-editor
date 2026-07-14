import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect, useRef } from 'react';

import { isEditorComposing } from '../utils/EditorComposition';
import { getPageDimensionsMm } from '../utils/PageLayoutConfig';

function mmToPx(mm) {
  return (mm * 96) / 25.4;
}

const MIN_SCALE = 0.32;

/**
 * 용지 미리보기를 패널 높이에 맞춰 축소 — 세로 스크롤 없이 한눈에 보기
 */
export default function PageFitPlugin({
  containerRef,
  pageSizeId,
  orientation,
}) {
  const [editor] = useLexicalComposerContext();
  const frameRef = useRef(0);

  useEffect(() => {
    const container = containerRef?.current;
    if (!container || pageSizeId === 'pageless') {
      return undefined;
    }

    const applyFit = () => {
      const dims = getPageDimensionsMm(pageSizeId, orientation);
      if (!dims.widthMm || !dims.heightMm) {
        return;
      }

      const host = container.querySelector('.pol-lex-page-fit-host');
      const canvas = container.querySelector('.pol-lex-page-canvas');
      if (!host || !canvas) {
        return;
      }

      if (
        container.closest('.approval-form-editor-page') ||
        container.closest('.draft-document-canvas') ||
        container.closest('.approval-form-preview-modal')
      ) {
        container.style.setProperty('--pol-page-fit-scale', '1');
        host.style.width = '';
        host.style.height = '';
        return;
      }

      const padX = 12;
      const padY = 8;
      const availW = Math.max(container.clientWidth - padX * 2, 100);
      const availH = Math.max(container.clientHeight - padY * 2, 100);

      const pageW = mmToPx(dims.widthMm);
      const pageH = Math.max(canvas.scrollHeight, mmToPx(dims.heightMm));
      const scale = Math.min(1, availW / pageW, availH / pageH);
      const clamped = Math.max(MIN_SCALE, scale);

      // zoom/scale 은 contenteditable 클릭 좌표·포털 UI와 어긋남 → 스크롤로 전체 용지 표시
      container.style.setProperty('--pol-page-fit-scale', '1');
      host.style.width = '';
      host.style.height = '';
      container.style.overflow = 'auto';
    };

    const schedule = () => {
      if (isEditorComposing(editor)) return;
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = 0;
        if (isEditorComposing(editor)) return;
        applyFit();
      });
    };

    const ro = new ResizeObserver(schedule);
    ro.observe(container);
    const canvas = container.querySelector('.pol-lex-page-canvas');
    if (canvas) {
      ro.observe(canvas);
    }

    const unregisterUpdate = editor.registerUpdateListener(() => {
      schedule();
    });

    schedule();

    return () => {
      ro.disconnect();
      unregisterUpdate();
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [containerRef, pageSizeId, orientation, editor]);

  return null;
}
