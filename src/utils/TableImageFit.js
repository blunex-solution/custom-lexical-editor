/**
 * 표 셀 안 이미지를 셀 크기에 맞게 자동 조정 (contain)
 *
 * 핵심: 측정 시 이미지가 키운 clientHeight를 쓰지 않는다.
 * - 가로: 열 너비(고정 레이아웃) 기준
 * - 세로: 수동 행 높이가 있을 때만 제약, 없으면 가로 기준 비율로만 맞춤
 */
import {
  $getTableCellNodeFromLexicalNode,
  $isTableCellNode,
  $isTableNode,
} from '@lexical/table';
import {
  $createParagraphNode,
  $getNodeByKey,
  $isLineBreakNode,
  $isParagraphNode,
  $isTextNode,
  $nodesOfType,
} from 'lexical';

import { InlineImageNode, $isInlineImageNode } from '../nodes/InlineImageNode';
import { debounceImageFit } from './LayoutThrottle';

/**
 * @returns {{ width: number, height: number, heightConstrained: boolean }}
 */
function getCellContentSize(cellDom) {
  if (!cellDom) {
    return { width: 0, height: 0, heightConstrained: false };
  }

  const style = window.getComputedStyle(cellDom);
  const padX =
    parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const padY =
    parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

  const width = Math.max(48, Math.floor(cellDom.clientWidth - padX));

  const tr = cellDom.closest('tr');
  let explicitRowHeight = 0;
  // 행에 고정 높이가 있으면 세로도 셀 박스 기준으로 contain
  // (이미지 때문에 셀이 커지지 않도록)
  if (tr instanceof HTMLElement) {
    const fromAttr = parseFloat(tr.getAttribute('data-pol-row-height') || '');
    const fromStyle = parseFloat(tr.style.height || '');
    if (Number.isFinite(fromAttr) && fromAttr > 0) {
      explicitRowHeight = fromAttr;
    } else if (Number.isFinite(fromStyle) && fromStyle > 0) {
      explicitRowHeight = fromStyle;
    } else if (tr.getAttribute('data-pol-row-height-manual') === '1') {
      const rectH = tr.getBoundingClientRect().height;
      if (Number.isFinite(rectH) && rectH > 0) {
        explicitRowHeight = rectH;
      }
    }
  }

  if (explicitRowHeight > 0) {
    return {
      width,
      height: Math.max(32, Math.floor(explicitRowHeight - padY)),
      heightConstrained: true,
    };
  }

  // 명시적 행 높이 없음 — 이미지로 부푼 clientHeight는 무시하고
  // 가로는 열 너비, 세로는 사실상 무제한(가로 contain만 적용)
  return {
    width,
    height: 100000,
    heightConstrained: false,
  };
}

const naturalSizeCache = new Map();

function loadNaturalSize(src) {
  const cached = naturalSizeCache.get(src);
  if (cached) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = {
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      };
      if (size.width > 0 && size.height > 0) {
        naturalSizeCache.set(src, size);
      }
      resolve(size);
    };
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = src;
  });
}

/** 이미지 없는 빈 문단(<br>만 있는 줄 포함) */
function $isEffectivelyEmptyParagraph(paragraph) {
  if (!$isParagraphNode(paragraph)) return false;
  if (paragraph.getChildren().some($isInlineImageNode)) return false;
  const children = paragraph.getChildren();
  if (children.length === 0) return true;
  return children.every((child) => {
    if ($isLineBreakNode(child)) return true;
    if ($isTextNode(child) && child.getTextContent().trim() === '') return true;
    return false;
  });
}

/** 셀 안 빈 문단 정리 — 편집용 문단은 최소 1개 유지 */
export function $normalizeTableCellParagraphs(cellNode) {
  if (!$isTableCellNode(cellNode)) return;

  const children = [...cellNode.getChildren()];
  const hasNonEmpty = children.some(
    (child) => $isTableNode(child) || !$isEffectivelyEmptyParagraph(child),
  );
  const emptyParagraphs = children.filter($isEffectivelyEmptyParagraph);

  if (!hasNonEmpty) {
    for (let i = 1; i < emptyParagraphs.length; i += 1) {
      emptyParagraphs[i].remove();
    }
  } else {
    emptyParagraphs.forEach((child) => child.remove());
  }

  if (
    cellNode.getChildren().length === 0 ||
    !cellNode.getChildren().some($isParagraphNode)
  ) {
    cellNode.append($createParagraphNode());
  }
}

export function scheduleNormalizeTableCellParagraphs(editor, cellKey) {
  if (!cellKey) return;
  requestAnimationFrame(() => {
    editor.update(() => {
      const cell = $getNodeByKey(cellKey);
      if ($isTableCellNode(cell)) {
        $normalizeTableCellParagraphs(cell);
      }
    });
  });
}

function computeContainedImageSize(naturalW, naturalH, availableWidth, availableHeight) {
  if (!naturalW || !naturalH || !availableWidth) {
    return { width: 0, height: 0 };
  }
  const scale = Math.min(
    availableWidth / naturalW,
    availableHeight / naturalH,
    1, // 원본보다 키우지 않음(업스케일 방지)
  );
  return {
    width: Math.max(1, Math.round(naturalW * scale)),
    height: Math.max(1, Math.round(naturalH * scale)),
  };
}

function computeClampedSize(width, height, availableWidth, availableHeight) {
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }
  if (width <= availableWidth && height <= availableHeight) {
    return { width, height, changed: false };
  }
  const scale = Math.min(availableWidth / width, availableHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    changed: true,
  };
}

/**
 * @param {import('lexical').LexicalEditor} editor
 * @param {string} imageKey
 * @param {{ force?: boolean, overrideUserSized?: boolean }} [options]
 * - force: 셀 contain 크기로 맞춤 (삽입·셀 리사이즈)
 * - overrideUserSized: true일 때만 수동 조절본도 덮어씀 (셀/행 리사이즈)
 */
export async function fitInlineImageToTableCell(editor, imageKey, options = {}) {
  const { force = false, overrideUserSized = false } = options;
  let src;
  let cellKey;
  let userSized;
  let currentWidth;
  let currentHeight;

  editor.getEditorState().read(() => {
    const node = $getNodeByKey(imageKey);
    if (!$isInlineImageNode(node)) return;
    const cell = $getTableCellNodeFromLexicalNode(node);
    if (!cell) return;
    cellKey = cell.getKey();
    src = node.getSrc();
    userSized = node.getUserSized();
    currentWidth = node.getWidth();
    currentHeight = node.getHeight();
  });

  if (!src || !cellKey) return;

  const cellDom = editor.getElementByKey(cellKey);
  if (!cellDom) return;

  const { width: availableWidth, height: availableHeight, heightConstrained } =
    getCellContentSize(cellDom);

  if (availableWidth <= 0) return;

  // 양식에서 정해 둔 픽셀 크기(또는 수동 조절)는 override 없으면 유지 — 셀보다 클 때만 축소
  const hasExplicitSize =
    typeof currentWidth === 'number' &&
    Number.isFinite(currentWidth) &&
    currentWidth > 0;
  if ((userSized || hasExplicitSize) && !(force && overrideUserSized)) {
    const clampH = heightConstrained ? availableHeight : 100000;
    const clamped = computeClampedSize(
      currentWidth,
      currentHeight,
      availableWidth,
      clampH,
    );
    if (clamped?.changed) {
      editor.update(() => {
        const node = $getNodeByKey(imageKey);
        if (!$isInlineImageNode(node)) return;
        node.setWidthAndHeight(clamped.width, clamped.height);
        if (hasExplicitSize || node.getUserSized()) {
          node.setUserSized(true);
        }
        const cell = $getTableCellNodeFromLexicalNode(node);
        if (cell) {
          $normalizeTableCellParagraphs(cell);
        }
      });
    }
    return;
  }

  const { width: naturalW, height: naturalH } = await loadNaturalSize(src);
  if (!naturalW || !naturalH) return;

  // DOM이 아직 준비되기 전이면 한 번 더 측정
  const freshDom = editor.getElementByKey(cellKey);
  const measured = freshDom ? getCellContentSize(freshDom) : {
    width: availableWidth,
    height: availableHeight,
    heightConstrained,
  };

  const { width: targetW, height: targetH } = computeContainedImageSize(
    naturalW,
    naturalH,
    measured.width,
    measured.heightConstrained ? measured.height : 100000,
  );

  if (!targetW || !targetH) return;

  if (
    !force &&
    typeof currentWidth === 'number' &&
    typeof currentHeight === 'number' &&
    currentWidth === targetW &&
    currentHeight === targetH
  ) {
    return;
  }

  editor.update(() => {
    const node = $getNodeByKey(imageKey);
    if (!$isInlineImageNode(node)) return;
    // await 동안 크기가 확정됐거나 사용자가 조절한 경우 보호
    if (
      (node.getUserSized() ||
        (typeof node.getWidth() === 'number' && node.getWidth() > 0)) &&
      !(force && overrideUserSized)
    ) {
      return;
    }
    node.setWidthAndHeight(targetW, targetH);
    if (force && overrideUserSized) {
      node.setUserSized(false);
    }
    const cell = $getTableCellNodeFromLexicalNode(node);
    if (cell) {
      $normalizeTableCellParagraphs(cell);
    }
  });

  scheduleNormalizeTableCellParagraphs(editor, cellKey);
  // 이미지 크기에 맞춰 행/셀을 키우지 않음 — 셀 박스는 유지
}

export function scheduleFitInlineImageToTableCell(editor, imageKey, options = {}) {
  debounceImageFit(imageKey, () => {
    // 셀 DOM·이미지가 그려진 뒤 맞춤 (삽입 직후 clientWidth=0 방지)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        fitInlineImageToTableCell(editor, imageKey, options).then(() => {
          // 후속 재측정은 수동 리사이즈를 덮어쓰지 않음
          requestAnimationFrame(() => {
            fitInlineImageToTableCell(editor, imageKey, {
              ...options,
              force: false,
              overrideUserSized: false,
            });
          });
        });
      });
    });
  });
}

export function scheduleFitAllTableImages(editor, options = {}) {
  requestAnimationFrame(() => {
    const keys = [];
    editor.getEditorState().read(() => {
      $nodesOfType(InlineImageNode).forEach((node) => {
        if ($getTableCellNodeFromLexicalNode(node)) {
          keys.push(node.getKey());
        }
      });
    });
    keys.forEach((key) => {
      scheduleFitInlineImageToTableCell(editor, key, options);
    });
  });
}
