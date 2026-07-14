/**
 * A4 용지 기준 — 내용이 한 장을 넘으면 다음 쪽 구분선·쪽 번호 표시 (한글 편집기 스타일)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect, useState } from 'react';

import {
  isEditorComposing,
  onEditorCompositionEnd,
} from '../utils/EditorComposition';
import { shouldDeferEditorHeavyWork } from '../utils/EditorInteractionGuard';
import {
  isEditorUserScrolling,
  onEditorScrollEnd,
} from '../utils/EditorScrollGuard';
import { isTemplateFieldMetaUpdate } from '../utils/TemplateFieldUpdate';
import { getA4PageHeightPx, MAX_PAGE_COUNT } from '../utils/PageLayoutConfig';

/**
 * @param {{ canvasRef: import('react').RefObject<HTMLElement|null> }} props
 */
export default function PageBreakGuidePlugin({ canvasRef }) {
  const [editor] = useLexicalComposerContext();
  const [guides, setGuides] = useState([]);

  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas) {
      return undefined;
    }

    const pageHeightPx = getA4PageHeightPx();
    const MEASURE_THROTTLE_MS = 150;

    let pendingMeasure = false;
    let lastMeasureAt = 0;
    let throttleTimer = 0;

    const measure = () => {
      if (isEditorComposing(editor)) {
        pendingMeasure = true;
        return;
      }
      if (shouldDeferEditorHeavyWork(editor)) {
        pendingMeasure = true;
        return;
      }
      pendingMeasure = false;
      lastMeasureAt = Date.now();

      const editable = canvas.querySelector('.pol-lexical-content-editable');
      if (!editable) {
        return;
      }

      const contentHeight = Math.max(editable.scrollHeight, pageHeightPx);
      const rawPageCount = Math.ceil(contentHeight / pageHeightPx);
      const pageCount = Math.min(
        MAX_PAGE_COUNT,
        Math.max(1, rawPageCount),
      );
      const canvasHeight = pageCount * pageHeightPx;
      const exceedsLimit = rawPageCount > MAX_PAGE_COUNT;

      canvas.style.setProperty('--pol-page-height-px', String(pageHeightPx));
      canvas.style.setProperty('--pol-page-canvas-height', `${canvasHeight}px`);
      canvas.style.setProperty('--pol-page-count', String(pageCount));
      canvas.classList.add('pol-lex-page-canvas--paginated');
      canvas.classList.toggle('pol-lex-page-canvas--page-limit', exceedsLimit);

      const nextGuides = [];
      for (let i = 1; i < pageCount; i += 1) {
        nextGuides.push({
          key: `page-break-${i}`,
          topPx: i * pageHeightPx,
          pageLabel: `${i + 1}쪽`,
        });
      }
      setGuides((prev) => {
        if (
          prev.length === nextGuides.length &&
          prev.every(
            (guide, index) =>
              guide.topPx === nextGuides[index]?.topPx &&
              guide.pageLabel === nextGuides[index]?.pageLabel,
          )
        ) {
          return prev;
        }
        return nextGuides;
      });
    };

    let frame = 0;
    const schedule = () => {
      if (isEditorComposing(editor)) {
        pendingMeasure = true;
        return;
      }
      if (isEditorUserScrolling(editor)) {
        pendingMeasure = true;
        return;
      }
      if (shouldDeferEditorHeavyWork(editor)) {
        pendingMeasure = true;
        return;
      }
      if (frame) {
        cancelAnimationFrame(frame);
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        const elapsed = Date.now() - lastMeasureAt;
        if (elapsed < MEASURE_THROTTLE_MS) {
          pendingMeasure = true;
          if (throttleTimer) {
            clearTimeout(throttleTimer);
          }
          throttleTimer = window.setTimeout(() => {
            throttleTimer = 0;
            schedule();
          }, MEASURE_THROTTLE_MS - elapsed);
          return;
        }
        measure();
      });
    };

    const unregisterCompositionEnd = onEditorCompositionEnd(editor, () => {
      if (pendingMeasure) {
        schedule();
      }
    });

    const unregisterScrollEnd = onEditorScrollEnd(editor, () => {
      if (pendingMeasure) {
        schedule();
      }
    });

    const ro = new ResizeObserver(schedule);
    ro.observe(canvas);
    const editable = canvas.querySelector('.pol-lexical-content-editable');
    if (editable) {
      ro.observe(editable);
    }

    const unregister = editor.registerUpdateListener((payload) => {
      if (isEditorComposing(editor)) return;
      if (isTemplateFieldMetaUpdate(payload)) return;
      schedule();
    });

    schedule();

    return () => {
      unregisterCompositionEnd();
      unregisterScrollEnd();
      ro.disconnect();
      unregister();
      if (frame) {
        cancelAnimationFrame(frame);
      }
      if (throttleTimer) {
        clearTimeout(throttleTimer);
        throttleTimer = 0;
      }
    };
  }, [canvasRef, editor]);

  if (!guides.length) {
    return null;
  }

  /* 가로 전체 띠가 본문 세로 클릭을 가로막지 않도록 — 쪽 라벨만 표시 */
  return (
    <div className="pol-lex-page-break-guides" aria-hidden>
      {guides.map((g) => (
        <span
          key={g.key}
          className="pol-lex-page-break__label pol-lex-page-break__label--only"
          style={{ top: `${g.topPx}px` }}
        >
          {g.pageLabel}
        </span>
      ))}
    </div>
  );
}
