/**
 * 툴바 — 표 삽입
 */
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import { useEffect, useRef, useState } from 'react';

import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import {
  insertNestedTable,
  isSelectionInTableCell,
  promptInsertNestedTable,
} from '../../utils/NestedTableInsert';
import { insertTableWithWrap } from '../../plugins/TableLayoutPlugin';

export default function ToolbarTableInsertMenu({ editor, disabled }) {
  const [open, setOpen] = useState(false);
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

  const closeAndFocus = () => {
    setOpen(false);
    focusEditorIfAppropriate(editor);
  };

  const run = (fn) => {
    if (disabled) return;
    fn();
    closeAndFocus();
  };

  const insertTableSized = (rows, cols) => {
    if (isSelectionInTableCell(editor)) {
      insertNestedTable(editor, rows, cols);
      return;
    }
    editor.dispatchCommand(INSERT_TABLE_COMMAND, {
      columns: String(cols),
      rows: String(rows),
      includeHeaders: true,
    });
  };

  const insertTablePrompt = () => {
    const r = window.prompt('표 행 수 (1–20)', '3');
    if (r === null) return;
    const c = window.prompt('표 열 수 (1–20)', '5');
    if (c === null) return;
    const rows = Math.min(20, Math.max(1, parseInt(r, 10) || 3));
    const cols = Math.min(20, Math.max(1, parseInt(c, 10) || 3));
    insertTableSized(rows, cols);
  };

  const Item = ({ children, onPick, title }) => (
    <button
      type="button"
      role="menuitem"
      className="pol-lex-insert-item"
      title={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => run(onPick)}
    >
      {children}
    </button>
  );

  return (
    <div className="pol-lex-insert-wrap" ref={wrapRef}>
      <button
        type="button"
        className="pol-lex-insert-trigger pol-lex-table-insert-trigger"
        title="표 삽입 (본문·셀 안)"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        표
      </button>
      {open && (
        <div className="pol-lex-insert-menu pol-lex-table-insert-menu" role="menu">
          <div className="pol-lex-insert-section">본문 표</div>
          <Item onPick={() => insertTableSized(3, 3)} title="3×3 표">
            표 3×3
          </Item>
          <Item onPick={() => insertTableSized(3, 5)} title="3×5 표">
            표 3×5
          </Item>
          <Item onPick={insertTablePrompt} title="행·열 수 입력">
            표 (크기 입력)…
          </Item>
          <div className="pol-lex-insert-section">셀 안 중첩 표</div>
          <Item
            onPick={() => insertNestedTable(editor, 3, 3)}
            title="선택한 표 셀 안에 3×3 표"
          >
            셀 안 표 3×3
          </Item>
          <Item
            onPick={() => promptInsertNestedTable(editor)}
            title="셀 안 표 크기 입력"
          >
            셀 안 표 (크기 입력)…
          </Item>
          <div className="pol-lex-insert-section">한 줄 배치</div>
          <Item
            onPick={() => insertTableWithWrap(editor, 3, 3, 'inline')}
            title="한 줄에 나란히 놓을 수 있는 표"
          >
            표 3×3 (한 줄·나란히)
          </Item>
        </div>
      )}
    </div>
  );
}
