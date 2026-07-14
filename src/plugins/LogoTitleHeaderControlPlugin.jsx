/**
 * 로고 + 가운데 양식 제목 — 블록 선택 · 삭제
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import { $getNearestNodeFromDOMNode } from 'lexical';
import { mergeRegister } from '@lexical/utils';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  registerUpdateListenerUnlessComposing,
  isEditorComposing,
} from '../utils/EditorComposition';
import { getActiveDragBlockKey } from './TableBlockDragPlugin';
import {
  getEditorPortalContainer,
  measureBlockDomInPortal,
} from '../utils/EditorPortalUtils';
import { deleteLogoTitleHeaderFromDom } from '../utils/LogoTitleHeaderDelete';
import {
  findLogoTitleHeaderContainerFromDom,
  findLogoTitleHeaderContainerFromEditor,
} from '../utils/LogoTitleHeaderLayout';
import './LogoTitleHeaderControlPlugin.css';

const CONTROL_HIT_CLASS = 'pol-lex-logo-title-header-control';

function setLogoHeaderSelected(containerEl, selected) {
  const root = containerEl?.closest?.('.pol-lexical-content-editable');
  root
    ?.querySelectorAll('.pol-lex-logo-title-header--selected')
    .forEach((el) => {
      if (el !== containerEl) {
        el.classList.remove('pol-lex-logo-title-header--selected');
      }
    });
  if (containerEl instanceof HTMLElement) {
    containerEl.classList.toggle('pol-lex-logo-title-header--selected', selected);
  }
}

function isControlElement(target) {
  return (
    target instanceof HTMLElement && !!target.closest(`.${CONTROL_HIT_CLASS}`)
  );
}

function isExternalFormTitleFocus() {
  const active = document.activeElement;
  return active instanceof HTMLElement && active.id === 'approval-form-title';
}

function isPointerNearControl(event, containerEl) {
  if (!(containerEl instanceof HTMLElement)) {
    return false;
  }
  const rect = containerEl.getBoundingClientRect();
  const pad = { top: 40, right: 12, bottom: 10, left: 10 };
  return (
    event.clientX >= rect.left - pad.left &&
    event.clientX <= rect.right + pad.right &&
    event.clientY >= rect.top - pad.top &&
    event.clientY <= rect.bottom + pad.bottom
  );
}

export default function LogoTitleHeaderControlPlugin() {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const [control, setControl] = useState(null);
  const controlRef = useRef(null);
  const pinnedContainerRef = useRef(null);
  const hoverRef = useRef(false);
  const portalRef = useRef(document.body);

  useEffect(() => {
    controlRef.current = control;
  }, [control]);

  const buildControl = useCallback(
    (containerEl, pinned = false) => {
      const portal = getEditorPortalContainer(editor);
      portalRef.current = portal;
      const rect = measureBlockDomInPortal(containerEl, portal);
      if (!rect) {
        return null;
      }

      let containerKey = '';
      editor.getEditorState().read(() => {
        const node = $getNearestNodeFromDOMNode(containerEl);
        containerKey = node?.getKey() || '';
      });

      return {
        containerEl,
        containerKey,
        rect,
        pinned,
      };
    },
    [editor],
  );

  const showControlForContainer = useCallback(
    (containerEl, { pinned = false } = {}) => {
      if (!(containerEl instanceof HTMLElement)) {
        return;
      }
      const next = buildControl(containerEl, pinned);
      if (next) {
        if (pinned) {
          pinnedContainerRef.current = containerEl;
          setLogoHeaderSelected(containerEl, true);
        }
        setControl(next);
      }
    },
    [buildControl],
  );

  const clearControl = useCallback(() => {
    if (pinnedContainerRef.current instanceof HTMLElement) {
      setLogoHeaderSelected(pinnedContainerRef.current, false);
    }
    pinnedContainerRef.current = null;
    hoverRef.current = false;
    setControl(null);
  }, []);

  const syncFromSelection = useCallback(() => {
    if (isEditorComposing(editor) || isExternalFormTitleFocus()) {
      return;
    }

    const container = findLogoTitleHeaderContainerFromEditor(editor);
    if (container) {
      showControlForContainer(container, { pinned: true });
      return;
    }

    if (pinnedContainerRef.current) {
      clearControl();
    }
  }, [clearControl, editor, showControlForContainer]);

  const showForTarget = useCallback(
    (target, { pointerEvent = null } = {}) => {
      if (isExternalFormTitleFocus()) {
        return;
      }

      const container = findLogoTitleHeaderContainerFromDom(target);
      if (container) {
        showControlForContainer(container, { pinned: true });
        return;
      }

      if (pinnedContainerRef.current) {
        if (
          pointerEvent &&
          isPointerNearControl(pointerEvent, pinnedContainerRef.current)
        ) {
          return;
        }
        if (hoverRef.current) {
          return;
        }
        if (findLogoTitleHeaderContainerFromEditor(editor)) {
          return;
        }
        clearControl();
      }
    },
    [clearControl, editor, showControlForContainer],
  );

  const handleDelete = useCallback(() => {
    const containerEl =
      controlRef.current?.containerEl || pinnedContainerRef.current;
    if (!(containerEl instanceof HTMLElement)) {
      return;
    }
    if (
      !window.confirm('로고 + 가운데 양식 제목 블록을 삭제하시겠습니까?')
    ) {
      return;
    }
    deleteLogoTitleHeaderFromDom(editor, containerEl);
    clearControl();
  }, [clearControl, editor]);

  useEffect(() => {
    if (!isEditable) {
      return undefined;
    }

    portalRef.current = getEditorPortalContainer(editor);

    const onPointerMove = (event) => {
      if (getActiveDragBlockKey()) {
        return;
      }
      if (isControlElement(event.target)) {
        return;
      }
      showForTarget(event.target, { pointerEvent: event });
    };

    const onPointerDown = (event) => {
      if (isControlElement(event.target)) {
        return;
      }

      const container = findLogoTitleHeaderContainerFromDom(event.target);
      if (container) {
        showControlForContainer(container, { pinned: true });
        queueMicrotask(syncFromSelection);
        return;
      }

      if (
        isPointerNearControl(event, pinnedContainerRef.current) ||
        isPointerNearControl(event, controlRef.current?.containerEl)
      ) {
        return;
      }

      if (!findLogoTitleHeaderContainerFromEditor(editor)) {
        clearControl();
      }
    };

    document.addEventListener('pointermove', onPointerMove, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    queueMicrotask(syncFromSelection);

    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }
      rootElement.addEventListener('pointermove', onPointerMove, true);
      rootElement.addEventListener('pointerdown', onPointerDown, true);
      return () => {
        rootElement.removeEventListener('pointermove', onPointerMove, true);
        rootElement.removeEventListener('pointerdown', onPointerDown, true);
      };
    });

    return mergeRegister(
      removeRootListener,
      registerUpdateListenerUnlessComposing(editor, () => {
        if (getActiveDragBlockKey()) {
          return;
        }
        syncFromSelection();
      }),
      () => {
        document.removeEventListener('pointermove', onPointerMove, true);
        document.removeEventListener('pointerdown', onPointerDown, true);
      },
    );
  }, [
    clearControl,
    editor,
    isEditable,
    showControlForContainer,
    showForTarget,
    syncFromSelection,
  ]);

  useEffect(() => {
    if (!control?.containerEl) {
      return undefined;
    }

    const sync = () => {
      setControl((prev) => {
        if (!prev?.containerEl || !document.contains(prev.containerEl)) {
          pinnedContainerRef.current = null;
          return null;
        }
        const next = buildControl(prev.containerEl, prev.pinned);
        return next || null;
      });
    };

    const observer = new ResizeObserver(sync);
    observer.observe(control.containerEl);

    const scrollParent = portalRef.current?.closest('.pol-lexical-inner');
    scrollParent?.addEventListener('scroll', sync, { passive: true });

    return () => {
      observer.disconnect();
      scrollParent?.removeEventListener('scroll', sync);
    };
  }, [buildControl, control?.containerEl]);

  if (!isEditable || !control?.rect) {
    return null;
  }

  const { rect, pinned } = control;

  return createPortal(
    <div
      className={`${CONTROL_HIT_CLASS}${pinned ? ` ${CONTROL_HIT_CLASS}--pinned` : ''}`}
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      }}
      onPointerEnter={() => {
        hoverRef.current = true;
      }}
      onPointerLeave={() => {
        hoverRef.current = false;
      }}
    >
      <div className={`${CONTROL_HIT_CLASS}__frame`} aria-hidden />
      <span className={`${CONTROL_HIT_CLASS}__label`}>로고+제목</span>
      <button
        type="button"
        className={`${CONTROL_HIT_CLASS}__delete`}
        title="로고 + 가운데 양식 제목 블록 삭제"
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={handleDelete}
      >
        삭제
      </button>
    </div>,
    portalRef.current,
  );
}
