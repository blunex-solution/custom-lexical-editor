import { SKIP_SCROLL_INTO_VIEW_TAG } from 'lexical';

/** @typedef {{ isScrolling: boolean, scrollTop: number, timer: number, scrollParent: HTMLElement | null }} ScrollState */

/** @type {WeakMap<import('lexical').LexicalEditor, ScrollState>} */
const scrollStates = new WeakMap();

/** @type {WeakMap<import('lexical').LexicalEditor, Set<() => void>>} */
const scrollEndCallbacks = new WeakMap();

const SCROLL_IDLE_MS = 180;

/** @param {import('lexical').LexicalEditor} editor */
function getState(editor) {
  if (!scrollStates.has(editor)) {
    scrollStates.set(editor, {
      isScrolling: false,
      scrollTop: 0,
      timer: 0,
      scrollParent: null,
    });
  }
  return scrollStates.get(editor);
}

/** DOM→Lexical 동기화·export 등 사용자 스크롤을 건드리면 안 되는 update */
export const POL_BACKGROUND_UPDATE_OPTIONS = { tag: SKIP_SCROLL_INTO_VIEW_TAG };

/** @param {import('lexical').LexicalEditor} editor */
export function isEditorUserScrolling(editor) {
  return getState(editor).isScrolling === true;
}

/** @param {import('lexical').LexicalEditor} editor */
function runScrollEndCallbacks(editor) {
  const callbacks = scrollEndCallbacks.get(editor);
  if (!callbacks) {
    return;
  }
  callbacks.forEach((callback) => {
    try {
      callback();
    } catch {
      /* noop */
    }
  });
}

/**
 * 사용자 스크롤이 끝난 뒤 1회 실행
 * @returns {() => void} unsubscribe
 */
export function onEditorScrollEnd(editor, callback) {
  if (!scrollEndCallbacks.has(editor)) {
    scrollEndCallbacks.set(editor, new Set());
  }
  scrollEndCallbacks.get(editor).add(callback);
  return () => {
    scrollEndCallbacks.get(editor)?.delete(callback);
  };
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {HTMLElement} scrollParent
 */
export function markEditorUserScroll(editor, scrollParent) {
  const state = getState(editor);
  state.isScrolling = true;
  state.scrollParent = scrollParent;
  state.scrollTop = scrollParent.scrollTop;
  clearTimeout(state.timer);
  state.timer = window.setTimeout(() => {
    state.isScrolling = false;
    runScrollEndCallbacks(editor);
  }, SCROLL_IDLE_MS);
}

/** Lexical scrollIntoViewIfNeeded가 스크롤을 되돌리면 사용자 위치 복원 */
export function restoreEditorScrollIfUserScrolling(editor) {
  const state = getState(editor);
  if (!state.isScrolling || !state.scrollParent) {
    return;
  }
  const { scrollParent, scrollTop } = state;
  if (scrollParent.scrollTop !== scrollTop) {
    scrollParent.scrollTop = scrollTop;
  }
}
