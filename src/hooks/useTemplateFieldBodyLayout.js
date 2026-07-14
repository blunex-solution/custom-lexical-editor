import { $getNodeByKey } from 'lexical';
import { useEffect, useLayoutEffect, useState } from 'react';

import {
  $isTemplateFieldInTableCell,
  getTemplateFieldInlineStyle,
  getTemplateFieldLayoutStyle,
  normalizeFieldAlign,
  normalizeFieldInlineWidthEm,
  normalizeFieldWidthPercent,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
} from '../utils/TemplateFieldLayout';

/**
 * 본문(표 밖) 필드 — 인라인/블록 너비·정렬 DOM 동기화
 * @param {import('lexical').LexicalEditor} editor
 * @param {string} nodeKey
 * @param {{
 *   fieldWidth?: number | string,
 *   fieldAlign?: string,
 *   fieldPlacement?: string,
 *   isNodeMatch: (node: import('lexical').LexicalNode | null) => boolean,
 *   readLayoutFromNode: (node: import('lexical').LexicalNode) => {
 *     fieldWidth: number,
 *     fieldAlign: string,
 *     fieldPlacement: string,
 *   },
 *   hostInlineClass?: string,
 *   hostSizedBlockClass?: string,
 * }} options
 */
export function useTemplateFieldBodyLayout(
  editor,
  nodeKey,
  {
    fieldWidth = 100,
    fieldAlign = 'left',
    fieldPlacement = 'block',
    isNodeMatch,
    readLayoutFromNode,
    hostInlineClass = 'pol-template-field-host--inline',
    hostSizedBlockClass = 'pol-template-field-host--sized-block',
  },
) {
  const [inTableCell, setInTableCell] = useState(false);
  const [layoutProps, setLayoutProps] = useState({
    fieldWidth,
    fieldAlign,
    fieldPlacement,
  });

  useEffect(() => {
    const syncFromNode = () => {
      editor.getEditorState().read(() => {
        const node = $getNodeByKey(nodeKey);
        if (!isNodeMatch(node)) {
          return;
        }
        setInTableCell($isTemplateFieldInTableCell(node));
        setLayoutProps(readLayoutFromNode(node));
      });
    };

    syncFromNode();
    return editor.registerUpdateListener(() => {
      syncFromNode();
    });
  }, [editor, isNodeMatch, nodeKey, readLayoutFromNode]);

  const resolvedFieldWidth = layoutProps.fieldWidth ?? fieldWidth;
  const resolvedFieldAlign = layoutProps.fieldAlign ?? fieldAlign;
  const resolvedFieldPlacement = layoutProps.fieldPlacement ?? fieldPlacement;
  const isInlinePlacement = resolvedFieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;

  useLayoutEffect(() => {
    const host = editor.getElementByKey(nodeKey);
    if (!(host instanceof HTMLElement)) {
      return undefined;
    }

    host.classList.remove(hostInlineClass, hostSizedBlockClass);
    host.style.width = '';
    host.style.maxWidth = '';
    host.style.marginLeft = '';
    host.style.marginRight = '';
    host.style.display = '';
    host.style.verticalAlign = '';
    host.style.margin = '';

    if (inTableCell) {
      return undefined;
    }

    if (isInlinePlacement) {
      const widthEm = normalizeFieldInlineWidthEm(resolvedFieldWidth);
      host.classList.add(hostInlineClass);
      host.style.display = 'inline-block';
      host.style.width = `${widthEm}em`;
      host.style.maxWidth = '100%';
      host.style.margin = '0';
      host.style.verticalAlign = 'baseline';
      return undefined;
    }

    const widthPct = normalizeFieldWidthPercent(resolvedFieldWidth);
    if (widthPct >= 100) {
      host.style.display = 'block';
      host.style.width = '100%';
      return undefined;
    }

    const align = normalizeFieldAlign(resolvedFieldAlign);
    host.classList.add(hostSizedBlockClass);
    host.style.display = 'block';
    host.style.width = `${widthPct}%`;
    host.style.maxWidth = '100%';
    host.style.marginLeft = align === 'center' || align === 'right' ? 'auto' : '0';
    host.style.marginRight =
      align === 'center' ? 'auto' : align === 'right' ? '0' : 'auto';

    return undefined;
  }, [
    editor,
    hostInlineClass,
    hostSizedBlockClass,
    inTableCell,
    isInlinePlacement,
    nodeKey,
    resolvedFieldAlign,
    resolvedFieldWidth,
  ]);

  const blockLayoutStyle =
    !inTableCell && !isInlinePlacement
      ? {
          ...getTemplateFieldLayoutStyle(resolvedFieldWidth, resolvedFieldAlign),
          width: '100%',
          maxWidth: '100%',
        }
      : undefined;
  const inlineLayoutStyle =
    !inTableCell && isInlinePlacement
      ? { ...getTemplateFieldInlineStyle(resolvedFieldWidth), width: '100%' }
      : undefined;
  const layoutStyle = inlineLayoutStyle || blockLayoutStyle;
  const useBlockLayout =
    !inTableCell &&
    !isInlinePlacement &&
    (resolvedFieldWidth < 100 || resolvedFieldAlign !== 'left');

  return {
    inTableCell,
    isInlinePlacement,
    resolvedFieldWidth,
    resolvedFieldAlign,
    layoutStyle,
    useBlockLayout,
  };
}
