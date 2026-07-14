/** 편집기 화면 DOM — 미리보기용 스냅샷 (HTML export 대신 라이브 DOM 복제) */

const PREVIEW_UI_EXCLUDE_SELECTOR = [
  '.pol-lex-table-block-control',
  '.table-cell-action-button-container',
  '.pol-lex-form-block-control',
  '.pol-lex-logo-title-header-control',
  '.pol-lex-layout-resize-gutter',
  '.pol-lex-table-drop-indicator',
  '.TableCellResizer__resizer',
  '.pol-lex-draggable-menu',
  '.pol-lex-draggable-picker',
  '.pol-lex-inline-image-align-btn',
  '.pol-lex-inline-image-drag-handle',
  '.pol-lex-image-resizer__handle',
].join(',');

const SELECTION_CLASS_NAMES = [
  'pol-lex-form-block--selected',
  'pol-lex-logo-title-header--selected',
  'pol-lex-table--cell-menu-active',
  'pol-lex-table-cell-selected',
  'pol-lex-table-cell--active',
];

function copyElementPresentation(source, target) {
  if (!(source instanceof HTMLElement) || !(target instanceof HTMLElement)) {
    return;
  }

  target.className = source.className;
  const style = source.getAttribute('style');
  if (style) {
    target.setAttribute('style', style);
  } else {
    target.removeAttribute('style');
  }

  for (const attr of source.attributes) {
    if (attr.name === 'class' || attr.name === 'style' || attr.name === 'contenteditable') {
      continue;
    }
    target.setAttribute(attr.name, attr.value);
  }
}

function stripSelectionState(root) {
  if (!(root instanceof HTMLElement)) {
    return;
  }

  SELECTION_CLASS_NAMES.forEach((className) => {
    root.querySelectorAll(`.${className}`).forEach((el) => {
      el.classList.remove(className);
    });
  });

  root.querySelectorAll('[data-pol-table-cell-selected]').forEach((el) => {
    el.removeAttribute('data-pol-table-cell-selected');
  });
}

export function sanitizePreviewCanvasClone(root) {
  if (!(root instanceof HTMLElement)) {
    return;
  }

  root.querySelectorAll(PREVIEW_UI_EXCLUDE_SELECTOR).forEach((el) => {
    el.remove();
  });
  stripSelectionState(root);

  root.querySelectorAll('.pol-lexical-content-editable').forEach((el) => {
    el.setAttribute('contenteditable', 'false');
    el.setAttribute('aria-readonly', 'true');
  });
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @returns {null | {
 *   canvasHtml: string,
 *   canvasClassName: string,
 *   canvasStyle: string,
 * }}
 */
export function captureLexicalEditorPreviewSnapshot(editor) {
  const editable = editor.getRootElement();
  const canvas = editable?.closest('.pol-lex-page-canvas');
  if (!(editable instanceof HTMLElement) || !(canvas instanceof HTMLElement)) {
    return null;
  }

  const canvasClone = canvas.cloneNode(true);
  if (!(canvasClone instanceof HTMLElement)) {
    return null;
  }

  sanitizePreviewCanvasClone(canvasClone);

  const editableClone = canvasClone.querySelector('.pol-lexical-content-editable');
  if (editableClone instanceof HTMLElement) {
    copyElementPresentation(editable, editableClone);
    editableClone.setAttribute('contenteditable', 'false');
    editableClone.setAttribute('aria-readonly', 'true');
  }

  return {
    canvasHtml: canvasClone.innerHTML,
    canvasClassName: canvas.className,
    canvasStyle: canvas.getAttribute('style') || '',
  };
}
