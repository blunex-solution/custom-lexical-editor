/**
 * Lexical Playground ExcalidrawModal (MIT) — JSX 포팅
 */
import './ExcalidrawModal.css';
import '@excalidraw/excalidraw/index.css';

import { Excalidraw } from '@excalidraw/excalidraw';
import { isDOMNode } from 'lexical';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function ExcalidrawModal({
  closeOnClickOutside = false,
  onSave,
  initialElements = [],
  initialAppState = {},
  initialFiles = {},
  isShown = true,
  onDelete,
  onClose,
}) {
  const excaliDrawModelRef = useRef(null);
  const [excalidrawAPI, setExcalidrawAPI] = useState(null);
  const [elements, setElements] = useState(initialElements);
  const [files, setFiles] = useState(initialFiles);

  useEffect(() => {
    excaliDrawModelRef.current?.focus();
  }, []);

  useEffect(() => {
    let modalOverlayElement = null;
    const clickOutsideHandler = (event) => {
      const target = event.target;
      if (
        excaliDrawModelRef.current !== null &&
        isDOMNode(target) &&
        !excaliDrawModelRef.current.contains(target) &&
        closeOnClickOutside
      ) {
        onDelete();
      }
    };
    if (excaliDrawModelRef.current !== null) {
      modalOverlayElement = excaliDrawModelRef.current?.parentElement;
      modalOverlayElement?.addEventListener('click', clickOutsideHandler);
    }
    return () => {
      modalOverlayElement?.removeEventListener('click', clickOutsideHandler);
    };
  }, [closeOnClickOutside, onDelete]);

  useLayoutEffect(() => {
    const currentModalRef = excaliDrawModelRef.current;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onDelete();
      }
    };
    currentModalRef?.addEventListener('keydown', onKeyDown);
    return () => {
      currentModalRef?.removeEventListener('keydown', onKeyDown);
    };
  }, [onDelete]);

  const save = useCallback(() => {
    if (elements?.some((el) => !el.isDeleted)) {
      const appState = excalidrawAPI?.getAppState();
      const partialState = {
        exportBackground: appState?.exportBackground,
        exportScale: appState?.exportScale,
        exportWithDarkMode: appState?.theme === 'dark',
        isBindingEnabled: appState?.isBindingEnabled,
        isLoading: appState?.isLoading,
        name: appState?.name,
        theme: appState?.theme,
        viewBackgroundColor: appState?.viewBackgroundColor,
        viewModeEnabled: appState?.viewModeEnabled,
        zenModeEnabled: appState?.zenModeEnabled,
        zoom: appState?.zoom,
      };
      onSave(elements, partialState, files);
    } else {
      onDelete();
    }
  }, [elements, excalidrawAPI, files, onDelete, onSave]);

  const onChange = useCallback((els, _appState, fls) => {
    setElements(els);
    setFiles(fls);
  }, []);

  if (isShown === false) {
    return null;
  }

  return createPortal(
    <div
      className="pol-lex-excal-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="pol-lex-excal-modal-panel"
        ref={excaliDrawModelRef}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="pol-lex-excal-modal-header">
          <button type="button" onClick={onClose}>
            취소
          </button>
          <button type="button" className="pol-lex-excal-save" onClick={save}>
            저장
          </button>
        </header>
        <div className="pol-lex-excal-modal-body">
          <Excalidraw
            excalidrawAPI={setExcalidrawAPI}
            initialData={{
              elements: initialElements,
              appState: initialAppState,
              files: initialFiles,
            }}
            onChange={onChange}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
