/**
 * 두 줄 가로 구분선 — Lexical HorizontalRuleNode 와 별도 타입
 */
import { DecoratorNode } from 'lexical';

export class PolDoubleDividerNode extends DecoratorNode {
  static getType() {
    return 'pol-double-divider';
  }

  static clone(node) {
    return new PolDoubleDividerNode(node.__key);
  }

  static importJSON(serializedNode) {
    return $createPolDoubleDividerNode().updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      type: 'pol-double-divider',
      version: 1,
    };
  }

  createDOM() {
    const hr = document.createElement('hr');
    hr.className = 'pol-lex-hr pol-lex-hr--double';
    return hr;
  }

  updateDOM() {
    return false;
  }

  getTextContent() {
    return '\n';
  }

  decorate() {
    return null;
  }

  isInline() {
    return false;
  }

  static importDOM() {
    return {
      hr: (domNode) => {
        if (
          !domNode.classList.contains('pol-lex-hr--double') &&
          domNode.getAttribute('data-pol-divider') !== 'double'
        ) {
          return null;
        }
        return {
          conversion: () => ({ node: $createPolDoubleDividerNode() }),
          priority: 2,
        };
      },
    };
  }

  exportDOM() {
    const element = document.createElement('hr');
    element.className = 'pol-lex-hr pol-lex-hr--double';
    element.setAttribute('data-pol-divider', 'double');
    return { element };
  }
}

export function $createPolDoubleDividerNode() {
  return new PolDoubleDividerNode();
}

export function $isPolDoubleDividerNode(node) {
  return node instanceof PolDoubleDividerNode;
}
