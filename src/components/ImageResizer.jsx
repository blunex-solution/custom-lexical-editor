/**
 * Lexical Playground ImageResizer (MIT) — 캡션 UI 제외
 * - pointerdown 시 document 리스너를 클로저로 등록 (리렌더에 끊기지 않음)
 * - CSS zoom 보정
 */
import { calculateZoomLevel } from '@lexical/utils';
import React, { useRef } from 'react';

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

const Direction = {
  east: 1 << 0,
  north: 1 << 3,
  south: 1 << 1,
  west: 1 << 2,
};

function clampAspectSize(width, ratio, minW, minH, maxW, maxH) {
  let w = width;
  let h = ratio > 0 ? w / ratio : width;
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }
  if (w > maxW) {
    w = maxW;
    h = w / ratio;
  }
  if (w < minW) {
    w = minW;
    h = w / ratio;
  }
  if (h < minH) {
    h = minH;
    w = h * ratio;
  }
  w = clamp(w, Math.min(minW, maxW), maxW);
  h = clamp(h, Math.min(minH, maxH), maxH);
  return { width: Math.round(w), height: Math.round(h) };
}

export default function ImageResizer({
  editor,
  imageRef,
  maxWidth,
  maxHeight,
  onResizeStart,
  onResize,
  onResizeEnd,
  handlesInset = false,
  keepAspectRatio = true,
  aspectRatio,
  enabled,
}) {
  const controlWrapperRef = useRef(null);
  const userSelectRef = useRef({ priority: '', value: 'default' });

  const handlePointerDown = (event, direction) => {
    const allow = enabled ?? editor.isEditable();
    if (!allow || event.button !== 0) return;

    const image = imageRef.current;
    const controlWrapper = controlWrapperRef.current;
    if (!image || !controlWrapper) return;

    event.preventDefault();
    event.stopPropagation();

    const editorRoot = editor.getRootElement();
    const zoom = calculateZoomLevel(image) || 1;
    const rect = image.getBoundingClientRect();
    let startWidth = rect.width / zoom;
    let startHeight = rect.height / zoom;
    const ratio =
      (typeof aspectRatio === 'number' && aspectRatio > 0
        ? aspectRatio
        : startWidth / startHeight) || 1;

    if (typeof aspectRatio === 'number' && aspectRatio > 0) {
      const boxRatio = startWidth / startHeight;
      if (Math.abs(boxRatio - aspectRatio) > 0.02) {
        startHeight = startWidth / aspectRatio;
      }
    }

    const maxW = Math.max(
      48,
      maxWidth ||
        (editorRoot ? editorRoot.getBoundingClientRect().width - 20 : 600),
    );
    const maxH = Math.max(
      48,
      maxHeight ||
        (editorRoot
          ? Math.max(800, editorRoot.getBoundingClientRect().height)
          : 800),
    );
    const minW = 48;
    const minH = 48;

    let currentWidth = startWidth;
    let currentHeight = startHeight;
    const startX = event.clientX / zoom;
    const startY = event.clientY / zoom;

    const setCursor = (dir) => {
      const ew = dir === Direction.east || dir === Direction.west;
      const ns = dir === Direction.north || dir === Direction.south;
      const nwse =
        (dir & Direction.north && dir & Direction.west) ||
        (dir & Direction.south && dir & Direction.east);
      const cursorDir = ew ? 'ew' : ns ? 'ns' : nwse ? 'nwse' : 'nesw';
      editorRoot?.style.setProperty('cursor', `${cursorDir}-resize`, 'important');
      document.body?.style.setProperty('cursor', `${cursorDir}-resize`, 'important');
      userSelectRef.current.value = document.body.style.getPropertyValue(
        '-webkit-user-select',
      );
      userSelectRef.current.priority = document.body.style.getPropertyPriority(
        '-webkit-user-select',
      );
      document.body.style.setProperty('-webkit-user-select', 'none', 'important');
    };

    const clearCursor = () => {
      editorRoot?.style.setProperty('cursor', 'text');
      document.body?.style.setProperty('cursor', 'default');
      document.body.style.setProperty(
        '-webkit-user-select',
        userSelectRef.current.value,
        userSelectRef.current.priority,
      );
    };

    const applySize = (nextW, nextH) => {
      currentWidth = nextW;
      currentHeight = nextH;
      image.style.setProperty('width', `${nextW}px`, 'important');
      image.style.setProperty('height', `${nextH}px`, 'important');
      image.style.setProperty('max-width', 'none', 'important');
      image.style.setProperty('max-height', 'none', 'important');
      onResize?.(nextW, nextH);
    };

    setCursor(direction);
    controlWrapper.classList.add('pol-lex-image-resizer--active');
    applySize(Math.round(startWidth), Math.round(startHeight));
    onResizeStart?.();

    const onMove = (moveEvent) => {
      const z = calculateZoomLevel(image) || 1;
      const isHorizontal = direction & (Direction.east | Direction.west);
      const isVertical = direction & (Direction.south | Direction.north);

      if (keepAspectRatio) {
        let rawW = startWidth;
        if (isHorizontal && isVertical) {
          let diff = Math.floor(startX - moveEvent.clientX / z);
          diff = direction & Direction.east ? -diff : diff;
          rawW = startWidth + diff;
        } else if (isVertical) {
          let diff = Math.floor(startY - moveEvent.clientY / z);
          diff = direction & Direction.south ? -diff : diff;
          const rawH = startHeight + diff;
          rawW = rawH * ratio;
        } else {
          let diff = Math.floor(startX - moveEvent.clientX / z);
          diff = direction & Direction.east ? -diff : diff;
          rawW = startWidth + diff;
        }
        const sized = clampAspectSize(rawW, ratio, minW, minH, maxW, maxH);
        applySize(sized.width, sized.height);
        return;
      }

      if (isVertical && !isHorizontal) {
        let diff = Math.floor(startY - moveEvent.clientY / z);
        diff = direction & Direction.south ? -diff : diff;
        const h = clamp(startHeight + diff, minH, maxH);
        applySize(Math.round(currentWidth), Math.round(h));
      } else {
        let diff = Math.floor(startX - moveEvent.clientX / z);
        diff = direction & Direction.east ? -diff : diff;
        const w = clamp(startWidth + diff, minW, maxW);
        applySize(Math.round(w), Math.round(currentHeight));
      }
    };

    const onUp = () => {
      controlWrapper.classList.remove('pol-lex-image-resizer--active');
      clearCursor();
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      onResizeEnd?.(Math.round(currentWidth), Math.round(currentHeight));
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  };

  const handleClass = 'pol-lex-image-resizer__handle';

  return (
    <div
      ref={controlWrapperRef}
      className={`pol-lex-image-resizer${handlesInset ? ' pol-lex-image-resizer--inset' : ''}`}
    >
      <div
        className={`${handleClass} pol-lex-image-resizer__n`}
        onPointerDown={(e) => handlePointerDown(e, Direction.north)}
      />
      <div
        className={`${handleClass} pol-lex-image-resizer__ne`}
        onPointerDown={(e) => handlePointerDown(e, Direction.north | Direction.east)}
      />
      <div
        className={`${handleClass} pol-lex-image-resizer__e`}
        onPointerDown={(e) => handlePointerDown(e, Direction.east)}
      />
      <div
        className={`${handleClass} pol-lex-image-resizer__se`}
        onPointerDown={(e) => handlePointerDown(e, Direction.south | Direction.east)}
      />
      <div
        className={`${handleClass} pol-lex-image-resizer__s`}
        onPointerDown={(e) => handlePointerDown(e, Direction.south)}
      />
      <div
        className={`${handleClass} pol-lex-image-resizer__sw`}
        onPointerDown={(e) => handlePointerDown(e, Direction.south | Direction.west)}
      />
      <div
        className={`${handleClass} pol-lex-image-resizer__w`}
        onPointerDown={(e) => handlePointerDown(e, Direction.west)}
      />
      <div
        className={`${handleClass} pol-lex-image-resizer__nw`}
        onPointerDown={(e) => handlePointerDown(e, Direction.north | Direction.west)}
      />
    </div>
  );
}
