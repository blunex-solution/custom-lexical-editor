import { $getNodeByKey } from 'lexical';
import { useCallback, useEffect, useRef } from 'react';

import { registerTemplateContentFieldFocus } from '../utils/TemplateContentFocus';
import { $isTemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';

/**
 * 기안 멀티텍스트 — 비제어 textarea + blur 시에만 Lexical 동기화 (Enter 포커스 이탈 방지)
 */
export function useTemplateContentFieldDraft(
  editor,
  nodeKey,
  fieldId,
  externalValue,
  { enabled = true, onDraftValueChange, onResize } = {},
) {
  const textareaRef = useRef(null);
  const isFocusedRef = useRef(false);
  const isComposingRef = useRef(false);
  const pendingRef = useRef(externalValue ?? '');
  const focusUnregisterRef = useRef(null);

  useEffect(() => {
    return () => {
      focusUnregisterRef.current?.();
      focusUnregisterRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    pendingRef.current = externalValue ?? '';
    if (!isFocusedRef.current && !isComposingRef.current) {
      const textarea = textareaRef.current;
      if (textarea && textarea.value !== pendingRef.current) {
        textarea.value = pendingRef.current;
      }
    }
  }, [enabled, externalValue]);

  const flushToLexical = useCallback(() => {
    if (!enabled) {
      return;
    }
    const nextValue = pendingRef.current;
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if ($isTemplateInputFieldNode(node)) {
        node.setValue(nextValue);
      }
    });
    onResize?.(textareaRef.current, { syncRow: true });
  }, [editor, enabled, nodeKey, onResize]);

  const handleFocus = useCallback(() => {
    if (!enabled) {
      return;
    }
    isFocusedRef.current = true;
    focusUnregisterRef.current?.();
    focusUnregisterRef.current = registerTemplateContentFieldFocus();
  }, [enabled]);

  const handleBlur = useCallback(() => {
    if (!enabled) {
      return;
    }
    isFocusedRef.current = false;
    focusUnregisterRef.current?.();
    focusUnregisterRef.current = null;
    onDraftValueChange?.(fieldId, pendingRef.current);
    flushToLexical();
  }, [enabled, fieldId, flushToLexical, onDraftValueChange]);

  const handleInput = useCallback(
    (event) => {
      if (!enabled) {
        return;
      }
      pendingRef.current = event.currentTarget.value;
      onResize?.(event.currentTarget, { syncRow: false });
    },
    [enabled, onResize],
  );

  const handleKeyDown = useCallback(
    (event) => {
      if (!enabled) {
        return;
      }

      event.stopPropagation();

      if (event.key !== 'Enter' || event.isComposing || isComposingRef.current) {
        return;
      }

      const textarea = event.currentTarget;
      event.preventDefault();

      const start = textarea.selectionStart ?? 0;
      const end = textarea.selectionEnd ?? start;
      const nextValue = `${textarea.value.slice(0, start)}\n${textarea.value.slice(end)}`;
      textarea.value = nextValue;
      pendingRef.current = nextValue;

      const caret = start + 1;
      textarea.setSelectionRange(caret, caret);
      onResize?.(textarea, { syncRow: false });

      requestAnimationFrame(() => {
        if (!textarea.isConnected) {
          return;
        }
        if (document.activeElement !== textarea) {
          textarea.focus({ preventScroll: true });
        }
        try {
          textarea.setSelectionRange(caret, caret);
        } catch {
          /* ignore */
        }
      });
    },
    [enabled, onResize],
  );

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const root = editor.getRootElement();
    if (!root) {
      return undefined;
    }

    const preemptLexicalRootKeys = (event) => {
      const target = event.target;
      if (!(target instanceof HTMLTextAreaElement)) {
        return;
      }
      if (!target.classList.contains('pol-template-input--content')) {
        return;
      }
      if (typeof event.stopImmediatePropagation === 'function') {
        event.stopImmediatePropagation();
      }
    };

    root.addEventListener('keydown', preemptLexicalRootKeys, true);
    root.addEventListener('keyup', preemptLexicalRootKeys, true);
    return () => {
      root.removeEventListener('keydown', preemptLexicalRootKeys, true);
      root.removeEventListener('keyup', preemptLexicalRootKeys, true);
    };
  }, [editor, enabled]);

  const handleCompositionStart = useCallback(() => {
    if (!enabled) {
      return;
    }
    isComposingRef.current = true;
  }, [enabled]);

  const handleCompositionEnd = useCallback(
    (event) => {
      if (!enabled) {
        return;
      }
      isComposingRef.current = false;
      pendingRef.current = event.currentTarget.value;
      onResize?.(event.currentTarget, { syncRow: false });
    },
    [enabled, onResize],
  );

  return {
    textareaRef,
    isFocusedRef,
    handleFocus,
    handleBlur,
    handleInput,
    handleKeyDown,
    handleCompositionStart,
    handleCompositionEnd,
    flushToLexical,
  };
}
