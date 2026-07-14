/**
 * 표 행 높이를 셀 실제 콘텐츠(이미지 등)에 맞게 조정
 */
import {
  $getTableCellNodeFromLexicalNode,
  $getTableRowNodeFromTableCellNodeOrThrow,
  $isTableCellNode,
  $isTableRowNode,
} from '@lexical/table';
import { $getNodeByKey } from 'lexical';

import { $syncTableRowHeightDom, MIN_ROW_HEIGHT } from './TableCellWidth';
import { debounceTableRowSync } from './LayoutThrottle';

const MAX_ROW_HEIGHT = 1600;

const TEMPLATE_FIELD_HOST_SELECTOR =
  '.pol-template-input-field-host, .pol-template-checkbox-field-host, .pol-template-radio-field-host, .pol-template-auto-field-host';

const TEMPLATE_CONTENT_TEXTAREA_SELECTOR = '.pol-template-input--content';

/** 기안 멀티텍스트 — 이 줄 수를 넘으면 내부 스크롤 */
export const TEMPLATE_CONTENT_TEXTAREA_MAX_LINES = 5;

function isTemplatePreviewContentTextarea(textarea) {
  return (
    textarea instanceof HTMLTextAreaElement &&
    !!textarea.closest('.pol-lexical-editor-root--template-preview')
  );
}

function isDraftContentTextarea(textarea) {
  if (!(textarea instanceof HTMLTextAreaElement)) {
    return false;
  }
  const root = textarea.closest('.pol-lexical-editor-root--draft');
  if (!(root instanceof HTMLElement)) {
    return false;
  }
  // 기안 문서 미리보기 — 내용 전체 표시 (5줄 제한·내부 스크롤 미적용)
  if (root.classList.contains('pol-lexical-editor-root--template-preview')) {
    return false;
  }
  return true;
}

function measureTextareaLineHeightPx(textarea) {
  const style = window.getComputedStyle(textarea);
  const lineHeight = parseFloat(style.lineHeight);
  if (Number.isFinite(lineHeight) && lineHeight > 0) {
    return lineHeight;
  }
  const fontSize = parseFloat(style.fontSize) || 16;
  return fontSize * 1.5;
}

/** 멀티텍스트 최대 높이(5줄) — 기안 모드에서만 적용 */
export function getTemplateContentTextareaMaxHeight(textarea) {
  if (!(textarea instanceof HTMLTextAreaElement)) {
    return MAX_ROW_HEIGHT;
  }
  if (!isDraftContentTextarea(textarea)) {
    return MAX_ROW_HEIGHT;
  }

  const style = window.getComputedStyle(textarea);
  const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const borderY =
    parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  const lineHeightPx = measureTextareaLineHeightPx(textarea);

  return Math.ceil(
    padY + borderY + lineHeightPx * TEMPLATE_CONTENT_TEXTAREA_MAX_LINES,
  );
}

/** 표 셀 안 멀티 텍스트가 기본으로 채울 수 있는 높이 */
export function getTemplateContentTextareaFillHeight(textarea) {
  if (!(textarea instanceof HTMLTextAreaElement)) {
    return 0;
  }

  const cellDom = textarea.closest('td, th, .pol-lex-table-cell');
  if (!(cellDom instanceof HTMLElement)) {
    return 0;
  }

  const fieldStack = textarea.closest('.pol-template-field-stack');
  const label = fieldStack?.querySelector('.pol-template-field-label');
  const labelHeight = label ? label.offsetHeight : 0;
  const stackGap = label ? 2 : 0;
  const cellStyle = window.getComputedStyle(cellDom);
  const padY =
    parseFloat(cellStyle.paddingTop) + parseFloat(cellStyle.paddingBottom);

  return Math.max(
    0,
    Math.floor(cellDom.clientHeight - padY - labelHeight - stackGap),
  );
}

/** 미리보기 — 멀티텍스트·행·셀 높이 제한 해제 후 전체 내용 높이로 맞춤 */
export function expandTemplatePreviewContentTextarea(textarea) {
  if (!(textarea instanceof HTMLTextAreaElement)) {
    return 0;
  }
  if (!isTemplatePreviewContentTextarea(textarea)) {
    return resizeTemplateContentTextareaElement(textarea);
  }

  const cellDom = textarea.closest('td, th, .pol-lex-table-cell');
  const tr = cellDom?.closest('tr');
  const fieldHost = textarea.closest(
    '.pol-template-input-field-host, .pol-template-field, .pol-template-field-stack',
  );
  const fieldStack = textarea.closest('.pol-template-field-stack');
  const fieldRoot = textarea.closest('.pol-template-field, .pol-template-input-field-host');

  // 부모 높이 제한을 먼저 풀어 scrollHeight가 잘리지 않게 함
  if (tr instanceof HTMLTableRowElement) {
    tr.style.height = 'auto';
    tr.style.maxHeight = 'none';
    tr.removeAttribute('data-pol-row-height-compact');
    tr.querySelectorAll(':scope > td, :scope > th').forEach((cell) => {
      if (!(cell instanceof HTMLElement)) {
        return;
      }
      cell.style.height = 'auto';
      cell.style.minHeight = '0';
      cell.style.maxHeight = 'none';
      cell.style.overflow = 'visible';
    });
  }

  if (fieldHost instanceof HTMLElement) {
    fieldHost.style.height = 'auto';
    fieldHost.style.maxHeight = 'none';
    fieldHost.style.minHeight = '0';
    fieldHost.style.overflow = 'visible';
  }
  if (fieldRoot instanceof HTMLElement && fieldRoot !== fieldHost) {
    fieldRoot.style.height = 'auto';
    fieldRoot.style.maxHeight = 'none';
    fieldRoot.style.overflow = 'visible';
  }
  if (fieldStack instanceof HTMLElement) {
    fieldStack.style.height = 'auto';
    fieldStack.style.minHeight = '0';
    fieldStack.style.maxHeight = 'none';
    fieldStack.style.overflow = 'visible';
  }

  // CSS height:100%(수동 행) 등을 넘기기 위해 important로 측정·적용
  textarea.style.setProperty('height', '0px', 'important');
  textarea.style.setProperty('max-height', 'none', 'important');
  textarea.style.setProperty('min-height', '0', 'important');
  textarea.style.setProperty('overflow', 'hidden', 'important');
  textarea.style.setProperty('overflow-y', 'hidden', 'important');
  // 레이아웃 반영 후 전체 스크롤 높이 측정
  const contentHeight = Math.max(textarea.scrollHeight, textarea.offsetHeight, 0);
  textarea.style.setProperty('height', `${contentHeight}px`, 'important');

  if (!(cellDom instanceof HTMLElement) || !(tr instanceof HTMLTableRowElement)) {
    return contentHeight;
  }

  const label = fieldStack?.querySelector('.pol-template-field-label');
  const labelHeight = label ? label.offsetHeight + 2 : 0;
  const cellStyle = window.getComputedStyle(cellDom);
  const padY =
    parseFloat(cellStyle.paddingTop) + parseFloat(cellStyle.paddingBottom);
  const needed = Math.max(
    Math.ceil(padY + labelHeight + contentHeight),
    Math.ceil(cellDom.scrollHeight),
  );

  tr.style.height = `${needed}px`;
  tr.style.maxHeight = 'none';
  tr.setAttribute('data-pol-row-height', String(needed));

  tr.querySelectorAll(':scope > td, :scope > th').forEach((cell) => {
    if (!(cell instanceof HTMLElement)) {
      return;
    }
    cell.style.height = 'auto';
    cell.style.minHeight = `${needed}px`;
    cell.style.maxHeight = 'none';
    cell.style.overflow = 'visible';
  });

  return contentHeight;
}

/** 멀티 텍스트 — 셀 높이를 채운 뒤 일정 높이까지 확장, 초과 시 내부 스크롤 */
export function resizeTemplateContentTextareaElement(textarea) {
  if (!(textarea instanceof HTMLTextAreaElement)) {
    return 0;
  }

  // 미리보기 — 스크롤 없이 전체 내용·행 높이 확장
  if (isTemplatePreviewContentTextarea(textarea)) {
    return expandTemplatePreviewContentTextarea(textarea);
  }

  const maxHeight = getTemplateContentTextareaMaxHeight(textarea);
  const fillHeight = getTemplateContentTextareaFillHeight(textarea);
  const computedMin = parseFloat(window.getComputedStyle(textarea).minHeight) || 0;
  const draftMode = isDraftContentTextarea(textarea);

  textarea.style.height = 'auto';
  textarea.style.overflowY = 'hidden';
  const contentHeight = textarea.scrollHeight;

  const minVisible = draftMode
    ? Math.min(computedMin, maxHeight)
    : fillHeight > 0
      ? Math.min(Math.max(fillHeight, computedMin), maxHeight)
      : Math.min(computedMin, maxHeight);

  const targetHeight = Math.min(maxHeight, Math.max(minVisible, contentHeight));
  const needsScroll = contentHeight > maxHeight;

  textarea.style.height = `${targetHeight}px`;
  textarea.style.maxHeight = `${maxHeight}px`;
  textarea.style.overflowY = needsScroll ? 'auto' : 'hidden';

  return targetHeight;
}

function measureTemplateContentFieldHeight(cellDom) {
  const textarea = cellDom.querySelector(TEMPLATE_CONTENT_TEXTAREA_SELECTOR);
  if (!(textarea instanceof HTMLTextAreaElement)) {
    return 0;
  }

  const textareaHeight = resizeTemplateContentTextareaElement(textarea);
  const fieldStack = cellDom.querySelector('.pol-template-field-stack');
  const label = fieldStack?.querySelector('.pol-template-field-label');
  const labelHeight = label ? label.offsetHeight + 2 : 0;
  const cellStyle = window.getComputedStyle(cellDom);
  const padY =
    parseFloat(cellStyle.paddingTop) + parseFloat(cellStyle.paddingBottom);

  const measured = Math.ceil(padY + labelHeight + textareaHeight);

  if (isDraftContentTextarea(textarea)) {
    const maxTextarea = getTemplateContentTextareaMaxHeight(textarea);
    const capped = Math.min(measured, padY + labelHeight + maxTextarea);
    return Math.min(MAX_ROW_HEIGHT, Math.max(MIN_ROW_HEIGHT, capped));
  }

  return Math.min(
    MAX_ROW_HEIGHT,
    Math.max(cellDom.clientHeight, measured),
  );
}

function rowHasTemplateContentField(tr) {
  return (
    tr instanceof HTMLElement &&
    !!tr.querySelector(TEMPLATE_CONTENT_TEXTAREA_SELECTOR)
  );
}

function isManualRowHeight(tr, rowNode) {
  if (rowNode?.getHeight() !== undefined) {
    return true;
  }
  if (!(tr instanceof HTMLTableRowElement)) {
    return false;
  }
  return (
    tr.getAttribute('data-pol-row-height-manual') === '1' ||
    Boolean(tr.getAttribute('data-pol-row-height')) ||
    Boolean(tr.style.height)
  );
}

function measureCellContentHeight(cellDom, rowNode, tr) {
  if (!cellDom) return MIN_ROW_HEIGHT;

  const templateFieldHost = cellDom.querySelector(TEMPLATE_FIELD_HOST_SELECTOR);
  if (templateFieldHost) {
    const contentHeight = measureTemplateContentFieldHeight(cellDom);
    if (contentHeight > 0) {
      return contentHeight;
    }

    if (isManualRowHeight(tr, rowNode)) {
      const stored = rowNode?.getHeight();
      if (stored !== undefined && stored > 0) {
        return stored;
      }
      const fromAttr = parseFloat(tr?.getAttribute('data-pol-row-height') || '');
      if (Number.isFinite(fromAttr) && fromAttr > 0) {
        return fromAttr;
      }
      const fromStyle = parseFloat(tr?.style.height || '');
      if (Number.isFinite(fromStyle) && fromStyle > 0) {
        return fromStyle;
      }
    }

    const fromAttr = parseFloat(tr?.getAttribute('data-pol-row-height') || '');
    if (Number.isFinite(fromAttr) && fromAttr > 0) {
      return fromAttr;
    }
    if (cellDom.offsetHeight > 0) {
      return Math.min(MAX_ROW_HEIGHT, Math.ceil(cellDom.offsetHeight));
    }
    return MIN_ROW_HEIGHT;
  }

  const imageWrap = cellDom.querySelector('.pol-lex-inline-image-wrap');
  if (imageWrap) {
    const style = window.getComputedStyle(cellDom);
    const padY =
      parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    return Math.ceil(imageWrap.getBoundingClientRect().height + padY);
  }

  let content = 0;
  cellDom.childNodes.forEach((node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node instanceof HTMLElement && node.matches(TEMPLATE_FIELD_HOST_SELECTOR)) {
      return;
    }
    if (node.classList?.contains('pol-lex-paragraph')) {
      const text = node.textContent?.trim() ?? '';
      const hasImage = node.querySelector?.('.pol-lex-inline-image-wrap');
      if (!hasImage && text === '') return;
    }
    content += node.offsetHeight;
  });
  if (content > 0) return Math.min(MAX_ROW_HEIGHT, Math.ceil(content));

  return Math.min(MAX_ROW_HEIGHT, Math.ceil(cellDom.clientHeight || cellDom.scrollHeight));
}

export function $syncTableRowHeightFromCellDom(editor, cellKey) {
  if (!cellKey) return;

  debounceTableRowSync(cellKey, () => {
    requestAnimationFrame(() => {
      const cellDom = editor.getElementByKey(cellKey);
      if (!cellDom) return;

      editor.update(() => {
        const cellNode = $getNodeByKey(cellKey);
        if (!$isTableCellNode(cellNode)) return;

        const rowNode = $getTableRowNodeFromTableCellNodeOrThrow(cellNode);
        const tr = editor.getElementByKey(rowNode.getKey());
        let maxContentHeight = measureCellContentHeight(cellDom, rowNode, tr);

        for (const child of rowNode.getChildren()) {
          if (!$isTableCellNode(child)) continue;
          const dom = editor.getElementByKey(child.getKey());
          if (dom) {
            maxContentHeight = Math.max(
              maxContentHeight,
              measureCellContentHeight(dom, rowNode, tr),
            );
          }
        }

        const nextHeight = Math.min(
          MAX_ROW_HEIGHT,
          Math.max(MIN_ROW_HEIGHT, maxContentHeight),
        );
        const manual = isManualRowHeight(tr, rowNode);
        const storedHeight = rowNode.getHeight();
        const fromAttr = parseFloat(tr?.getAttribute('data-pol-row-height') || '');
        const currentHeight =
          storedHeight !== undefined
            ? storedHeight
            : Number.isFinite(fromAttr) && fromAttr > 0
              ? fromAttr
              : 0;

        const hasContentField = rowHasTemplateContentField(tr);
        if (manual) {
          // 수동 행: 이미지로 인한 확장은 하지 않음 (멀티텍스트 등만 확장)
          if (!hasContentField || nextHeight <= currentHeight) {
            return;
          }
        } else if (currentHeight === nextHeight) {
          return;
        }

        if (
          hasContentField &&
          tr instanceof HTMLElement &&
          tr.closest('.pol-lexical-editor-root--draft') &&
          !tr.closest('.pol-lexical-editor-root--template-preview')
        ) {
          const contentTextarea = tr.querySelector(TEMPLATE_CONTENT_TEXTAREA_SELECTOR);
          if (contentTextarea instanceof HTMLTextAreaElement) {
            const maxTextarea = getTemplateContentTextareaMaxHeight(contentTextarea);
            const fieldStack = contentTextarea.closest('.pol-template-field-stack');
            const label = fieldStack?.querySelector('.pol-template-field-label');
            const labelHeight = label ? label.offsetHeight + 2 : 0;
            const cellDom = contentTextarea.closest('td, th, .pol-lex-table-cell');
            const padY =
              cellDom instanceof HTMLElement
                ? parseFloat(window.getComputedStyle(cellDom).paddingTop) +
                  parseFloat(window.getComputedStyle(cellDom).paddingBottom)
                : 0;
            const draftCap = Math.ceil(padY + labelHeight + maxTextarea);
            if (nextHeight > draftCap) {
              return;
            }
          }
        }

        const isPreviewRow =
          tr instanceof HTMLElement &&
          !!tr.closest('.pol-lexical-editor-root--template-preview');

        rowNode.setHeight(nextHeight);
        $syncTableRowHeightDom(rowNode, editor, nextHeight, {
          manual: manual && hasContentField && !isPreviewRow,
          allowGrow: isPreviewRow,
        });
      });
    });
  });
}

export function $syncTableRowHeightForLexicalNode(editor, lexicalNode) {
  const cell = $getTableCellNodeFromLexicalNode(lexicalNode);
  if (!cell) return;
  $syncTableRowHeightFromCellDom(editor, cell.getKey());
}
