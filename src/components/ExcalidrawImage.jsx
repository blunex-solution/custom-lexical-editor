/**
 * Lexical Playground ExcalidrawImage (MIT) — JSX 포팅
 */
import { exportToSvg } from '@excalidraw/excalidraw';
import React, { useEffect, useState } from 'react';

const removeStyleFromSvg_HACK = (svg) => {
  const styleTag = svg?.firstElementChild?.firstElementChild;
  const viewBox = svg.getAttribute('viewBox');
  if (viewBox != null) {
    const viewBoxDimensions = viewBox.split(' ');
    svg.setAttribute('width', viewBoxDimensions[2]);
    svg.setAttribute('height', viewBoxDimensions[3]);
  }
  if (styleTag && styleTag.tagName === 'style') {
    styleTag.remove();
  }
};

export default function ExcalidrawImage({
  elements,
  files,
  imageContainerRef,
  appState,
  rootClassName = null,
  width = 'inherit',
  height = 'inherit',
}) {
  const [svgHtml, setSvgHtml] = useState('');

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const svg = await exportToSvg({
          appState,
          elements,
          files,
        });
        removeStyleFromSvg_HACK(svg);
        svg.setAttribute('width', '100%');
        svg.setAttribute('height', '100%');
        svg.setAttribute('display', 'block');
        if (!cancelled) {
          setSvgHtml(svg.outerHTML);
        }
      } catch (err) {
        console.error('[ExcalidrawImage]', err);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [elements, files, appState]);

  const containerStyle = {};
  if (width !== 'inherit') containerStyle.width = `${width}px`;
  if (height !== 'inherit') containerStyle.height = `${height}px`;

  return (
    <div
      ref={(node) => {
        if (imageContainerRef) {
          imageContainerRef.current = node;
        }
      }}
      className={rootClassName ?? ''}
      style={containerStyle}
      dangerouslySetInnerHTML={{ __html: svgHtml }}
    />
  );
}
