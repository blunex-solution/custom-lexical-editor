/**
 * 툴바 — 표 행 높이 조절
 */
import { useCallback, useEffect, useState } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { SELECTION_CHANGE_COMMAND, COMMAND_PRIORITY_LOW } from 'lexical';

import { isEditorSelectionInTable } from '../../utils/TableCellBackground';
import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import { isEditorComposing } from '../../utils/EditorComposition';
import {
  $adjustTableRowHeightForCell,
  $applyRowHeightToSelection,
  $getSelectedTableCells,
  currentCellRowHeight,
  MIN_ROW_HEIGHT,
} from '../../utils/TableCellWidth';
import { scheduleFitAllTableImages } from '../../utils/TableImageFit';

const ROW_HEIGHT_STEP = 4;

export default function ToolbarTableRowHeightMenu({ disabled }) {
  const [editor] = useLexicalComposerContext();
  const [inTable, setInTable] = useState(false);
  const [rowHeight, setRowHeight] = useState(MIN_ROW_HEIGHT);
  const [heightInput, setHeightInput] = useState(String(MIN_ROW_HEIGHT));

  const syncState = useCallback(() => {
    if (isEditorComposing(editor)) return;
    const active = isEditorSelectionInTable(editor);
    setInTable(active);
    if (active) {
      const next = currentCellRowHeight(editor);
      setRowHeight(next);
      setHeightInput(String(next));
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

  const applyHeight = useCallback(
    (value) => {
      if (disabled || !inTable) return;
      const height = Math.max(MIN_ROW_HEIGHT, Math.round(value));
      editor.update(() => {
        $applyRowHeightToSelection(editor, height);
      });
      setRowHeight(height);
      setHeightInput(String(height));
      scheduleFitAllTableImages(editor, { force: true, overrideUserSized: true });
      focusEditorIfAppropriate(editor);
    },
    [disabled, editor, inTable],
  );

  const adjustHeight = useCallback(
    (delta) => {
      if (disabled || !inTable) return;
      editor.update(() => {
        const cells = $getSelectedTableCells();
        if (!cells.length) return;
        $adjustTableRowHeightForCell(cells[0], delta, editor);
      });
      scheduleFitAllTableImages(editor, { force: true, overrideUserSized: true });
      syncState();
      focusEditorIfAppropriate(editor);
    },
    [disabled, editor, inTable, syncState],
  );

  const commitInput = useCallback(() => {
    const parsed = Number(heightInput);
    if (!Number.isFinite(parsed)) {
      setHeightInput(String(rowHeight));
      return;
    }
    applyHeight(parsed);
  }, [applyHeight, heightInput, rowHeight]);

  return (
    <span className="pol-lex-row-height-group" title="표 행 높이">
      <button
        type="button"
        className="pol-lex-row-height-btn"
        title="행 높이 줄이기"
        disabled={disabled || !inTable}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => adjustHeight(-ROW_HEIGHT_STEP)}
      >
        −
      </button>
      <input
        type="number"
        className="pol-lex-row-height-input"
        min={MIN_ROW_HEIGHT}
        step={1}
        title="행 높이 (px)"
        disabled={disabled || !inTable}
        value={heightInput}
        onChange={(e) => setHeightInput(e.target.value)}
        onBlur={commitInput}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitInput();
          }
        }}
      />
      <button
        type="button"
        className="pol-lex-row-height-btn"
        title="행 높이 늘리기"
        disabled={disabled || !inTable}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => adjustHeight(ROW_HEIGHT_STEP)}
      >
        +
      </button>
    </span>
  );
}
