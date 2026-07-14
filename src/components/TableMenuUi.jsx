/**
 * 표 셀 액션 메뉴용 간단 UI (Lexical Playground ColorPicker / DropDown 대체)
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { MIN_ROW_HEIGHT } from '../utils/TableCellWidth';

const PRESET_COLORS = [
  '#ffffff',
  '#f3f4f6',
  '#fef3c7',
  '#fde68a',
  '#bbf7d0',
  '#93c5fd',
  '#c4b5fd',
  '#fbcfe8',
  '#fecaca',
  '#e5e7eb',
  '#9ca3af',
  '#374151',
];

/** 한글·MS Office 글자색 팔레트 (기본 9색 × 명도 단계) */
export const TEXT_COLOR_PRESETS = [
  '#000000',
  '#7f7f7f',
  '#c00000',
  '#ff0000',
  '#ffc000',
  '#ffff00',
  '#92d050',
  '#00b050',
  '#00b0f0',
  '#0070c0',
  '#002060',
  '#7030a0',
  '#ffffff',
  '#d9d9d9',
  '#f4cccc',
  '#fce4d6',
  '#fff2cc',
  '#ffffcc',
  '#e2efda',
  '#d9ead3',
  '#d0e0e3',
  '#c9daf8',
  '#cfe2f3',
  '#d9d2e9',
];

export function useTableMenuModal() {
  const [modal, setModal] = useState(null);

  const close = useCallback(() => setModal(null), []);

  const showModal = useCallback((title, renderContent) => {
    setModal({ title, renderContent });
  }, []);

  const modalElement = useMemo(() => {
    if (!modal) return null;
    return createPortal(
      <div
        className="pol-lex-table-modal-backdrop"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="pol-lex-table-modal" role="dialog">
          <header className="pol-lex-table-modal__header">
            <span>{modal.title}</span>
            <button type="button" onClick={close} aria-label="닫기">
              ×
            </button>
          </header>
          <div className="pol-lex-table-modal__body">{modal.renderContent(close)}</div>
        </div>
      </div>,
      document.body
    );
  }, [modal, close]);

  return [modalElement, showModal];
}

export function TextColorPicker({ color, onChange }) {
  const [customColor, setCustomColor] = useState(color || '#000000');

  useEffect(() => {
    if (color) {
      setCustomColor(color);
    }
  }, [color]);

  const normalized = (color || '').toLowerCase();

  return (
    <div className="pol-lex-text-color-picker">
      <div className="pol-lex-text-color-picker__grid">
        {TEXT_COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            className={normalized === c.toLowerCase() ? 'is-active' : ''}
            style={{ backgroundColor: c }}
            title={c}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
      <label className="pol-lex-text-color-picker__custom">
        <span>직접 선택</span>
        <input
          type="color"
          value={customColor}
          onMouseDown={(e) => e.preventDefault()}
          onChange={(e) => {
            setCustomColor(e.target.value);
            onChange(e.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className="pol-lex-text-color-picker__auto"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onChange('')}
      >
        자동
      </button>
    </div>
  );
}

export function TableCellColorPicker({ color, onChange }) {
  const [customColor, setCustomColor] = useState(color || '#ffffff');

  useEffect(() => {
    if (color) {
      setCustomColor(color);
    }
  }, [color]);

  return (
    <div className="pol-lex-table-color-picker">
      <div className="pol-lex-table-color-picker__grid">
        {PRESET_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className={color === c ? 'is-active' : ''}
            style={{ backgroundColor: c }}
            title={c}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
      <label className="pol-lex-table-color-picker__custom">
        <span>직접 선택</span>
        <input
          type="color"
          value={customColor}
          onChange={(e) => {
            setCustomColor(e.target.value);
            onChange(e.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className="pol-lex-table-color-picker__clear"
        onClick={() => onChange('')}
      >
        배경색 없음
      </button>
    </div>
  );
}

export function TableVerticalAlignItems({ onPick }) {
  return (
    <>
      <button type="button" className="item" onClick={() => onPick('top')}>
        <span className="text">세로 · 위쪽</span>
      </button>
      <button type="button" className="item" onClick={() => onPick('middle')}>
        <span className="text">세로 · 가운데</span>
      </button>
      <button type="button" className="item" onClick={() => onPick('bottom')}>
        <span className="text">세로 · 아래쪽</span>
      </button>
    </>
  );
}

const HORIZONTAL_ALIGN_LABELS = {
  left: '가로 · 왼쪽',
  center: '가로 · 가운데',
  right: '가로 · 오른쪽',
};

export function TableCellHorizontalAlignItems({ onPick, current }) {
  return (
    <>
      {Object.entries(HORIZONTAL_ALIGN_LABELS).map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={`item${current === value ? ' active' : ''}`}
          onClick={() => onPick(value)}
        >
          <span className="text">{label}</span>
        </button>
      ))}
    </>
  );
}

const BORDER_LABELS = {
  solid: '실선',
  dashed: '점선',
  none: '투명',
};

export function TableCellSizePicker({
  columnWidth,
  rowHeight,
  onApplyColumnWidth,
  onApplyRowHeight,
  showColumnWidth = true,
  showRowHeight = true,
}) {
  const [widthInput, setWidthInput] = React.useState(String(columnWidth));
  const [heightInput, setHeightInput] = React.useState(String(rowHeight));

  React.useEffect(() => {
    setWidthInput(String(columnWidth));
  }, [columnWidth]);

  React.useEffect(() => {
    setHeightInput(String(rowHeight));
  }, [rowHeight]);

  return (
    <div className="pol-lex-table-size-picker">
      {showColumnWidth ? (
        <>
          <label className="pol-lex-table-size-picker__field">
            <span>열 너비 (px)</span>
            <input
              type="number"
              min={28}
              step={1}
              value={widthInput}
              onChange={(e) => setWidthInput(e.target.value)}
            />
          </label>
          <div className="pol-lex-table-size-picker__quick">
            <button type="button" onClick={() => onApplyColumnWidth(72)}>
              좁게
            </button>
            <button type="button" onClick={() => onApplyColumnWidth(120)}>
              보통
            </button>
            <button type="button" onClick={() => onApplyColumnWidth(200)}>
              넓게
            </button>
          </div>
          <button
            type="button"
            className="pol-lex-table-size-picker__apply"
            onClick={() => onApplyColumnWidth(Number(widthInput))}
          >
            열 너비 적용
          </button>
        </>
      ) : null}
      {showRowHeight ? (
        <>
          <label className="pol-lex-table-size-picker__field">
            <span>행 높이 (px)</span>
            <input
              type="number"
              min={MIN_ROW_HEIGHT}
              step={1}
              value={heightInput}
              onChange={(e) => setHeightInput(e.target.value)}
            />
          </label>
          <div className="pol-lex-table-size-picker__quick">
            <button type="button" onClick={() => onApplyRowHeight(8)}>
              최소
            </button>
            <button type="button" onClick={() => onApplyRowHeight(20)}>
              낮게
            </button>
            <button type="button" onClick={() => onApplyRowHeight(28)}>
              보통
            </button>
            <button type="button" onClick={() => onApplyRowHeight(48)}>
              높게
            </button>
          </div>
          <button
            type="button"
            className="pol-lex-table-size-picker__apply"
            onClick={() => onApplyRowHeight(Number(heightInput))}
          >
            행 높이 적용
          </button>
        </>
      ) : null}
      <p className="pol-lex-table-size-picker__hint">
        셀 아래·오른쪽 가장자리를 드래그해도 조절할 수 있습니다.
      </p>
    </div>
  );
}

export function TableBorderStyleItems({ onPick, current }) {
  return (
    <>
      {Object.entries(BORDER_LABELS).map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={`item${current === value ? ' active' : ''}`}
          onClick={() => onPick(value)}
        >
          <span className="text">테두리 · {label}</span>
        </button>
      ))}
    </>
  );
}

export function TableCellDiagonalToggle({ enabled, onToggle }) {
  return (
    <button
      type="button"
      className={`item${enabled ? ' active' : ''}`}
      onClick={onToggle}
      data-test-id="table-cell-diagonal"
    >
      <span className="text">대각선 {enabled ? '· 제거' : '· 넣기'}</span>
    </button>
  );
}
