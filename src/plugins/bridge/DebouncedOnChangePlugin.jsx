import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { BLUR_COMMAND, COMMAND_PRIORITY_LOW } from 'lexical';
import { useCallback, useEffect, useRef } from 'react';

import {
  isEditorComposing,
  onEditorCompositionEnd,
  registerUpdateListenerUnlessComposing,
} from '../../utils/EditorComposition';
import { shouldDeferEditorHeavyWork } from '../../utils/EditorInteractionGuard';
import { isEditorUserScrolling } from '../../utils/EditorScrollGuard';
import { exportPolHtmlFromEditor } from '../../utils/TableCellBorder';
import { isTemplateFieldMetaUpdate } from '../../utils/TemplateFieldUpdate';

export default function DebouncedOnChangePlugin({
  disabled,
  onHtmlChange,
  delayMs = 280,
  exportOnUpdate = true,
}) {
  const [editor] = useLexicalComposerContext();
  const timerRef = useRef(null);
  const deferRetryTimerRef = useRef(null);
  const lastHtmlRef = useRef('');
  const onHtmlChangeRef = useRef(onHtmlChange);
  const disabledRef = useRef(disabled);
  const exportOnUpdateRef = useRef(exportOnUpdate);
  const prevDisabledRef = useRef(disabled);
  const pendingFlushRef = useRef(false);
  const flushNowRef = useRef(() => {});

  useEffect(() => {
    onHtmlChangeRef.current = onHtmlChange;
    disabledRef.current = disabled;
    exportOnUpdateRef.current = exportOnUpdate;
  }, [disabled, exportOnUpdate, onHtmlChange]);

  const clearDeferRetryTimer = useCallback(() => {
    if (deferRetryTimerRef.current) {
      clearTimeout(deferRetryTimerRef.current);
      deferRetryTimerRef.current = null;
    }
  }, []);

  const flushNow = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (isEditorComposing(editor)) {
      pendingFlushRef.current = true;
      return;
    }
    if (shouldDeferEditorHeavyWork(editor)) {
      pendingFlushRef.current = true;
      clearDeferRetryTimer();
      deferRetryTimerRef.current = setTimeout(() => {
        deferRetryTimerRef.current = null;
        flushNowRef.current();
      }, 180);
      return;
    }
    clearDeferRetryTimer();
    pendingFlushRef.current = false;
    if (disabledRef.current || !onHtmlChangeRef.current) return;
    if (isEditorUserScrolling(editor)) {
      pendingFlushRef.current = true;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        flushNowRef.current();
      }, 120);
      return;
    }
    const html = exportPolHtmlFromEditor(editor);
    if (html !== lastHtmlRef.current) {
      lastHtmlRef.current = html;
      onHtmlChangeRef.current(html);
    }
  }, [clearDeferRetryTimer, editor]);

  useEffect(() => {
    flushNowRef.current = flushNow;
  }, [flushNow]);

  const scheduleFlush = useCallback(() => {
    if (disabledRef.current || !onHtmlChangeRef.current) return;
    if (isEditorComposing(editor)) {
      pendingFlushRef.current = true;
      return;
    }
    if (shouldDeferEditorHeavyWork(editor)) {
      pendingFlushRef.current = true;
      clearDeferRetryTimer();
      deferRetryTimerRef.current = setTimeout(() => {
        deferRetryTimerRef.current = null;
        scheduleFlush();
      }, 180);
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (isEditorComposing(editor)) {
        pendingFlushRef.current = true;
        return;
      }
      flushNowRef.current();
    }, delayMs);
  }, [clearDeferRetryTimer, delayMs, editor]);

  useEffect(() => {
    return onEditorCompositionEnd(editor, () => {
      if (pendingFlushRef.current) {
        scheduleFlush();
      }
    });
  }, [editor, scheduleFlush]);

  useEffect(() => {
    if (prevDisabledRef.current === false && disabled === true) {
      flushNow();
    }
    prevDisabledRef.current = disabled;
  }, [disabled, flushNow]);

  useEffect(() => {
    return editor.registerCommand(
      BLUR_COMMAND,
      () => {
        flushNow();
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
  }, [editor, flushNow]);

  useEffect(() => {
    if (!exportOnUpdate) {
      return undefined;
    }
    return registerUpdateListenerUnlessComposing(editor, (payload) => {
      if (isTemplateFieldMetaUpdate(payload)) {
        return;
      }
      scheduleFlush();
    });
  }, [editor, exportOnUpdate, scheduleFlush]);

  useEffect(
    () => () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      clearDeferRetryTimer();
      try {
        if (!disabledRef.current && !isEditorComposing(editor) && onHtmlChangeRef.current) {
          const html = exportPolHtmlFromEditor(editor);
          if (html !== lastHtmlRef.current) {
            lastHtmlRef.current = html;
            onHtmlChangeRef.current(html);
          }
        }
      } catch {
        /* 에디터 해제 중 */
      }
    },
    [clearDeferRetryTimer, editor],
  );

  return null;
}
