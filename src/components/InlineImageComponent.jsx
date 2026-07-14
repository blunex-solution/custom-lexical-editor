/**
 * 인라인 이미지 — 선택, 정렬, 크기 조절, 드래그로 위치 이동
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import { useLexicalNodeSelection } from '@lexical/react/useLexicalNodeSelection';
import { $getTableCellNodeFromLexicalNode } from '@lexical/table';
import { mergeRegister } from '@lexical/utils';
import {
  $createNodeSelection,
  $getNodeByKey,
  $getSelection,
  $isNodeSelection,
  $setSelection,
  CLICK_COMMAND,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  DRAGSTART_COMMAND,
  isDOMNode,
} from 'lexical';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  INLINE_IMAGE_ALIGN_OPTIONS,
  getInlineImageAlignMargins,
  normalizeInlineImageAlign,
} from '../utils/InlineImageAlign';
import ImageResizer from './ImageResizer';
import { startInlineImagePointerDrag } from '../utils/InlineImagePointerDrag';
import { $isInlineImageNode } from '../nodes/InlineImageNode';
import {
  findLogoTitleHeaderContainerFromDom,
  syncLogoTitleHeaderLayoutDomFromImageWrap,
  syncLogoTitleHeaderLayoutForImageWrap,
} from '../utils/LogoTitleHeaderLayout';
import { usePolEditorMode } from '../context/EditorModeContext';
import { scheduleFitInlineImageToTableCell } from '../utils/TableImageFit';
import { cancelImageFit } from '../utils/LayoutThrottle';
import { MIN_ROW_HEIGHT } from '../utils/TableCellWidth';

function resolveSize(value, natural) {
  if (value !== 'inherit' && typeof value === 'number' && value > 0) {
    return value;
  }
  return natural || undefined;
}

export default function InlineImageComponent({
  nodeKey,
  src,
  altText,
  width,
  height,
  align = 'left',
  userSized = false,
}) {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const editorMode = usePolEditorMode();
  const isDesign = editorMode === 'design';
  // 양식 편집(design)에서만 이미지 수정 — 기안작성에서는 읽기 전용
  const canEditImage = isEditable && isDesign;
  const canInteractImage = canEditImage;
  const wrapRef = useRef(null);
  const imageRef = useRef(null);
  const mountedRef = useRef(true);
  /** 리사이즈 시작 시 셀 상한 스냅샷 — 드래그 중 clientHeight=이미지높이 루프 방지 */
  const resizeBoundsRef = useRef({ maxWidth: 600, maxHeight: 100000 });
  const [isSelected, , clearSelection] = useLexicalNodeSelection(nodeKey);
  const [isResizing, setIsResizing] = useState(false);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [inTable, setInTable] = useState(false);
  const [inLogoTitleHeader, setInLogoTitleHeader] = useState(false);
  const [maxResizeWidth, setMaxResizeWidth] = useState(600);
  const [maxResizeHeight, setMaxResizeHeight] = useState(100000);
  const [liveResizeSize, setLiveResizeSize] = useState(null);
  const [currentAlign, setCurrentAlign] = useState(normalizeInlineImageAlign(align));
  const [isHovered, setIsHovered] = useState(false);

  const isInNodeSelection = useMemo(
    () =>
      isSelected &&
      editor.getEditorState().read(() => {
        const selection = $getSelection();
        return $isNodeSelection(selection) && selection.has(nodeKey);
      }),
    [editor, isSelected, nodeKey]
  );

  useEffect(() => {
    setCurrentAlign(normalizeInlineImageAlign(align));
  }, [align]);

  const readTableCellBounds = useCallback((cellDom) => {
    if (!(cellDom instanceof HTMLElement)) {
      return { maxWidth: 600, maxHeight: 100000 };
    }
    const style = window.getComputedStyle(cellDom);
    const padX =
      parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY =
      parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const tr = cellDom.closest('tr');
    const maxWidth = Math.max(48, Math.floor(cellDom.clientWidth - padX));

    // 행 높이가 수동/명시적으로 고정된 경우에만 세로 상한 — clientHeight(이미지로 부풀음)를 상한으로 쓰지 않음
    let maxHeight = 100000;
    if (tr instanceof HTMLElement) {
      const fromAttr = parseFloat(tr.getAttribute('data-pol-row-height') || '');
      const fromStyle = parseFloat(tr.style.height || '');
      const manual = tr.getAttribute('data-pol-row-height-manual') === '1';
      let explicitH = 0;
      if (Number.isFinite(fromAttr) && fromAttr > 0) explicitH = fromAttr;
      else if (Number.isFinite(fromStyle) && fromStyle > 0) explicitH = fromStyle;
      if (manual || explicitH > 0) {
        const cellH = explicitH > 0 ? explicitH : Math.round(tr.getBoundingClientRect().height);
        maxHeight = Math.max(32, Math.floor(cellH - padY));
      }
    }
    return { maxWidth, maxHeight };
  }, []);

  const refreshContext = useCallback(() => {
    // 리사이즈 중엔 셀 상한 갱신으로 드래그가 튀지 않게
    if (isResizing) return;
    editor.getEditorState().read(() => {
      const node = $getNodeByKey(nodeKey);
      if (node === null || !$isInlineImageNode(node)) {
        return;
      }
      const cell = $getTableCellNodeFromLexicalNode(node);
      if (!mountedRef.current) return;
      const nextInTable = cell !== null;
      setInTable((prev) => (prev === nextInTable ? prev : nextInTable));
      setCurrentAlign(normalizeInlineImageAlign(node.getAlign()));
      const imageDom = editor.getElementByKey(nodeKey);
      const nextInLogoHeader = Boolean(
        findLogoTitleHeaderContainerFromDom(
          imageDom?.closest?.('.pol-lex-inline-image-wrap') || imageDom,
        ),
      );
      setInLogoTitleHeader((prev) => (prev === nextInLogoHeader ? prev : nextInLogoHeader));
      if (cell) {
        const dom = editor.getElementByKey(cell.getKey());
        if (dom) {
          const { maxWidth: nextW, maxHeight: nextH } = readTableCellBounds(dom);
          setMaxResizeWidth((prev) => (prev === nextW ? prev : nextW));
          setMaxResizeHeight((prev) => (prev === nextH ? prev : nextH));
        }
      } else {
        const root = editor.getRootElement();
        const next = root
          ? Math.max(120, root.getBoundingClientRect().width - 40)
          : 600;
        setMaxResizeWidth((prev) => (prev === next ? prev : next));
        setMaxResizeHeight(100000);
      }
    });
  }, [editor, isResizing, nodeKey, readTableCellBounds]);

  const clampResizeSize = useCallback(
    (nextWidth, nextHeight) => {
      const ratio =
        naturalSize.width > 0 && naturalSize.height > 0
          ? naturalSize.width / naturalSize.height
          : nextWidth / nextHeight || 1;
      let width = Math.round(nextWidth);
      let height = Math.max(1, Math.round(width / ratio));

      if (inTable) {
        // 가로는 열 너비까지만 — 세로는 비율 유지(셀 overflow 로 클립)
        const bounds = resizeBoundsRef.current;
        const maxW = Math.max(48, bounds.maxWidth || maxResizeWidth);
        if (width > maxW) {
          width = maxW;
          height = Math.max(1, Math.round(width / ratio));
        }
        if (width < 48) {
          width = 48;
          height = Math.max(1, Math.round(width / ratio));
        }
      }
      return { width, height };
    },
    [inTable, maxResizeWidth, naturalSize.height, naturalSize.width],
  );

  useEffect(() => {
    mountedRef.current = true;
    refreshContext();
    return () => {
      mountedRef.current = false;
    };
  }, [refreshContext]);

  useEffect(() => {
    let timer;
    return editor.registerUpdateListener(() => {
      if (!mountedRef.current) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (mountedRef.current) refreshContext();
      }, 64);
    });
  }, [editor, refreshContext]);

  const syncLogoTitleLayout = useCallback(
    (persistNode = true, preferredImageWidthPx) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      if (persistNode) {
        syncLogoTitleHeaderLayoutForImageWrap(editor, wrap, preferredImageWidthPx);
      } else {
        syncLogoTitleHeaderLayoutDomFromImageWrap(wrap, preferredImageWidthPx);
      }
    },
    [editor],
  );

  useEffect(() => {
    const img = imageRef.current;
    if (!img) return;
    const onLoad = () => {
      if (!mountedRef.current) return;
      setNaturalSize({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      });
      editor.getEditorState().read(() => {
        const node = $getNodeByKey(nodeKey);
        if (node && $isInlineImageNode(node) && $getTableCellNodeFromLexicalNode(node)) {
          // remount/load 시 — 이미 픽셀 크기가 있으면 재맞춤하지 않음
          const w = node.getWidth();
          const hasSize = typeof w === 'number' && w > 0;
          if (!node.getUserSized() && !hasSize) {
            scheduleFitInlineImageToTableCell(editor, nodeKey);
          }
        }
      });
      if (findLogoTitleHeaderContainerFromDom(wrapRef.current)) {
        syncLogoTitleLayout(true);
      }
    };
    if (img.complete) onLoad();
    else img.addEventListener('load', onLoad);
    return () => img.removeEventListener('load', onLoad);
  }, [src, syncLogoTitleLayout, editor, nodeKey]);

  const naturalAspect =
    naturalSize.width > 0 && naturalSize.height > 0
      ? naturalSize.width / naturalSize.height
      : 0;

  const displayWidth = resolveSize(width, inTable ? 0 : naturalSize.width);
  // 저장된 높이가 어긋나 있어도 원본 비율로 높이를 다시 잡아 여백(letterbox) 방지
  const displayHeight = displayWidth && naturalAspect
    ? Math.max(1, Math.round(displayWidth / naturalAspect))
    : resolveSize(height, inTable ? 0 : naturalSize.height);

  const imageStyle = useMemo(() => {
    const style = {
      display: 'block',
      // 비율이 맞는 width/height를 쓰므로 fill로 박스를 채움 (contain 여백 방지)
      objectFit: 'fill',
      ...(inTable ? { marginLeft: 0, marginRight: 0 } : getInlineImageAlignMargins(currentAlign)),
    };

    // 리사이즈 중: ImageResizer 가 DOM에 쓰되, live 크기도 React style 로 유지
    if (isResizing) {
      style.maxWidth = 'none';
      style.maxHeight = 'none';
      if (liveResizeSize) {
        style.width = liveResizeSize.width;
        style.height = liveResizeSize.height;
      }
      return style;
    }

    if (inLogoTitleHeader) {
      style.maxWidth = 'none';
      style.maxHeight = 'none';
    } else if (displayWidth) {
      // 양식에서 맞춘 크기는 max-width:100% 로 늘어나지 않게
      style.maxWidth = 'none';
      style.maxHeight = 'none';
    } else {
      style.maxWidth = '100%';
    }

    if (displayWidth) {
      style.width = displayWidth;
      if (displayHeight) {
        style.height = displayHeight;
      } else {
        style.height = 'auto';
      }
      return style;
    }

    if (inTable) {
      style.width = '100%';
      style.height = 'auto';
      style.objectFit = 'contain';
      return style;
    }

    if (displayHeight) style.height = displayHeight;
    style.width = 'auto';
    style.height = style.height || 'auto';
    style.objectFit = 'contain';
    return style;
  }, [
    currentAlign,
    displayWidth,
    displayHeight,
    inLogoTitleHeader,
    inTable,
    isResizing,
    liveResizeSize,
    maxResizeWidth,
  ]);

  const selectImageNode = useCallback(() => {
    editor.update(() => {
      const selection = $createNodeSelection();
      selection.add(nodeKey);
      $setSelection(selection);
    });
  }, [editor, nodeKey]);

  // 핸들 클릭 시 contenteditable 캐럿만 막음 (setState 금지)
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !canInteractImage) return undefined;

    const onHandlePointerDownCapture = (event) => {
      if (event.button !== 0) return;
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest('.pol-lex-image-resizer__handle')) return;
      event.preventDefault();
      cancelImageFit(nodeKey);
    };

    wrap.addEventListener('pointerdown', onHandlePointerDownCapture, true);
    return () => {
      wrap.removeEventListener('pointerdown', onHandlePointerDownCapture, true);
    };
  }, [canInteractImage, nodeKey]);

  const onWrapPointerDown = useCallback(
    (event) => {
      if (!canInteractImage || isResizing || event.button !== 0) return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          '.pol-lex-image-resizer, .pol-lex-inline-image-align-btn, .pol-lex-inline-image-drag-handle, .pol-lex-inline-image-draft-remove',
        )
      ) {
        return;
      }
      event.preventDefault();
      selectImageNode();
    },
    [canInteractImage, isResizing, selectImageNode],
  );

  const handleSetAlign = useCallback(
    (nextAlign) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isInlineImageNode(node)) return;
        node.setAlign(nextAlign);
      });
      setCurrentAlign(normalizeInlineImageAlign(nextAlign));
    },
    [editor, nodeKey]
  );

  const onDragHandlePointerDown = useCallback(
    (event) => {
      if (!canInteractImage || isResizing || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      selectImageNode();
      startInlineImagePointerDrag(editor, nodeKey, event, wrapRef.current);
    },
    [editor, canInteractImage, isResizing, nodeKey, selectImageNode],
  );

  useEffect(() => {
    if (!canInteractImage) {
      if (isSelected) clearSelection();
      return undefined;
    }
    return mergeRegister(
      editor.registerCommand(
        CLICK_COMMAND,
        (event) => {
          const wrap = wrapRef.current;
          const target = event.target;
          if (wrap === null || !isDOMNode(target) || !wrap.contains(target)) {
            return false;
          }
          if (isResizing) return true;
          if (event.target.closest?.('.pol-lex-image-resizer')) {
            selectImageNode();
            return true;
          }
          if (event.target.closest?.('.pol-lex-inline-image-align-btn')) return true;
          if (event.target.closest?.('.pol-lex-inline-image-drag-handle')) return true;
          if (event.target.closest?.('.pol-lex-inline-image-draft-remove')) return true;
          selectImageNode();
          return true;
        },
        COMMAND_PRIORITY_HIGH,
      ),
      editor.registerCommand(
        DRAGSTART_COMMAND,
        (event) => {
          if (event.target === imageRef.current) {
            event.preventDefault();
            return true;
          }
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
    );
  }, [
    clearSelection,
    editor,
    canInteractImage,
    isResizing,
    isSelected,
    selectImageNode,
  ]);

  const onResizeStart = useCallback(() => {
    cancelImageFit(nodeKey);
    setIsResizing(true);

    if (!inTable) {
      resizeBoundsRef.current = {
        maxWidth: maxResizeWidth,
        maxHeight: 100000,
      };
      return;
    }

    const wrap = wrapRef.current;
    const cellDom = wrap?.closest('td, th, .pol-lex-table-cell');
    const bounds = readTableCellBounds(cellDom);
    // 표 안: 가로만 열 너비 제한, 세로는 사실상 무제한(셀에서 클립)
    resizeBoundsRef.current = {
      maxWidth: bounds.maxWidth,
      maxHeight: 100000,
    };

    // 행이 이미지 따라 늘어나지 않도록 DOM 만 고정 (setState 없음)
    const tr = cellDom?.closest('tr');
    if (!(tr instanceof HTMLTableRowElement)) return;
    if (tr.getAttribute('data-pol-row-height-manual') === '1') return;
    const fromAttr = parseFloat(tr.getAttribute('data-pol-row-height') || '');
    const fromStyle = parseFloat(tr.style.height || '');
    let h = 0;
    if (Number.isFinite(fromAttr) && fromAttr > 0) h = fromAttr;
    else if (Number.isFinite(fromStyle) && fromStyle > 0) h = fromStyle;
    else h = Math.round(tr.getBoundingClientRect().height);
    if (h >= MIN_ROW_HEIGHT) {
      tr.style.height = `${h}px`;
      tr.style.maxHeight = `${h}px`;
      tr.setAttribute('data-pol-row-height', String(h));
      tr.setAttribute('data-pol-row-height-manual', '1');
      tr.querySelectorAll(':scope > td, :scope > th').forEach((cell) => {
        if (!(cell instanceof HTMLElement)) return;
        cell.style.height = `${h}px`;
        cell.style.minHeight = `${h}px`;
        cell.style.maxHeight = `${h}px`;
        cell.style.overflow = 'hidden';
      });
    }
  }, [inTable, maxResizeWidth, nodeKey, readTableCellBounds]);

  const onResize = useCallback(
    (nextWidth, nextHeight) => {
      const sized = clampResizeSize(nextWidth, nextHeight);
      setLiveResizeSize(sized);
      const img = imageRef.current;
      if (img) {
        img.style.setProperty('width', `${sized.width}px`, 'important');
        img.style.setProperty('height', `${sized.height}px`, 'important');
        img.style.setProperty('max-width', 'none', 'important');
        img.style.setProperty('max-height', 'none', 'important');
      }
      if (findLogoTitleHeaderContainerFromDom(wrapRef.current)) {
        syncLogoTitleLayout(false, sized.width);
      }
    },
    [clampResizeSize, syncLogoTitleLayout],
  );

  const onResizeEnd = useCallback(
    (nextWidth, nextHeight) => {
      cancelImageFit(nodeKey);
      const sized = clampResizeSize(nextWidth, nextHeight);
      const { width, height } = sized;

      setLiveResizeSize({ width, height });
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isInlineImageNode(node)) {
          return;
        }
        node.setWidthAndHeight(width, height);
        node.setUserSized(true);
        const selection = $createNodeSelection();
        selection.add(nodeKey);
        $setSelection(selection);
      });
      if (findLogoTitleHeaderContainerFromDom(wrapRef.current)) {
        syncLogoTitleLayout(true, width);
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (mountedRef.current) {
            setIsResizing(false);
            setLiveResizeSize(null);
          }
        });
      });
    },
    [clampResizeSize, editor, nodeKey, syncLogoTitleLayout],
  );

  const isFocused = isSelected || isResizing;
  // 선택·호버 시 리사이즈·이동 UI 표시 (호버만으로도 이동 버튼이 보이게)
  const showResizer = canInteractImage && (isFocused || isHovered);
  const showDragHandle = canInteractImage && (isFocused || isHovered) && !isResizing;
  const showAlignBar = canEditImage && isInNodeSelection;

  const wrapClass = [
    'pol-lex-inline-image-wrap',
    `align-${currentAlign}`,
    isFocused || isInNodeSelection ? 'is-selected' : '',
    inTable ? 'in-table' : '',
    inLogoTitleHeader ? 'in-logo-title-header' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={wrapRef}
      className={wrapClass}
      data-pol-inline-image-key={nodeKey}
      onPointerDown={onWrapPointerDown}
      onPointerEnter={() => {
        if (canInteractImage) setIsHovered(true);
      }}
      onPointerLeave={() => {
        if (!isResizing) setIsHovered(false);
      }}
    >
      {showAlignBar ? (
        <div className="pol-lex-inline-image-align-bar" role="toolbar" aria-label="이미지 정렬">
          {INLINE_IMAGE_ALIGN_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`pol-lex-inline-image-align-btn${
                currentAlign === option.id ? ' is-active' : ''
              }`}
              title={`${option.label} 정렬`}
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={(event) => {
                event.stopPropagation();
                handleSetAlign(option.id);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      {showDragHandle ? (
        <button
          type="button"
          className="pol-lex-inline-image-drag-handle"
          title="드래그하여 위치 이동"
          onPointerDown={onDragHandlePointerDown}
        >
          이동
        </button>
      ) : null}
      <div className="pol-lex-inline-image-control">
        <img
          ref={imageRef}
          src={src}
          alt={altText}
          className="pol-lex-inline-image"
          style={imageStyle}
          draggable={false}
          data-pol-image-user-sized={
            userSized || (typeof width === 'number' && width > 0) ? '1' : undefined
          }
        />
        {showResizer ? (
          <ImageResizer
            editor={editor}
            imageRef={imageRef}
            maxWidth={Math.max(48, maxResizeWidth)}
            maxHeight={undefined}
            keepAspectRatio
            aspectRatio={naturalAspect > 0 ? naturalAspect : undefined}
            enabled={canInteractImage}
            onResizeStart={onResizeStart}
            onResize={onResize}
            onResizeEnd={onResizeEnd}
            handlesInset={false}
          />
        ) : null}
      </div>
    </div>
  );
}
