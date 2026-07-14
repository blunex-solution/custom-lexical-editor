/**
 * 툴바 — 표 셀 배경색
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { SELECTION_CHANGE_COMMAND, COMMAND_PRIORITY_LOW } from 'lexical';

import {
  $applyTableCellBackgroundToSelection,
  currentCellBackgroundColor,
  isEditorSelectionInTable,
} from '../../utils/TableCellBackground';
import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import { isEditorComposing } from '../../utils/EditorComposition';
import { TableCellColorPicker } from '../TableMenuUi';

export default function ToolbarTableCellBackgroundMenu({ disabled }) {
  const [editor] = useLexicalComposerContext();
  const [open, setOpen] = useState(false);
  const [inTable, setInTable] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState('');
  const wrapRef = useRef(null);

  const syncState = useCallback(() => {
    if (isEditorComposing(editor)) return;
    const active = isEditorSelectionInTable(editor);
    setInTable(active);
    if (active) {
      setBackgroundColor(currentCellBackgroundColor(editor) || '');
    } else {
      setBackgroundColor('');
    }
  }, [editor]);

  useEffect(() => {
    syncState();
    return editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        syncState();
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
  }, [editor, syncState]);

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

  const applyColor = (value) => {
    if (disabled || !inTable) return;
    editor.update(() => {
      $applyTableCellBackgroundToSelection(editor, value);
    });
    setBackgroundColor(value || '');
    setOpen(false);
    focusEditorIfAppropriate(editor);
  };

  const swatchStyle = backgroundColor
    ? { backgroundColor }
    : {
        background:
          'linear-gradient(135deg, #fff 45%, #e5e7eb 45%, #e5e7eb 55%, #fff 55%)',
      };

  return (
    <div className="pol-lex-insert-wrap pol-lex-cell-bg-wrap" ref={wrapRef}>
      <button
        type="button"
        className="pol-lex-insert-trigger pol-lex-cell-bg-trigger"
        title="표 셀 배경색 (셀 안에서 사용)"
        disabled={disabled || !inTable}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !disabled && inTable && setOpen((v) => !v)}
      >
        <span className="pol-lex-cell-bg-swatch" style={swatchStyle} aria-hidden />
        셀색
      </button>
      {open && (
        <div className="pol-lex-insert-menu pol-lex-cell-bg-menu" role="menu">
          <div className="pol-lex-insert-section">셀 배경색</div>
          <TableCellColorPicker color={backgroundColor} onChange={applyColor} />
        </div>
      )}
    </div>
  );
}
