/** 에디터별 한글·일본어 등 IME 조합 중 여부 (조합 중 React setState·DOM·update 금지) */
const composingEditors = new WeakMap();
/** @type {WeakMap<import('lexical').LexicalEditor, Set<() => void>>} */
const compositionEndCallbacks = new WeakMap();

/** @param {import('lexical').LexicalEditor} editor */
export function setEditorComposing(editor, isComposing) {
  composingEditors.set(editor, isComposing);
  if (!isComposing) {
    runEditorCompositionEndCallbacks(editor);
  }
}

/** @param {import('lexical').LexicalEditor} editor */
export function isEditorComposing(editor) {
  return composingEditors.get(editor) === true;
}

/** @param {import('lexical').LexicalEditor} editor */
export function isTargetInsideEditor(editor, target) {
  const root = editor.getRootElement();
  return !!(root && target instanceof Node && root.contains(target));
}

/**
 * IME 조합 종료 후 1회 실행 (레이아웃·저장 지연)
 * @returns {() => void} unsubscribe
 */
export function onEditorCompositionEnd(editor, callback) {
  if (!compositionEndCallbacks.has(editor)) {
    compositionEndCallbacks.set(editor, new Set());
  }
  compositionEndCallbacks.get(editor).add(callback);
  return () => {
    compositionEndCallbacks.get(editor)?.delete(callback);
  };
}

/** @param {import('lexical').LexicalEditor} editor */
export function runEditorCompositionEndCallbacks(editor) {
  const callbacks = compositionEndCallbacks.get(editor);
  if (!callbacks?.size) return;
  callbacks.forEach((callback) => {
    try {
      callback();
    } catch {
      /* ignore */
    }
  });
}

/**
 * 조합 중에는 실행하지 않는 update 리스너
 * @param {import('lexical').LexicalEditor} editor
 */
export function registerUpdateListenerUnlessComposing(editor, listener) {
  return editor.registerUpdateListener((payload) => {
    if (isEditorComposing(editor)) return;
    listener(payload);
  });
}
