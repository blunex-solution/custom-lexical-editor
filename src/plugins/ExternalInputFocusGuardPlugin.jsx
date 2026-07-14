/**
 * 양식 편집 — 상단 제목 등 외부 입력 중 에디터가 포커스를 빼앗으면 복원
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

function isPropertyPanelTarget(target) {
  return target instanceof Element && !!target.closest('.approval-form-field-property-panel');
}

export default function ExternalInputFocusGuardPlugin() {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    return editor.registerRootListener((rootElement) => {
      if (!rootElement) {
        return undefined;
      }

      const page = rootElement.closest('.approval-form-editor-page');
      if (!page) {
        return undefined;
      }

      /** @type {HTMLElement | null} */
      let lastExternalInput = null;
      let editorPointerDown = false;

      const onPageFocusIn = (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) {
          return;
        }
        if (rootElement.contains(target)) {
          return;
        }
        if (!target.matches('input, textarea, select')) {
          return;
        }
        lastExternalInput = target;
      };

      const onPagePointerDown = (event) => {
        const target = event.target;
        if (!(target instanceof Node)) {
          return;
        }
        editorPointerDown = rootElement.contains(target);
      };

      const onEditorFocusIn = () => {
        if (editorPointerDown) {
          editorPointerDown = false;
          lastExternalInput = null;
          return;
        }

        const active = document.activeElement;
        if (isPropertyPanelTarget(active)) {
          return;
        }

        const external = lastExternalInput;
        if (!(external instanceof HTMLElement) || !document.contains(external)) {
          return;
        }

        if (isPropertyPanelTarget(external)) {
          return;
        }

        queueMicrotask(() => {
          const nextActive = document.activeElement;
          if (nextActive === external || isPropertyPanelTarget(nextActive)) {
            return;
          }
          if (
            nextActive instanceof HTMLElement &&
            (rootElement === nextActive || rootElement.contains(nextActive))
          ) {
            external.focus({ preventScroll: true });
          }
        });
      };

      const onExternalBlur = (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement) || target !== lastExternalInput) {
          return;
        }
        const next = event.relatedTarget;
        if (
          editorPointerDown &&
          next instanceof Node &&
          rootElement.contains(next)
        ) {
          lastExternalInput = null;
        }
      };

      page.addEventListener('focusin', onPageFocusIn, true);
      page.addEventListener('focusout', onExternalBlur, true);
      page.addEventListener('pointerdown', onPagePointerDown, true);
      rootElement.addEventListener('focusin', onEditorFocusIn, true);

      return () => {
        page.removeEventListener('focusin', onPageFocusIn, true);
        page.removeEventListener('focusout', onExternalBlur, true);
        page.removeEventListener('pointerdown', onPagePointerDown, true);
        rootElement.removeEventListener('focusin', onEditorFocusIn, true);
      };
    });
  }, [editor]);

  return null;
}
