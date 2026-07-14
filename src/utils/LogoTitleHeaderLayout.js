/**
 * 로고 + 제목 헤더 — 이미지 너비에 맞춰 3열 그리드(좌·우 동일) 동기화
 */
import {
  $getNearestNodeFromDOMNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
} from 'lexical';

import { isExternalFormEditorInputFocused } from './EditorFocus';
import { $isLayoutContainerNode } from '../nodes/LayoutContainerNode';
import { $isLayoutItemNode } from '../nodes/LayoutItemNode';
import { $isInlineImageNode } from '../nodes/InlineImageNode';
import { normalizeLayoutTemplate } from './LayoutResizeUtils';

/** @type {WeakMap<import('lexical').LexicalEditor, { container: HTMLElement, template: string }>} */
const pendingTemplatePersist = new WeakMap();

export const LOGO_TITLE_LAYOUT_KIND = 'logo-title-header';

const MIN_SIDE_WIDTH = 48;
const SIDE_PADDING = 4;

function readTitleInlineStyleFromDom(titleItemEl) {
  if (!(titleItemEl instanceof HTMLElement)) {
    return null;
  }

  const styledSpan =
    titleItemEl.querySelector('span[style*="font-size"]') ||
    titleItemEl.querySelector('span[style]');
  if (styledSpan instanceof HTMLElement) {
    const style = styledSpan.getAttribute('style')?.trim();
    if (style) {
      return style;
    }
  }

  const paragraph = titleItemEl.querySelector('.pol-lex-paragraph, p');
  if (paragraph instanceof HTMLElement) {
    const style = paragraph.getAttribute('style')?.trim();
    if (style && /font-size\s*:/i.test(style)) {
      return style;
    }
  }

  return null;
}

/** 저장 HTML에서 로고+제목 블록별 제목 inline style 추출 */
export function parseLogoTitleHeaderTextStylesFromHtml(htmlString) {
  const trimmed = (htmlString || '').trim();
  if (!trimmed) {
    return [];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<div id="pol-logo-title-style-wrap">${trimmed}</div>`,
    'text/html',
  );
  const wrap = doc.getElementById('pol-logo-title-style-wrap');
  if (!wrap) {
    return [];
  }

  const styles = [];

  wrap
    .querySelectorAll(`[data-pol-layout="${LOGO_TITLE_LAYOUT_KIND}"]`)
    .forEach((container) => {
      const items = container.querySelectorAll(
        ':scope > [data-lexical-layout-item="true"]',
      );
      styles.push(readTitleInlineStyleFromDom(items[1]));
    });

  wrap
    .querySelectorAll(`table[data-form-snippet="${LOGO_TITLE_LAYOUT_KIND}"]`)
    .forEach((table) => {
      const cells = table.querySelectorAll('td, th');
      styles.push(readTitleInlineStyleFromDom(cells[1] || cells[0]));
    });

  return styles;
}

function $isLogoTitleHeaderContainerNode(node) {
  if (!$isLayoutContainerNode(node)) {
    return false;
  }

  const items = node.getChildren().filter($isLayoutItemNode);
  if (items.length !== 3) {
    return false;
  }

  const spacerBlock = items[2].getFirstChild();
  if (!$isElementNode(spacerBlock) || spacerBlock.getTextContent()?.trim()) {
    return false;
  }

  return $isElementNode(items[1].getFirstChild());
}

function $applyInlineStyleToLayoutItemTitle(layoutItem, cssText) {
  if (!$isLayoutItemNode(layoutItem) || !cssText) {
    return;
  }

  for (const block of layoutItem.getChildren()) {
    if (!$isElementNode(block)) {
      continue;
    }
    for (const child of block.getChildren()) {
      if ($isTextNode(child)) {
        child.setStyle(cssText);
        return;
      }
    }
  }
}

/** HTML 로드 후 — 저장된 제목 inline style을 Lexical TextNode에 복원 */
export function hydrateLogoTitleHeaderTextStylesFromHtml(editor, htmlString) {
  const styleList = parseLogoTitleHeaderTextStylesFromHtml(htmlString);
  if (!styleList.some(Boolean)) {
    return;
  }

  editor.update(() => {
    let styleIndex = 0;
    const stack = [$getRoot()];

    while (stack.length) {
      const node = stack.pop();
      if (!node) {
        continue;
      }

      if ($isLogoTitleHeaderContainerNode(node)) {
        const items = node.getChildren().filter($isLayoutItemNode);
        const titleStyle = styleList[styleIndex++];
        if (titleStyle && items[1]) {
          $applyInlineStyleToLayoutItemTitle(items[1], titleStyle);
        }
        continue;
      }

      if ($isElementNode(node)) {
        const children = node.getChildren();
        for (let i = children.length - 1; i >= 0; i -= 1) {
          stack.push(children[i]);
        }
      }
    }
  });
}

/** @param {import('lexical').LexicalEditor} editor */
export function scheduleHydrateLogoTitleHeaderTextStyles(editor, htmlString) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      hydrateLogoTitleHeaderTextStylesFromHtml(editor, htmlString);
    });
  });
}

export function buildLogoTitleGridTemplate(sideWidthPx) {
  const side = Math.max(MIN_SIDE_WIDTH, Math.round(sideWidthPx));
  return `${side}px minmax(0, 1fr) ${side}px`;
}

export function isLogoTitleHeaderContainer(el) {
  return (
    el instanceof HTMLElement &&
    el.getAttribute('data-pol-layout') === LOGO_TITLE_LAYOUT_KIND
  );
}

function detectAndMarkLogoTitleHeaderContainer(el) {
  if (!(el instanceof HTMLElement)) {
    return null;
  }
  if (isLogoTitleHeaderContainer(el)) {
    return el;
  }
  if (!el.hasAttribute('data-lexical-layout-container')) {
    return null;
  }

  const items = el.querySelectorAll(':scope > [data-lexical-layout-item="true"]');
  if (items.length !== 3) {
    return null;
  }

  const logoItem = items[0];
  const titleItem = items[1];
  const spacerItem = items[2];
  const hasLogo =
    logoItem.querySelector('.pol-lex-inline-image-wrap') ||
    logoItem.querySelector('.pol-lex-paragraph');
  const hasTitle = titleItem.querySelector('.pol-lex-paragraph');
  const spacerPara = spacerItem.querySelector('.pol-lex-paragraph');
  const isSpacerEmpty = !spacerPara?.textContent?.trim();

  if (hasLogo && hasTitle && isSpacerEmpty) {
    el.setAttribute('data-pol-layout', LOGO_TITLE_LAYOUT_KIND);
    el.setAttribute('data-pol-form-block', LOGO_TITLE_LAYOUT_KIND);
    if (!el.hasAttribute('data-form-snippet')) {
      el.setAttribute('data-form-snippet', LOGO_TITLE_LAYOUT_KIND);
    }
    return el;
  }

  return null;
}

/** @param {HTMLElement | null | undefined} startEl */
export function findLogoTitleHeaderContainerFromDom(startEl) {
  let el = startEl;
  while (el) {
    const detected = detectAndMarkLogoTitleHeaderContainer(el);
    if (detected) {
      return detected;
    }
    el = el.parentElement;
  }
  return null;
}

/** @param {import('lexical').LexicalEditor} editor */
export function findLogoTitleHeaderContainerFromEditor(editor) {
  const root = editor.getRootElement();
  if (!root) {
    return null;
  }

  let startDom = null;

  editor.getEditorState().read(() => {
    const selection = $getSelection();
    if (!$isRangeSelection(selection)) {
      return;
    }
    const node = selection.anchor.getNode();
    startDom = editor.getElementByKey(node.getKey());
  });

  if (!(startDom instanceof HTMLElement)) {
    const nativeSelection = window.getSelection?.();
    const anchor = nativeSelection?.anchorNode;
    if (anchor instanceof HTMLElement) {
      startDom = anchor;
    } else if (anchor?.parentElement instanceof HTMLElement) {
      startDom = anchor.parentElement;
    }
  }

  return findLogoTitleHeaderContainerFromDom(startDom);
}

function resolveLogoImageWidthPx(logoItemEl, preferredImageWidthPx) {
  if (typeof preferredImageWidthPx === 'number' && preferredImageWidthPx > 0) {
    return preferredImageWidthPx;
  }

  const image = logoItemEl.querySelector?.('.pol-lex-inline-image');
  if (image instanceof HTMLImageElement) {
    const inlineWidth = Number.parseFloat(image.style.width);
    if (Number.isFinite(inlineWidth) && inlineWidth > 0) {
      return inlineWidth;
    }
    const rectWidth = image.getBoundingClientRect().width;
    if (rectWidth > 0) {
      return rectWidth;
    }
  }

  const imageWrap = logoItemEl.querySelector?.('.pol-lex-inline-image-wrap');
  if (imageWrap instanceof HTMLElement) {
    const wrapWidth = imageWrap.getBoundingClientRect().width;
    if (wrapWidth > 0) {
      return wrapWidth;
    }
  }

  return MIN_SIDE_WIDTH;
}

/** @param {HTMLElement | null | undefined} logoItemEl @param {number} [preferredImageWidthPx] */
export function measureLogoSideWidth(logoItemEl, preferredImageWidthPx) {
  if (!(logoItemEl instanceof HTMLElement)) {
    return MIN_SIDE_WIDTH;
  }

  const image = logoItemEl.querySelector('.pol-lex-inline-image');
  if (image instanceof HTMLImageElement) {
    const imageWidth = resolveLogoImageWidthPx(logoItemEl, preferredImageWidthPx);
    return Math.max(MIN_SIDE_WIDTH, Math.ceil(imageWidth) + SIDE_PADDING);
  }

  const paragraph = logoItemEl.querySelector('.pol-lex-paragraph');
  if (paragraph instanceof HTMLElement) {
    return Math.max(
      MIN_SIDE_WIDTH,
      Math.ceil(paragraph.scrollWidth) + SIDE_PADDING,
    );
  }

  return Math.max(MIN_SIDE_WIDTH, Math.ceil(logoItemEl.getBoundingClientRect().width));
}

export function applyLogoTitleHeaderGrid(containerEl, sideWidthPx) {
  if (!(containerEl instanceof HTMLElement)) return;
  const template = buildLogoTitleGridTemplate(sideWidthPx);
  containerEl.style.gridTemplateColumns = template;
  containerEl.setAttribute('data-template-columns', template);
  containerEl.setAttribute(
    'data-pol-logo-side-width',
    String(Math.max(MIN_SIDE_WIDTH, Math.round(sideWidthPx))),
  );
}

export function syncLogoTitleHeaderLayoutDom(containerEl) {
  if (!(containerEl instanceof HTMLElement)) return;
  const logoItem = containerEl.querySelector(
    ':scope > [data-lexical-layout-item="true"]',
  );
  if (!(logoItem instanceof HTMLElement)) return;
  applyLogoTitleHeaderGrid(containerEl, measureLogoSideWidth(logoItem));
}

/** @param {import('lexical').LexicalEditor} editor */
export function isExternalEditorFocus(editor) {
  return isExternalFormEditorInputFocused(editor);
}

/** @param {import('lexical').LexicalEditor} editor */
export function flushPendingLogoTitleLayoutPersist(editor) {
  const pending = pendingTemplatePersist.get(editor);
  if (!pending) {
    return;
  }
  if (isExternalEditorFocus(editor)) {
    return;
  }
  pendingTemplatePersist.delete(editor);
  persistLogoTitleLayoutTemplate(editor, pending.container, pending.template);
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {HTMLElement} container
 * @param {string} template
 */
function persistLogoTitleLayoutTemplate(editor, container, template) {
  if (isExternalEditorFocus(editor)) {
    pendingTemplatePersist.set(editor, { container, template });
    return false;
  }

  let selectionSnapshot = null;
  editor.getEditorState().read(() => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      selectionSnapshot = selection.clone();
    }
  });

  editor.update(() => {
    const containerNode = $getNearestNodeFromDOMNode(container);
    if ($isLayoutContainerNode(containerNode)) {
      containerNode.setTemplateColumns(template);
    }
    if (selectionSnapshot) {
      try {
        $setSelection(selectionSnapshot);
      } catch {
        /* selection node가 갱신 중이면 무시 */
      }
    }
  });

  return true;
}

/** @param {import('lexical').LexicalEditor} editor */
export function bindLogoTitleLayoutPersistFlush(editor) {
  const onFocusIn = () => {
    flushPendingLogoTitleLayoutPersist(editor);
  };

  const bindRoot = (root) => {
    root?.addEventListener('focusin', onFocusIn);
  };

  bindRoot(editor.getRootElement());

  return editor.registerRootListener((nextRoot, prevRoot) => {
    prevRoot?.removeEventListener('focusin', onFocusIn);
    bindRoot(nextRoot);
  });
}

export function syncLogoTitleHeaderLayoutDomFromImageWrap(
  imageWrapEl,
  preferredImageWidthPx,
) {
  const container = findLogoTitleHeaderContainerFromDom(imageWrapEl);
  if (!container) return false;

  const logoItem = container.querySelector(':scope > [data-lexical-layout-item="true"]');
  const sideWidth = measureLogoSideWidth(
    logoItem instanceof HTMLElement ? logoItem : imageWrapEl.parentElement,
    preferredImageWidthPx,
  );
  applyLogoTitleHeaderGrid(container, sideWidth);
  return true;
}

/** @param {import('lexical').LexicalEditor} editor */
export function syncLogoTitleHeaderLayoutForImageWrap(
  editor,
  imageWrapEl,
  preferredImageWidthPx,
) {
  if (!syncLogoTitleHeaderLayoutDomFromImageWrap(imageWrapEl, preferredImageWidthPx)) {
    return false;
  }

  const container = findLogoTitleHeaderContainerFromDom(imageWrapEl);
  if (!container) return false;

  const logoItem = container.querySelector(':scope > [data-lexical-layout-item="true"]');
  const sideWidth = measureLogoSideWidth(
    logoItem instanceof HTMLElement ? logoItem : imageWrapEl.parentElement,
    preferredImageWidthPx,
  );
  const template = buildLogoTitleGridTemplate(sideWidth);
  persistLogoTitleLayoutTemplate(editor, container, template);

  return true;
}

/** @param {import('lexical').LexicalEditor} editor */
export function $syncLogoTitleHeaderLayoutForImageNode(editor, imageNode) {
  if (!imageNode || !$isInlineImageNode(imageNode)) return false;

  const dom = editor.getElementByKey(imageNode.getKey());
  const wrap =
    dom?.closest?.('.pol-lex-inline-image-wrap') ||
    dom?.parentElement?.closest?.('.pol-lex-inline-image-wrap');
  if (!(wrap instanceof HTMLElement)) return false;

  return syncLogoTitleHeaderLayoutForImageWrap(editor, wrap);
}

/** HTML 로드·저장 후 — DOM 그리드 + Lexical 노드 templateColumns 동기화 */
export function syncAllLogoTitleHeaderLayouts(root) {
  if (!(root instanceof HTMLElement)) {
    return;
  }

  root.querySelectorAll('[data-lexical-layout-container="true"]').forEach((container) => {
    detectAndMarkLogoTitleHeaderContainer(container);
  });

  root
    .querySelectorAll(`[data-pol-layout="${LOGO_TITLE_LAYOUT_KIND}"]`)
    .forEach((container) => {
      if (container instanceof HTMLElement) {
        syncLogoTitleHeaderLayoutDom(container);
      }
    });
}

/** @param {import('lexical').LexicalEditor} editor */
export function scheduleHydrateLogoTitleHeaderLayouts(editor) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (isExternalFormEditorInputFocused(editor)) {
        return;
      }

      const root = editor.getRootElement();
      if (!root) {
        return;
      }

      syncAllLogoTitleHeaderLayouts(root);

      root
        .querySelectorAll(`[data-pol-layout="${LOGO_TITLE_LAYOUT_KIND}"]`)
        .forEach((container) => {
          if (!(container instanceof HTMLElement)) {
            return;
          }
          const template = normalizeLayoutTemplate(
            container.style.gridTemplateColumns ||
              container.getAttribute('data-template-columns') ||
              '',
          );
          if (template) {
            persistLogoTitleLayoutTemplate(editor, container, template);
          }
        });
    });
  });
}
