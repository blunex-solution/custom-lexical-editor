/** 양식 추가/편집 — 상단·툴바 입력란 포커스 시 에디터 focus() 가로채기 방지 */

const FORM_EDITOR_PAGE_SELECTOR = '.approval-form-editor-page, .draft-document-canvas';

function resolveEditorRoot(editor) {
  const fromEditor = editor?.getRootElement?.();
  if (fromEditor instanceof HTMLElement) {
    return fromEditor;
  }
  const found = document.querySelector(
    `${FORM_EDITOR_PAGE_SELECTOR} .pol-lexical-content-editable`,
  );
  return found instanceof HTMLElement ? found : null;
}

/**
 * @param {import('lexical').LexicalEditor | null | undefined} [editor]
 */
export function isExternalFormEditorInputFocused(editor) {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) {
    return false;
  }

  if (active.id === 'approval-form-title') {
    return true;
  }

  const editorRoot = resolveEditorRoot(editor);
  if (editorRoot?.contains(active)) {
    return false;
  }

  const tag = active.tagName;
  if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
    return false;
  }

  return !!active.closest(FORM_EDITOR_PAGE_SELECTOR);
}

/**
 * @param {import('lexical').LexicalEditor} editor
 */
export function focusEditorIfAppropriate(editor) {
  if (isExternalFormEditorInputFocused(editor)) {
    return false;
  }

  const root = editor.getRootElement();
  if (root?.contains(document.activeElement)) {
    return false;
  }

  editor.focus();
  return true;
}
