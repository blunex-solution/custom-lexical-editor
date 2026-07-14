/**
 * Lexical Playground ExcalidrawNode (MIT) — JSX 포팅
 */
import { DecoratorNode } from 'lexical';
import React, { Suspense } from 'react';

const ExcalidrawEmbedded = React.lazy(
  () => import('../components/ExcalidrawEmbedded')
);

function $convertExcalidrawElement(domNode) {
  const excalidrawData = domNode.getAttribute('data-lexical-excalidraw-json');
  if (!excalidrawData) return null;
  const style = window.getComputedStyle(domNode);
  const heightStr = style.getPropertyValue('height');
  const widthStr = style.getPropertyValue('width');
  const height =
    !heightStr || heightStr === 'inherit' ? 'inherit' : parseInt(heightStr, 10);
  const width =
    !widthStr || widthStr === 'inherit' ? 'inherit' : parseInt(widthStr, 10);
  return { node: $createExcalidrawNode(excalidrawData, width, height) };
}

export class ExcalidrawNode extends DecoratorNode {
  __data;
  __width;
  __height;

  static getType() {
    return 'excalidraw';
  }

  static clone(node) {
    return new ExcalidrawNode(node.__data, node.__width, node.__height, node.__key);
  }

  static importJSON(serializedNode) {
    return new ExcalidrawNode(
      serializedNode.data,
      serializedNode.width ?? 'inherit',
      serializedNode.height ?? 'inherit'
    ).updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      data: this.__data,
      height: this.__height === 'inherit' ? undefined : this.__height,
      width: this.__width === 'inherit' ? undefined : this.__width,
    };
  }

  constructor(data = '[]', width = 'inherit', height = 'inherit', key) {
    super(key);
    this.__data = data;
    this.__width = width;
    this.__height = height;
  }

  createDOM(config) {
    const span = document.createElement('span');
    const className = config.theme?.image;
    if (className) span.className = className;
    return span;
  }

  updateDOM() {
    return false;
  }

  static importDOM() {
    return {
      span: (domNode) => {
        if (!domNode.hasAttribute('data-lexical-excalidraw-json')) return null;
        return { conversion: $convertExcalidrawElement, priority: 1 };
      },
    };
  }

  exportDOM(editor) {
    const element = document.createElement('span');
    element.style.display = 'inline-block';
    element.style.width =
      this.__width === 'inherit' ? 'inherit' : `${this.__width}px`;
    element.style.height =
      this.__height === 'inherit' ? 'inherit' : `${this.__height}px`;
    element.setAttribute('data-lexical-excalidraw-json', this.__data);
    const content = editor.getElementByKey(this.getKey());
    if (content) {
      const svg = content.querySelector('svg');
      if (svg) element.innerHTML = svg.outerHTML;
    }
    return { element };
  }

  setData(data) {
    const self = this.getWritable();
    self.__data = data;
    return self;
  }

  getData() {
    return this.getLatest().__data;
  }

  setWidth(width) {
    const self = this.getWritable();
    self.__width = width;
    return self;
  }

  setHeight(height) {
    const self = this.getWritable();
    self.__height = height;
    return self;
  }

  decorate() {
    return (
      <Suspense fallback={<div className="pol-lex-excal-embed-loading">Excalidraw…</div>}>
        <ExcalidrawEmbedded
          nodeKey={this.getKey()}
          data={this.__data}
          width={this.__width}
          height={this.__height}
        />
      </Suspense>
    );
  }
}

export function $createExcalidrawNode(data = '[]', width = 'inherit', height = 'inherit') {
  return new ExcalidrawNode(data, width, height);
}

export function $isExcalidrawNode(node) {
  return node instanceof ExcalidrawNode;
}
