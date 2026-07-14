/**
 * 표 셀 이미지 첨부·삭제·붙여넣기 (기안·양식 디자인)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  cellDomHasInlineImage,
  focusDraftTableCell,
  getDraftTableCellDomFromEditor,
  getLastDraftTableCellDom,
  getLastDraftTableCellKey,
  insertInlineImageIntoTableCellDom,
  MAX_DRAFT_CELL_IMAGE_BYTES,
  pickImageFileForTableCell,
  readImageFileAsDataUrl,
  rememberDraftTableCellDom,
  removeInlineImagesInTableCellDom,
  resolveDraftTableCellDomFromEvent,
} from '../utils/DraftTableCellImage';
import { getImageFileReadErrorMessage } from '../utils/LexicalInsertExtras';
import { usePolEditorMode } from '../context/EditorModeContext';
import {
  documentRectToPortalLocal,
  getEditorPageCanvas,
  getEditorPortalContainer,
} from '../utils/EditorPortalUtils';

function positionToolbar(toolbar, cellDom, portalEl) {
  const cellRect = cellDom.getBoundingClientRect();
  const local = documentRectToPortalLocal(cellRect, portalEl);
  const top = Math.max(4, local.top + 4);
  const left = Math.max(4, local.left + local.width - 4);
  toolbar.style.transform = `translate(${left}px, ${top}px) translate(-100%, 0)`;
}

export default function DraftTableCellImagePlugin({ pageCanvasRef }) {
  const [editor] = useLexicalComposerContext();
  const editorMode = usePolEditorMode();
  const canAttachCellImage = editorMode === 'draft' || editorMode === 'design';
  const [portalEl, setPortalEl] = useState(null);
  const [activeCellKey, setActiveCellKey] = useState(null);
  const [activeCellDom, setActiveCellDom] = useState(null);
  const toolbarRef = useRef(null);

  useEffect(() => {
    if (!canAttachCellImage) {
      return undefined;
    }
    const syncPortal = () => {
      const next = pageCanvasRef?.current || getEditorPortalContainer(editor);
      setPortalEl((prev) => (prev === next ? prev : next));
    };
    syncPortal();
    return editor.registerRootListener(() => {
      syncPortal();
    });
  }, [canAttachCellImage, editor, pageCanvasRef]);

  const closeToolbar = useCallback(() => {
    setActiveCellKey(null);
    setActiveCellDom(null);
  }, []);

  const openToolbarForCell = useCallback(
    (cellDom) => {
      rememberDraftTableCellDom(cellDom, editor);
      const cellKey = getLastDraftTableCellKey();
      const freshDom =
        (cellKey && getDraftTableCellDomFromEditor(editor, cellKey)) || cellDom;

      if (cellKey) {
        setActiveCellKey(cellKey);
        focusDraftTableCell(editor, cellKey);
      }
      if (freshDom instanceof HTMLElement) {
        setActiveCellDom(freshDom);
      }
    },
    [editor],
  );

  useEffect(() => {
    if (!activeCellKey) {
      return undefined;
    }

    const syncDomFromKey = () => {
      const freshDom = getDraftTableCellDomFromEditor(editor, activeCellKey);
      if (freshDom instanceof HTMLElement) {
        setActiveCellDom((prev) => (prev === freshDom ? prev : freshDom));
        rememberDraftTableCellDom(freshDom, editor);
      }
    };

    syncDomFromKey();
    return editor.registerUpdateListener(() => {
      syncDomFromKey();
    });
  }, [activeCellKey, editor]);

  const reposition = useCallback(() => {
    const toolbarPortal = portalEl || getEditorPortalContainer(editor);
    const cellDom =
      (activeCellKey && getDraftTableCellDomFromEditor(editor, activeCellKey)) ||
      activeCellDom;

    if (!cellDom || !toolbarRef.current || !toolbarPortal) {
      return;
    }
    if (!document.contains(cellDom)) {
      return;
    }
    positionToolbar(toolbarRef.current, cellDom, toolbarPortal);
  }, [activeCellDom, activeCellKey, editor, portalEl]);

  useEffect(() => {
    if (!canAttachCellImage) {
      return undefined;
    }

    let cleanupCanvas = () => {};

    const bindCanvasPointer = () => {
      cleanupCanvas();

      const canvas = pageCanvasRef?.current || getEditorPageCanvas(editor);
      if (!canvas) {
        return;
      }

      const onCanvasPointerDown = (event) => {
        if (event.button !== 0) {
          return;
        }
        if (
          event.target instanceof Element &&
          event.target.closest('.pol-draft-table-cell-image-toolbar')
        ) {
          return;
        }

        // 이미지 클릭은 셀 포커스/툴바에 가로채이지 않게 (선택·리사이즈 유지)
        if (
          event.target instanceof Element &&
          event.target.closest(
            '.pol-lex-inline-image-wrap, .pol-lex-image-resizer, .pol-lex-inline-image-align-bar, .pol-lex-inline-image-drag-handle',
          )
        ) {
          return;
        }

        const cellDom = resolveDraftTableCellDomFromEvent(editor, event);
        if (cellDom) {
          openToolbarForCell(cellDom);
          return;
        }

        const root = editor.getRootElement();
        if (root && event.target instanceof Element && root.contains(event.target)) {
          closeToolbar();
        }
      };

      canvas.addEventListener('pointerdown', onCanvasPointerDown, true);
      cleanupCanvas = () => {
        canvas.removeEventListener('pointerdown', onCanvasPointerDown, true);
      };
    };

    bindCanvasPointer();
    const unregisterCanvas = editor.registerRootListener(() => {
      bindCanvasPointer();
    });

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeToolbar();
      }
    };

    const onDocumentPointerDown = (event) => {
      if (
        event.target instanceof Element &&
        event.target.closest('.pol-draft-table-cell-image-toolbar')
      ) {
        return;
      }
      const canvas = pageCanvasRef?.current || getEditorPageCanvas(editor);
      if (canvas && event.target instanceof Element && canvas.contains(event.target)) {
        return;
      }
      closeToolbar();
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onDocumentPointerDown, true);

    return () => {
      unregisterCanvas();
      cleanupCanvas();
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onDocumentPointerDown, true);
    };
  }, [canAttachCellImage, closeToolbar, editor, openToolbarForCell, pageCanvasRef]);

  useLayoutEffect(() => {
    reposition();
  }, [activeCellDom, activeCellKey, portalEl, reposition]);

  useEffect(() => {
    const onScroll = () => reposition();
    window.addEventListener('resize', reposition);
    const scrollParent = portalEl?.closest('.pol-lexical-inner') || window;
    scrollParent.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', reposition);
      scrollParent.removeEventListener('scroll', onScroll);
    };
  }, [activeCellDom, activeCellKey, portalEl, reposition]);

  useEffect(() => {
    const cellDom =
      (activeCellKey && getDraftTableCellDomFromEditor(editor, activeCellKey)) ||
      activeCellDom;
    if (!(cellDom instanceof HTMLElement)) {
      return undefined;
    }
    cellDom.classList.add('pol-lex-table-cell--draft-image-active');
    return () => {
      cellDom.classList.remove('pol-lex-table-cell--draft-image-active');
    };
  }, [activeCellDom, activeCellKey, editor]);

  useEffect(() => {
    if (!canAttachCellImage) {
      return undefined;
    }

    const handlePaste = (event) => {
      const cellDom = resolveDraftTableCellDomFromEvent(editor, event);
      if (!cellDom) {
        return;
      }

      const items = event.clipboardData?.items;
      if (!items?.length) {
        return;
      }

      for (const item of items) {
        if (!item.type.startsWith('image/')) {
          continue;
        }
        const file = item.getAsFile();
        if (!file) {
          continue;
        }
        event.preventDefault();
        event.stopPropagation();
        readImageFileAsDataUrl(file, MAX_DRAFT_CELL_IMAGE_BYTES)
          .then((src) => {
            insertInlineImageIntoTableCellDom(editor, cellDom, {
              src,
              altText: file.name,
            });
            openToolbarForCell(cellDom);
          })
          .catch((error) => {
            window.alert(getImageFileReadErrorMessage(error));
          });
        return;
      }
    };

    const handleDrop = (event) => {
      const cellDom = resolveDraftTableCellDomFromEvent(editor, event);
      if (!cellDom) {
        return;
      }
      const file = event.dataTransfer?.files?.[0];
      if (!file) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      readImageFileAsDataUrl(file, MAX_DRAFT_CELL_IMAGE_BYTES)
        .then((src) => {
          insertInlineImageIntoTableCellDom(editor, cellDom, {
            src,
            altText: file.name,
          });
          openToolbarForCell(cellDom);
        })
        .catch((error) => {
          window.alert(getImageFileReadErrorMessage(error));
        });
    };

    const unregisterRoot = editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }

      rootElement.addEventListener('paste', handlePaste, true);
      rootElement.addEventListener('drop', handleDrop, true);
      return () => {
        rootElement.removeEventListener('paste', handlePaste, true);
        rootElement.removeEventListener('drop', handleDrop, true);
      };
    });

    return () => {
      unregisterRoot();
    };
  }, [canAttachCellImage, editor, openToolbarForCell]);

  const handleInsertImage = useCallback(
    (event) => {
      event.preventDefault();
      event.stopPropagation();

      const cellKey = activeCellKey || getLastDraftTableCellKey();
      const cellDom =
        (cellKey && getDraftTableCellDomFromEditor(editor, cellKey)) ||
        activeCellDom ||
        getLastDraftTableCellDom();

      if (!cellKey && !(cellDom instanceof HTMLElement)) {
        return;
      }

      pickImageFileForTableCell(editor, cellDom);
    },
    [activeCellDom, activeCellKey, editor],
  );

  const handleRemoveImages = useCallback(() => {
    const cellDom =
      (activeCellKey && getDraftTableCellDomFromEditor(editor, activeCellKey)) ||
      activeCellDom;
    if (!(cellDom instanceof HTMLElement)) {
      return;
    }
    removeInlineImagesInTableCellDom(editor, cellDom);
    closeToolbar();
  }, [activeCellDom, activeCellKey, closeToolbar, editor]);

  if (!canAttachCellImage || (!activeCellKey && !activeCellDom)) {
    return null;
  }

  const toolbarPortal = portalEl || getEditorPortalContainer(editor);
  if (!toolbarPortal) {
    return null;
  }

  const displayCellDom =
    (activeCellKey && getDraftTableCellDomFromEditor(editor, activeCellKey)) ||
    activeCellDom;
  const hasImage =
    displayCellDom instanceof HTMLElement && cellDomHasInlineImage(displayCellDom);

  return createPortal(
    <div
      ref={toolbarRef}
      className="pol-draft-table-cell-image-toolbar"
      role="toolbar"
      aria-label="셀 이미지"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button type="button" onPointerDown={handleInsertImage}>
        이미지 첨부
      </button>
      {hasImage ? (
        <button type="button" className="is-danger" onClick={handleRemoveImages}>
          삭제
        </button>
      ) : null}
    </div>,
    toolbarPortal,
  );
}
