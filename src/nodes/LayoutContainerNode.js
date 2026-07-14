/**
 * Lexical Playground LayoutContainerNode (MIT) — 열 레이아웃
 */
import { addClassNamesToElement } from '@lexical/utils';
import { ElementNode } from 'lexical';

import { normalizeLayoutTemplate } from '../utils/LayoutResizeUtils';

const LOGO_TITLE_HEADER_KIND = 'logo-title-header';

function $convertLayoutContainerElement(domNode) {
  const templateColumns =
    domNode.style.gridTemplateColumns ||
    domNode.getAttribute('data-template-columns') ||
    '';
  if (!templateColumns && !domNode.hasAttribute('data-lexical-layout-container')) {
    return null;
  }
  const node = $createLayoutContainerNode(
    normalizeLayoutTemplate(templateColumns || '1fr 1fr'),
  );
  return { node };
}

function copyLogoTitleHeaderExportAttrs(sourceEl, targetEl) {
  const layoutKind = sourceEl.getAttribute('data-pol-layout');
  if (!layoutKind) {
    return;
  }
  targetEl.setAttribute('data-pol-layout', layoutKind);
  if (layoutKind === LOGO_TITLE_HEADER_KIND) {
    targetEl.setAttribute('data-form-snippet', layoutKind);
    targetEl.setAttribute('data-pol-form-block', layoutKind);
    const sideWidth = sourceEl.getAttribute('data-pol-logo-side-width');
    if (sideWidth) {
      targetEl.setAttribute('data-pol-logo-side-width', sideWidth);
    }
  }
}

function copyLayoutBlockExportAttrs(sourceEl, targetEl) {
  const layoutBlock = sourceEl.getAttribute('data-pol-layout-block');
  if (!layoutBlock) {
    return;
  }
  targetEl.setAttribute('data-pol-layout-block', layoutBlock);
  targetEl.setAttribute('data-form-snippet', layoutBlock);
  targetEl.setAttribute('data-pol-form-block', layoutBlock);
  const split = sourceEl.getAttribute('data-layout-split');
  if (split) {
    targetEl.setAttribute('data-layout-split', split);
  }
}

export class LayoutContainerNode extends ElementNode {
  __templateColumns;

  constructor(templateColumns, key) {
    super(key);
    this.__templateColumns = normalizeLayoutTemplate(templateColumns);
  }

  static getType() {
    return 'pol-layout-container';
  }

  static clone(node) {
    return new LayoutContainerNode(node.__templateColumns, node.__key);
  }

  createDOM(config) {
    const dom = document.createElement('div');
    dom.style.gridTemplateColumns = this.__templateColumns;
    dom.style.width = '100%';
    dom.style.maxWidth = '100%';
    dom.style.boxSizing = 'border-box';
    dom.setAttribute('data-lexical-layout-container', 'true');
    dom.setAttribute('data-template-columns', this.__templateColumns);
    if (typeof config.theme.layoutContainer === 'string') {
      addClassNamesToElement(dom, config.theme.layoutContainer);
    }
    return dom;
  }

  exportDOM(editor) {
    const element = document.createElement('div');
    let templateColumns = this.__templateColumns;

    if (editor) {
      const liveDom = editor.getElementByKey(this.getKey());
      if (liveDom instanceof HTMLElement) {
        templateColumns = normalizeLayoutTemplate(
          liveDom.style.gridTemplateColumns ||
            liveDom.getAttribute('data-template-columns') ||
            templateColumns,
        );
        copyLogoTitleHeaderExportAttrs(liveDom, element);
        copyLayoutBlockExportAttrs(liveDom, element);
      }
    }

    templateColumns = normalizeLayoutTemplate(templateColumns);

    element.style.gridTemplateColumns = templateColumns;
    element.style.width = '100%';
    element.style.maxWidth = '100%';
    element.style.boxSizing = 'border-box';
    element.setAttribute('data-lexical-layout-container', 'true');
    element.setAttribute('data-template-columns', templateColumns);
    element.className = 'pol-lex-layout-container';
    return { element };
  }

  updateDOM(prevNode, dom) {
    if (prevNode.__templateColumns !== this.__templateColumns) {
      dom.style.gridTemplateColumns = this.__templateColumns;
      dom.setAttribute('data-template-columns', this.__templateColumns);
    }
    dom.style.width = '100%';
    dom.style.maxWidth = '100%';
    dom.style.boxSizing = 'border-box';
    return false;
  }

  static importDOM() {
    return {
      div: (domNode) => {
        if (!domNode.hasAttribute('data-lexical-layout-container')) {
          return null;
        }
        return {
          conversion: $convertLayoutContainerElement,
          priority: 2,
        };
      },
    };
  }

  static importJSON(serializedNode) {
    return $createLayoutContainerNode(serializedNode.templateColumns).updateFromJSON(
      serializedNode
    );
  }

  updateFromJSON(serializedNode) {
    return super
      .updateFromJSON(serializedNode)
      .setTemplateColumns(serializedNode.templateColumns);
  }

  isShadowRoot() {
    return true;
  }

  canBeEmpty() {
    return false;
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      templateColumns: this.__templateColumns,
    };
  }

  getTemplateColumns() {
    return this.getLatest().__templateColumns;
  }

  setTemplateColumns(templateColumns) {
    const self = this.getWritable();
    self.__templateColumns = normalizeLayoutTemplate(templateColumns);
    return self;
  }
}

export function $createLayoutContainerNode(templateColumns = '1fr 1fr') {
  return new LayoutContainerNode(templateColumns);
}

export function $isLayoutContainerNode(node) {
  return node instanceof LayoutContainerNode;
}
