import React, { useEffect, useRef, useState } from 'react';

import { PAGE_ORIENTATIONS, PAGE_SIZES, saveStoredPageLayout } from '../../utils/PageLayoutConfig';

export default function ToolbarPageSizeMenu({
  disabled,
  pageSizeId,
  orientation,
  onLayoutChange,
}) {
  const [open, setOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(true);
  const [orientOpen, setOrientOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const currentSize = PAGE_SIZES.find((s) => s.id === pageSizeId) || PAGE_SIZES[1];
  const isPageless = pageSizeId === 'pageless';

  const pickSize = (id) => {
    const next = { pageSizeId: id, orientation };
    saveStoredPageLayout(next);
    onLayoutChange(next);
    if (id === 'pageless') setOpen(false);
  };

  const pickOrientation = (id) => {
    const next = { pageSizeId, orientation: id };
    saveStoredPageLayout(next);
    onLayoutChange(next);
  };

  return (
    <div className="pol-lex-page-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className="pol-lex-page-menu-trigger"
        title="용지 크기"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        <span className="pol-lex-page-menu-trigger__icon" aria-hidden>
          ▤
        </span>
        <span className="pol-lex-page-menu-trigger__label">
          {isPageless ? 'Pageless' : currentSize.labelKo}
        </span>
        <span className="pol-lex-page-menu-trigger__caret">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="pol-lex-page-menu" role="menu">
          <button
            type="button"
            className="pol-lex-page-menu__section-head"
            onClick={() => setSizeOpen((v) => !v)}
          >
            <span>Page size</span>
            <span>{sizeOpen ? '▲' : '▼'}</span>
          </button>
          {sizeOpen && (
            <ul className="pol-lex-page-menu__list">
              {PAGE_SIZES.map((size) => (
                <li key={size.id}>
                  <button
                    type="button"
                    role="menuitemradio"
                    className={
                      size.id === pageSizeId
                        ? 'pol-lex-page-menu__item is-selected'
                        : 'pol-lex-page-menu__item'
                    }
                    aria-checked={size.id === pageSizeId}
                    onClick={() => pickSize(size.id)}
                  >
                    {size.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!isPageless && (
            <>
              <button
                type="button"
                className="pol-lex-page-menu__section-head"
                onClick={() => setOrientOpen((v) => !v)}
              >
                <span>Orientation</span>
                <span>{orientOpen ? '▲' : '▼'}</span>
              </button>
              {orientOpen && (
                <ul className="pol-lex-page-menu__list">
                  {PAGE_ORIENTATIONS.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        role="menuitemradio"
                        className={
                          o.id === orientation
                            ? 'pol-lex-page-menu__item is-selected'
                            : 'pol-lex-page-menu__item'
                        }
                        aria-checked={o.id === orientation}
                        onClick={() => pickOrientation(o.id)}
                      >
                        {o.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
