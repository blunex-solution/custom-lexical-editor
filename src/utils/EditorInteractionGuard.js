/** 양식 편집 — 드래그·리사이즈 중 무거운 작업(HTML export, 쪽 구분선 등) 지연 */

const pauseCounts = new WeakMap();

/** @type {() => string | null} */
let activeTableBlockDragKeyGetter = () => null;

/** @param {() => string | null} getter */
export function registerActiveTableBlockDragKeyGetter(getter) {
  activeTableBlockDragKeyGetter = getter;
}

/** @param {import('lexical').LexicalEditor} editor */
export function pauseEditorHeavyWork(editor) {
  const count = (pauseCounts.get(editor) || 0) + 1;
  pauseCounts.set(editor, count);
  return () => {
    const next = (pauseCounts.get(editor) || 1) - 1;
    if (next <= 0) {
      pauseCounts.delete(editor);
    } else {
      pauseCounts.set(editor, next);
    }
  };
}

/** @param {import('lexical').LexicalEditor} editor */
export function isEditorHeavyWorkPaused(editor) {
  return (pauseCounts.get(editor) || 0) > 0;
}

/** @param {import('lexical').LexicalEditor} editor */
export function isEditorLayoutInteractionActive(editor) {
  if (activeTableBlockDragKeyGetter()) {
    return true;
  }
  if (isEditorHeavyWorkPaused(editor)) {
    return true;
  }
  const root = editor.getRootElement();
  if (!root) {
    return false;
  }
  const scope =
    root.closest('.pol-lex-page-canvas') ||
    root.closest('.pol-lexical-editor-root') ||
    root;
  return !!scope.querySelector(
    '.pol-lex-layout-container--resizing, .pol-lex-table-block-control--dragging, .pol-lex-layout-split-handle.is-dragging',
  );
}

/** @param {import('lexical').LexicalEditor} editor */
export function shouldDeferEditorHeavyWork(editor) {
  return isEditorLayoutInteractionActive(editor);
}
