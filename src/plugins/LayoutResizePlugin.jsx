/**
 * 2열 레이아웃(결재란 글+표 등) — 열 경계 드래그로 글/결재 영역 너비 조절
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import { mergeRegister } from '@lexical/utils';
import { useEffect, useRef } from 'react';

import { getPageFitScale } from '../utils/EditorPortalUtils';
import { getActiveDragBlockKey } from './TableBlockDragPlugin';
import { isEditorComposing } from '../utils/EditorComposition';
import { pauseEditorHeavyWork } from '../utils/EditorInteractionGuard';
import { isApplyingTemplateFieldMetaUpdate } from '../utils/TemplateFieldUpdate';
import {
  getMetaApprovalSplitCells,
  isMetaApprovalSplitTable,
  META_APPROVAL_SPLIT_KIND,
} from '../utils/LayoutBlockUtils';
import {
  applySplitRatioToDom,
  commitSplitRatio,
  ratioFromPointerOnTarget,
} from '../utils/LayoutSplitActions';
import {
  applyLayoutSplitToElement,
  normalizeLayoutTemplate,
  ratioFromTemplate,
} from '../utils/LayoutResizeUtils';

const HANDLE_CLASS = 'pol-lex-layout-resize-gutter';
const HANDLE_INJECTED_CLASS = 'pol-lex-layout-resize-gutter--injected';
const GUTTER_WIDTH = 14;

/** @type {WeakMap<HTMLElement, { handleEl: HTMLElement, containerEl: HTMLElement }>} */
const handleRegistry = new WeakMap();
/** @type {WeakMap<HTMLElement, ResizeObserver>} */
const containerObserverRegistry = new WeakMap();
/** @type {WeakMap<HTMLElement, ReturnType<typeof setTimeout>>} */
const containerResizeTimers = new WeakMap();

/** @returns {{ first: Element, second: Element } | null} */
function getSplitColumnPair(targetEl) {
  if (isMetaApprovalSplitTable(targetEl)) {
    const cells = getMetaApprovalSplitCells(targetEl);
    if (!cells) return null;
    return { first: cells[0], second: cells[1] };
  }

  const items = targetEl.querySelectorAll('[data-lexical-layout-item="true"]');
  if (items.length !== 2) return null;
  return { first: items[0], second: items[1] };
}

function isStackedTwoColumnPair(firstEl, secondEl) {
  const firstRect = firstEl.getBoundingClientRect();
  const secondRect = secondEl.getBoundingClientRect();
  return secondRect.top > firstRect.bottom - 4 && secondRect.left < firstRect.right;
}

function isStackedTwoColumnLayout(containerEl) {
  const pair = getSplitColumnPair(containerEl);
  if (!pair) return false;
  return isStackedTwoColumnPair(pair.first, pair.second);
}

function repairStackedLayout(containerEl) {
  if (isMetaApprovalSplitTable(containerEl)) return;
  if (!isStackedTwoColumnLayout(containerEl)) return;
  const splitAttr = containerEl.getAttribute('data-layout-split');
  const stored =
    containerEl.getAttribute('data-template-columns') ||
    containerEl.style.gridTemplateColumns;
  if (splitAttr) {
    applyLayoutSplitToElement(containerEl, parseFloat(splitAttr));
  } else {
    const template = normalizeLayoutTemplate(stored || 'minmax(0, 2fr) minmax(0, 1fr)');
    containerEl.style.gridTemplateColumns = template;
    containerEl.setAttribute('data-template-columns', template);
    containerEl.setAttribute(
      'data-layout-split',
      String(ratioFromTemplate(template))
    );
  }
  void containerEl.offsetHeight;
}

function findHandleHost(containerEl, pageCanvasRef) {
  if (pageCanvasRef?.current) {
    return pageCanvasRef.current;
  }
  return (
    containerEl.closest('.pol-lex-page-canvas') ||
    containerEl.closest('.pol-lexical-inner') ||
    containerEl.parentElement
  );
}

function positionHandle(containerEl, handleEl, pageCanvasRef) {
  const pair = getSplitColumnPair(containerEl);
  if (!pair) {
    handleEl.style.display = 'none';
    return;
  }

  repairStackedLayout(containerEl);

  const firstRect = pair.first.getBoundingClientRect();
  const secondRect = pair.second.getBoundingClientRect();

  if (isStackedTwoColumnPair(pair.first, pair.second)) {
    handleEl.style.display = 'none';
    return;
  }

  const host = findHandleHost(containerEl, pageCanvasRef);
  if (!host) {
    handleEl.style.display = 'none';
    return;
  }

  const hostRect = host.getBoundingClientRect();
  const scale = getPageFitScale(host);
  const splitX = (firstRect.right + secondRect.left) / 2;
  const top = Math.min(firstRect.top, secondRect.top);
  const bottom = Math.max(firstRect.bottom, secondRect.bottom);

  if (host.style.position !== 'relative' && getComputedStyle(host).position === 'static') {
    host.style.position = 'relative';
  }

  handleEl.style.display = 'block';
  handleEl.style.position = 'absolute';
  handleEl.style.left = `${(splitX - hostRect.left) / scale + host.scrollLeft / scale}px`;
  handleEl.style.top = `${(top - hostRect.top) / scale + host.scrollTop / scale}px`;
  handleEl.style.height = `${Math.max((bottom - top) / scale, 48)}px`;
  handleEl.style.width = `${GUTTER_WIDTH}px`;
}

function removeHandle(containerEl) {
  const entry = handleRegistry.get(containerEl);
  if (entry) {
    entry.handleEl.remove();
    handleRegistry.delete(containerEl);
  }
  const ro = containerObserverRegistry.get(containerEl);
  if (ro) {
    ro.disconnect();
    containerObserverRegistry.delete(containerEl);
  }
}

function ensureContainerObserver(containerEl, handleEl, pageCanvasRef, dragRef) {
  if (containerObserverRegistry.has(containerEl)) return;

  const ro = new ResizeObserver(() => {
    if (dragRef.current === containerEl) return;
    if (containerResizeTimers.has(containerEl)) {
      clearTimeout(containerResizeTimers.get(containerEl));
    }
    containerResizeTimers.set(
      containerEl,
      setTimeout(() => {
        containerResizeTimers.delete(containerEl);
        if (dragRef.current === containerEl) return;
        const split = containerEl.getAttribute('data-layout-split');
        if (split) {
          applySplitRatioToDom(containerEl, parseFloat(split));
        }
        positionHandle(containerEl, handleEl, pageCanvasRef);
      }, 48),
    );
  });
  ro.observe(containerEl);
  containerObserverRegistry.set(containerEl, ro);
}

function bindHandle(containerEl, handleEl, editor, dragRef, pageCanvasRef) {
  const onPointerDown = (event) => {
    event.preventDefault();
    event.stopPropagation();

    const pointerId = event.pointerId;
    handleEl.setPointerCapture(pointerId);
    handleEl.classList.add('is-dragging');
    containerEl.classList.add('pol-lex-layout-container--resizing');
    dragRef.current = containerEl;
    const resumeHeavyWork = pauseEditorHeavyWork(editor);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    let moveRaf = 0;
    const onPointerMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      moveEvent.preventDefault();
      moveEvent.stopPropagation();
      cancelAnimationFrame(moveRaf);
      moveRaf = requestAnimationFrame(() => {
        applySplitRatioToDom(
          containerEl,
          ratioFromPointerOnTarget(containerEl, moveEvent.clientX),
        );
        positionHandle(containerEl, handleEl, pageCanvasRef);
      });
    };

    const onPointerUp = (upEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      handleEl.releasePointerCapture(pointerId);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerUp);

      cancelAnimationFrame(moveRaf);
      commitSplitRatio(
        editor,
        containerEl,
        ratioFromPointerOnTarget(containerEl, upEvent.clientX),
      );

      handleEl.classList.remove('is-dragging');
      containerEl.classList.remove('pol-lex-layout-container--resizing');
      dragRef.current = null;
      resumeHeavyWork();
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      positionHandle(containerEl, handleEl, pageCanvasRef);
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
  };

  handleEl.onpointerdown = onPointerDown;
}

function ensureHandle(containerEl, editor, dragRef, pageCanvasRef) {
  let entry = handleRegistry.get(containerEl);
  if (entry?.handleEl.isConnected) {
    return entry.handleEl;
  }

  if (entry) {
    handleRegistry.delete(containerEl);
  }

  const host = findHandleHost(containerEl, pageCanvasRef);
  if (!host) return null;

  const handleEl = document.createElement('div');
  handleEl.className = `${HANDLE_CLASS} ${HANDLE_INJECTED_CLASS}`;
  handleEl.setAttribute('role', 'separator');
  handleEl.setAttribute('aria-orientation', 'vertical');
  handleEl.setAttribute('aria-label', '글·결재 영역 너비 조절');
  handleEl.title = '드래그하여 글·결재 영역 너비 조절';
  handleEl.dataset.layoutResizeFor = 'true';

  bindHandle(containerEl, handleEl, editor, dragRef, pageCanvasRef);
  host.appendChild(handleEl);
  handleRegistry.set(containerEl, { handleEl, containerEl });
  return handleEl;
}

function registerSplitTarget(targetEl, active, editor, dragRef, pageCanvasRef) {
  if (!getSplitColumnPair(targetEl)) {
    return;
  }

  active.add(targetEl);
  const handleEl = ensureHandle(targetEl, editor, dragRef, pageCanvasRef);
  if (!handleEl) return;

  ensureContainerObserver(targetEl, handleEl, pageCanvasRef, dragRef);

  if (dragRef.current !== targetEl) {
    const split = targetEl.getAttribute('data-layout-split');
    if (split) {
      applySplitRatioToDom(targetEl, parseFloat(split));
    }
    positionHandle(targetEl, handleEl, pageCanvasRef);
  }
}

function syncHandles(rootEl, editor, dragRef, pageCanvasRef) {
  if (!rootEl) return;

  const active = new Set();

  rootEl
    .querySelectorAll('[data-lexical-layout-container="true"]')
    .forEach((containerEl) => {
      registerSplitTarget(containerEl, active, editor, dragRef, pageCanvasRef);
    });

  rootEl
    .querySelectorAll(`table[data-form-snippet="${META_APPROVAL_SPLIT_KIND}"]`)
    .forEach((tableEl) => {
      registerSplitTarget(tableEl, active, editor, dragRef, pageCanvasRef);
    });

  rootEl
    .querySelectorAll(
      `[data-lexical-layout-container="true"], table[data-form-snippet="${META_APPROVAL_SPLIT_KIND}"]`,
    )
    .forEach((targetEl) => {
      if (!active.has(targetEl)) {
        removeHandle(targetEl);
      }
    });
}

function repositionAllHandles(rootEl, dragRef, pageCanvasRef) {
  if (!rootEl) return;
  rootEl
    .querySelectorAll(
      `[data-lexical-layout-container="true"], table[data-form-snippet="${META_APPROVAL_SPLIT_KIND}"]`,
    )
    .forEach((targetEl) => {
      if (dragRef.current === targetEl) return;
      const entry = handleRegistry.get(targetEl);
      if (entry?.handleEl.isConnected) {
        positionHandle(targetEl, entry.handleEl, pageCanvasRef);
      }
    });
}

export default function LayoutResizePlugin({ pageCanvasRef }) {
  const [editor] = useLexicalComposerContext();
  const editable = useLexicalEditable();
  const dragRef = useRef(null);
  const rafRef = useRef(0);

  useEffect(() => {
    if (!editable) return undefined;

    const scheduleSync = () => {
      if (getActiveDragBlockKey()) return;
      if (isEditorComposing(editor)) return;
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        if (isEditorComposing(editor)) return;
        syncHandles(editor.getRootElement(), editor, dragRef, pageCanvasRef);
      });
    };

    const reposition = () => {
      if (dragRef.current) return;
      repositionAllHandles(editor.getRootElement(), dragRef, pageCanvasRef);
    };

    scheduleSync();

    const scrollTargets = new Set();

    const bindScroll = (el) => {
      if (!el || scrollTargets.has(el)) return;
      el.addEventListener('scroll', reposition, { passive: true });
      scrollTargets.add(el);
    };

    const root = editor.getRootElement();
    bindScroll(root);
    bindScroll(root?.closest('.pol-lexical-inner'));
    bindScroll(root?.closest('.pol-lex-page-canvas'));

    return mergeRegister(
      editor.registerUpdateListener(() => {
        if (isApplyingTemplateFieldMetaUpdate()) {
          return;
        }
        if (!dragRef.current) scheduleSync();
      }),
      editor.registerRootListener((nextRoot, prevRoot) => {
        if (prevRoot) {
          scrollTargets.delete(prevRoot);
        }
        if (nextRoot) {
          bindScroll(nextRoot);
          bindScroll(nextRoot.closest('.pol-lexical-inner'));
          bindScroll(nextRoot.closest('.pol-lex-page-canvas'));
          scheduleSync();
        }
      }),
      () => {
        cancelAnimationFrame(rafRef.current);
        root
          ?.querySelectorAll(
            `[data-lexical-layout-container="true"], table[data-form-snippet="${META_APPROVAL_SPLIT_KIND}"]`,
          )
          .forEach((el) => {
            removeHandle(el);
          });
        scrollTargets.forEach((el) => el.removeEventListener('scroll', reposition));
        scrollTargets.clear();
      }
    );
  }, [editor, editable, pageCanvasRef]);

  useEffect(() => {
    if (!editable) return undefined;
    const onResize = () => {
      if (dragRef.current) return;
      syncHandles(editor.getRootElement(), editor, dragRef, pageCanvasRef);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [editor, editable, pageCanvasRef]);

  return null;
}
