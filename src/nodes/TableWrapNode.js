/**
 * 표를 글 사이·한 줄 나란히 배치하기 위한 래퍼
 * @typedef {'block'|'inline'|'float-left'|'float-right'} TableWrapMode
 */
import { addClassNamesToElement } from '@lexical/utils';
import { $isTableNode } from '@lexical/table';
import { ElementNode } from 'lexical';

import { $isTemplateApprovalLineNode } from './TemplateApprovalLineNode';
import { isHydratingFromSaved } from '../utils/EditorBootstrap';

const VALID_MODES = new Set(['block', 'inline', 'float-left', 'float-right']);

function normalizeMode(mode) {
  return VALID_MODES.has(mode) ? mode : 'block';
}

function $convertTableWrapElement(domNode) {
  const mode = normalizeMode(
    domNode.getAttribute('data-lexical-table-wrap') || 'block'
  );
  return { node: $createTableWrapNode(mode) };
}

export class TableWrapNode extends ElementNode {
  __mode;

  constructor(mode = 'block', key) {
    super(key);
    this.__mode = normalizeMode(mode);
  }

  static getType() {
    return 'pol-table-wrap';
  }

  static clone(node) {
    return new TableWrapNode(node.__mode, node.__key);
  }

  createDOM(config) {
    const dom = document.createElement('div');
    dom.setAttribute('data-lexical-table-wrap', this.__mode);
    const themeClass = config.theme?.tableWrap;
    const modeClass = `pol-lex-table-wrap--${this.__mode}`;
    addClassNamesToElement(dom, 'pol-lex-table-wrap', modeClass, themeClass);
    return dom;
  }

  updateDOM(prevNode, dom) {
    if (prevNode.__mode !== this.__mode) {
      dom.setAttribute('data-lexical-table-wrap', this.__mode);
      dom.className = '';
      addClassNamesToElement(
        dom,
        'pol-lex-table-wrap',
        `pol-lex-table-wrap--${this.__mode}`
      );
    }
    return false;
  }

  exportDOM() {
    const element = document.createElement('div');
    element.setAttribute('data-lexical-table-wrap', this.__mode);
    element.className = `pol-lex-table-wrap pol-lex-table-wrap--${this.__mode}`;
    return { element };
  }

  static importDOM() {
    return {
      div: (domNode) => {
        if (!domNode.hasAttribute('data-lexical-table-wrap')) {
          return null;
        }
        return {
          conversion: $convertTableWrapElement,
          priority: 2,
        };
      },
    };
  }

  static importJSON(serializedNode) {
    return $createTableWrapNode(serializedNode.mode).updateFromJSON(serializedNode);
  }

  updateFromJSON(serializedNode) {
    return super.updateFromJSON(serializedNode).setMode(serializedNode.mode);
  }

  isShadowRoot() {
    return false;
  }

  canBeEmpty() {
    return false;
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      mode: this.__mode,
    };
  }

  getMode() {
    return this.getLatest().__mode;
  }

  setMode(mode) {
    const self = this.getWritable();
    self.__mode = normalizeMode(mode);
    return self;
  }
}

export function $createTableWrapNode(mode = 'block') {
  return new TableWrapNode(mode);
}

export function $isTableWrapNode(node) {
  return node instanceof TableWrapNode;
}

export function $assertTableWrapHasTable(wrapNode) {
  if (isHydratingFromSaved()) {
    return true;
  }

  const children = wrapNode.getChildren();
  if (children.length !== 1) {
    for (const child of children) {
      wrapNode.insertBefore(child);
    }
    wrapNode.remove();
    return false;
  }
  const child = children[0];
  if (!$isTableNode(child) && !$isTemplateApprovalLineNode(child)) {
    for (const childNode of children) {
      wrapNode.insertBefore(childNode);
    }
    wrapNode.remove();
    return false;
  }
  return true;
}
