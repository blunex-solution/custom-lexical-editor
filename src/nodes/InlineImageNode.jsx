/**
 * Lexical Playground InlineImageNode (MIT) — 캡션 없이 단순화
 */
import { DecoratorNode } from 'lexical';
import React, { Suspense } from 'react';

import {
  getInlineImageAlignMargins,
  normalizeInlineImageAlign,
} from '../utils/InlineImageAlign';

const InlineImageComponent = React.lazy(
  () => import('../components/InlineImageComponent')
);

function $convertInlineImageElement(domNode) {
  if (domNode.nodeName !== 'IMG') return null;
  const src = domNode.getAttribute('src');
  if (!src) return null;
  const altText = domNode.getAttribute('alt') || '';
  const widthAttr = domNode.getAttribute('width');
  const heightAttr = domNode.getAttribute('height');
  const styleWidth = domNode.style?.width;
  const styleHeight = domNode.style?.height;
  let width =
    widthAttr && widthAttr !== 'inherit' ? parseInt(widthAttr, 10) : 'inherit';
  let height =
    heightAttr && heightAttr !== 'inherit' ? parseInt(heightAttr, 10) : 'inherit';
  if (width === 'inherit' && styleWidth?.endsWith('px')) {
    width = parseInt(styleWidth, 10);
  }
  if (height === 'inherit' && styleHeight?.endsWith('px')) {
    height = parseInt(styleHeight, 10);
  }

  let align = 'left';
  const dataAlign = domNode.getAttribute('data-pol-image-align');
  if (dataAlign === 'center' || dataAlign === 'right') {
    align = dataAlign;
  } else {
    const ml = domNode.style?.marginLeft;
    const mr = domNode.style?.marginRight;
    if (ml === 'auto' && mr === 'auto') align = 'center';
    else if (ml === 'auto' && (mr === '0px' || mr === '0')) align = 'right';
  }

  const userSized =
    domNode.getAttribute('data-pol-image-user-sized') === '1' ||
    width !== 'inherit';

  return {
    node: $createInlineImageNode({ src, altText, width, height, align, userSized }),
  };
}

export class InlineImageNode extends DecoratorNode {
  __src;
  __altText;
  __width;
  __height;
  __align;
  __userSized;

  static getType() {
    return 'inline-image';
  }

  static clone(node) {
    return new InlineImageNode(
      node.__src,
      node.__altText,
      node.__width,
      node.__height,
      node.__align,
      node.__userSized,
      node.__key,
    );
  }

  static importJSON(serializedNode) {
    const width = serializedNode.width ?? 'inherit';
    return $createInlineImageNode({
      src: serializedNode.src,
      altText: serializedNode.altText,
      width,
      height: serializedNode.height ?? 'inherit',
      align: serializedNode.align,
      userSized:
        serializedNode.userSized === true ||
        (width !== 'inherit' && width !== undefined),
    }).updateFromJSON(serializedNode);
  }

  exportJSON() {
    return {
      ...super.exportJSON(),
      altText: this.__altText,
      height: this.__height === 'inherit' ? undefined : this.__height,
      src: this.__src,
      width: this.__width === 'inherit' ? undefined : this.__width,
      align: this.__align,
      userSized: this.__userSized,
    };
  }

  constructor(src, altText, width, height, align, userSized = false, key) {
    super(key);
    this.__src = src;
    this.__altText = altText || '';
    this.__width = width ?? 'inherit';
    this.__height = height ?? 'inherit';
    this.__align = normalizeInlineImageAlign(align);
    this.__userSized = userSized === true;
  }

  exportDOM() {
    const img = document.createElement('img');
    img.setAttribute('src', this.__src);
    img.setAttribute('alt', this.__altText);
    img.className = 'pol-lex-inline-image';
    img.style.display = 'block';
    img.style.objectFit = 'contain';
    const margins = getInlineImageAlignMargins(this.__align);
    img.style.marginLeft = margins.marginLeft;
    img.style.marginRight = margins.marginRight;
    img.setAttribute('data-pol-image-align', this.__align);
    const hasWidth = this.__width !== 'inherit' && typeof this.__width === 'number';
    const hasHeight =
      this.__height !== 'inherit' && typeof this.__height === 'number';
    if (hasWidth) {
      img.width = this.__width;
      img.style.width = `${this.__width}px`;
      img.setAttribute('width', String(this.__width));
    }
    if (hasHeight) {
      img.height = this.__height;
      img.style.height = `${this.__height}px`;
      img.setAttribute('height', String(this.__height));
    } else if (hasWidth) {
      img.style.height = 'auto';
    }
    // 양식에서 맞춘 크기는 기안 로드 시 재맞춤하지 않도록 표시
    if (this.__userSized || hasWidth) {
      img.setAttribute('data-pol-image-user-sized', '1');
      img.style.maxWidth = 'none';
      img.style.maxHeight = 'none';
    } else {
      img.style.maxWidth = '100%';
    }
    return { element: img };
  }

  static importDOM() {
    return {
      img: () => ({
        conversion: $convertInlineImageElement,
        priority: 1,
      }),
    };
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

  getSrc() {
    const latest = this.getLatest();
    return latest ? latest.__src : this.__src;
  }

  getAltText() {
    const latest = this.getLatest();
    return latest ? latest.__altText : this.__altText;
  }

  getWidth() {
    const latest = this.getLatest();
    return latest ? latest.__width : this.__width;
  }

  getHeight() {
    const latest = this.getLatest();
    return latest ? latest.__height : this.__height;
  }

  getAlign() {
    const latest = this.getLatest();
    return latest ? latest.__align : this.__align;
  }

  getUserSized() {
    const latest = this.getLatest();
    return latest ? latest.__userSized : this.__userSized;
  }

  setUserSized(userSized) {
    const self = this.getWritable();
    self.__userSized = userSized === true;
    return self;
  }

  setWidthAndHeight(width, height) {
    const self = this.getWritable();
    self.__width = width;
    self.__height = height;
    return self;
  }

  setAlign(align) {
    const self = this.getWritable();
    self.__align = normalizeInlineImageAlign(align);
    return self;
  }

  decorate() {
    return (
      <Suspense
        fallback={
          <img
            src={this.__src}
            alt={this.__altText}
            className="pol-lex-inline-image"
          />
        }
      >
        <InlineImageComponent
          nodeKey={this.getKey()}
          src={this.__src}
          altText={this.__altText}
          width={this.__width}
          height={this.__height}
          align={this.__align}
          userSized={this.__userSized === true}
        />
      </Suspense>
    );
  }
}

export function $createInlineImageNode({
  src,
  altText,
  width = 'inherit',
  height = 'inherit',
  align = 'left',
  userSized = false,
}) {
  return new InlineImageNode(src, altText, width, height, align, userSized);
}

export function $isInlineImageNode(node) {
  return node instanceof InlineImageNode;
}
