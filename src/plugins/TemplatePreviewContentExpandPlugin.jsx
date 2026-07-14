/**
 * 미리보기 — 표 안 멀티텍스트가 잘리지 않도록 행·셀 높이 확장
 * (입력 가능한 textarea 기준)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useEffect } from 'react';

import { usePolEditorMode } from '../context/EditorModeContext';
import { expandTemplatePreviewContentTextarea } from '../utils/TableRowFit';

const CONTENT_TEXTAREA_SELECTOR = 'textarea.pol-template-input--content';

function ExpandAllPreviewContentFields(root) {
  if (!(root instanceof HTMLElement)) {
    return;
  }
  root.querySelectorAll(CONTENT_TEXTAREA_SELECTOR).forEach((el) => {
    if (el instanceof HTMLTextAreaElement) {
      expandTemplatePreviewContentTextarea(el);
    }
  });
}

export default function TemplatePreviewContentExpandPlugin() {
  const [editor] = useLexicalComposerContext();
  const editorMode = usePolEditorMode();

  useEffect(() => {
    if (editorMode !== 'templatePreview') {
      return undefined;
    }

    let frameId = 0;
    let secondFrameId = 0;

    const runExpand = () => {
      ExpandAllPreviewContentFields(editor.getRootElement());
    };

    frameId = requestAnimationFrame(() => {
      runExpand();
      secondFrameId = requestAnimationFrame(runExpand);
    });

    const unregister = editor.registerUpdateListener(() => {
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(secondFrameId);
      frameId = requestAnimationFrame(() => {
        runExpand();
        secondFrameId = requestAnimationFrame(runExpand);
      });
    });

    const timerIds = [80, 200, 400].map((delay) => window.setTimeout(runExpand, delay));

    return () => {
      unregister();
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(secondFrameId);
      timerIds.forEach((id) => window.clearTimeout(id));
    };
  }, [editor, editorMode]);

  return null;
}
