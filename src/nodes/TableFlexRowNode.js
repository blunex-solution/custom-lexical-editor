import { addClassNamesToElement } from '@lexical/utils';
import { $isTableNode } from '@lexical/table';
import { ElementNode } from 'lexical';

import { isHydratingFromSaved } from '../utils/EditorBootstrap';
import { $isTableWrapNode } from './TableWrapNode';

function $convertTableFlexRowElement(domNode) {
  if (!domNode.hasAttribute('data-lexical-table-flex-row')) {
    return null;
  }
  const docHeader = domNode.getAttribute('data-doc-header-row') === '1';
  return { node: $createTableFlexRowNode(docHeader) };
}

export class TableFlexRowNode extends ElementNode {
  __docHeader;

  static getType() {
    return 'pol-table-flex-row';
  }

  static clone(node) {
    return new TableFlexRowNode(node.__docHeader, node.__key);
  }

  constructor(docHeader = false, key) {
    super(key);
    this.__docHeader = Boolean(docHeader);
  }

  createDOM(config) {
    const dom = document.createElement('div');
    dom.setAttribute('data-lexical-table-flex-row', 'true');
    if (this.__docHeader) {
      dom.setAttribute('data-doc-header-row', '1');
      dom.classList.add('pol-lex-table-flex-row--doc-header');
    }
    addClassNamesToElement(dom, 'pol-lex-table-flex-row', config.theme?.tableFlexRow);
    return dom;
  }

  updateDOM(prevNode) {
    if (!(prevNode instanceof TableFlexRowNode)) {
      return false;
    }
    return prevNode.__docHeader !== this.__docHeader;
  }

  exportDOM() {
    const element = document.createElement('div');
    element.setAttribute('data-lexical-table-flex-row', 'true');
    element.className = 'pol-lex-table-flex-row';
    if (this.__docHeader) {
      element.setAttribute('data-doc-header-row', '1');
      element.classList.add('pol-lex-table-flex-row--doc-header');
    }
    return { element };
  }

  static importDOM() {
    return {
      div: (domNode) => {
        if (!domNode.hasAttribute('data-lexical-table-flex-row')) {
          return null;
        }
        return {
          conversion: $convertTableFlexRowElement,
          priority: 2,
        };
      },
    };
  }

  static importJSON(serializedNode) {
    return $createTableFlexRowNode(Boolean(serializedNode.docHeader)).updateFromJSON(
      serializedNode,
    );
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      docHeader: this.__docHeader,
    };
  }

  isDocHeaderRow() {
    return this.getLatest().__docHeader;
  }

  setDocHeaderRow(value) {
    const self = this.getWritable();
    self.__docHeader = Boolean(value);
  }

  isShadowRoot() {
    return false;
  }

  canBeEmpty() {
    return false;
  }
}

export function $createTableFlexRowNode(docHeader = false) {
  return new TableFlexRowNode(docHeader);
}

export function $isTableFlexRowNode(node) {
  return node instanceof TableFlexRowNode;
}

export function $isValidFlexRowChild(node) {
  if ($isTableWrapNode(node)) {
    return node.getMode() === 'inline';
  }
  return $isTableNode(node);
}

export function $assertTableFlexRowStructure(rowNode) {
  if (isHydratingFromSaved()) {
    return;
  }

  const children = rowNode.getChildren();
  const nestedFlexRows = children.filter($isTableFlexRowNode);
  if (nestedFlexRows.length) {
    nestedFlexRows.forEach((nestedRow) => {
      nestedRow.remove();
      rowNode.insertAfter(nestedRow);
    });
    return;
  }

  if (children.length === 0) {
    rowNode.remove();
    return;
  }
  if (!children.every($isValidFlexRowChild)) {
    for (const child of children) {
      rowNode.insertBefore(child);
    }
    rowNode.remove();
    return;
  }
  if (children.length === 1) {
    const only = children[0];
    rowNode.replace(only);
  }
}
