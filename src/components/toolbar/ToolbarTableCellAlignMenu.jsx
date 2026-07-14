/**
 * 툴바 — 표 셀 글자 가로·세로 정렬
 */
import { useCallback, useEffect, useState } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { SELECTION_CHANGE_COMMAND, COMMAND_PRIORITY_LOW } from 'lexical';

import { isEditorSelectionInTable } from '../../utils/TableCellBackground';
import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import { isEditorComposing } from '../../utils/EditorComposition';
import {
  $applyTableCellTextAlignToSelection,
  currentCellTextAlign,
  POL_TABLE_CELL_ALIGN_CENTER,
  POL_TABLE_CELL_ALIGN_LEFT,
  POL_TABLE_CELL_ALIGN_RIGHT,
} from '../../utils/TableCellTextAlign';
import {
  applyInlineImageAlign,
  currentInlineImageAlignInTable,
  mapCellAlignToImageAlign,
} from '../../utils/InlineImageAlign';
import {
  $applyTableCellVerticalAlignToSelection,
  currentCellVerticalAlign,
  POL_TABLE_CELL_VALIGN_BOTTOM,
  POL_TABLE_CELL_VALIGN_MIDDLE,
  POL_TABLE_CELL_VALIGN_TOP,
} from '../../utils/TableCellVerticalAlign';

const HORIZONTAL_ALIGN_BUTTONS = [
  { value: POL_TABLE_CELL_ALIGN_LEFT, label: '◀', title: '셀 글자 · 왼쪽' },
  { value: POL_TABLE_CELL_ALIGN_CENTER, label: '▣', title: '셀 글자 · 가운데 (상하좌우)' },
  { value: POL_TABLE_CELL_ALIGN_RIGHT, label: '▶', title: '셀 글자 · 오른쪽' },
];

const VERTICAL_ALIGN_BUTTONS = [
  { value: POL_TABLE_CELL_VALIGN_TOP, label: '↑', title: '셀 글자 · 위쪽' },
  { value: POL_TABLE_CELL_VALIGN_MIDDLE, label: '↕', title: '셀 글자 · 세로 가운데' },
  { value: POL_TABLE_CELL_VALIGN_BOTTOM, label: '↓', title: '셀 글자 · 아래쪽' },
];

export default function ToolbarTableCellAlignMenu({ disabled }) {
  const [editor] = useLexicalComposerContext();
  const [inTable, setInTable] = useState(false);
  const [activeAlign, setActiveAlign] = useState(POL_TABLE_CELL_ALIGN_LEFT);
  const [activeValign, setActiveValign] = useState(POL_TABLE_CELL_VALIGN_TOP);

  const syncState = useCallback(() => {
    if (isEditorComposing(editor)) return;
    const active = isEditorSelectionInTable(editor);
    setInTable(active);
    if (active) {
      const imageAlign = currentInlineImageAlignInTable(editor);
      if (imageAlign) {
        setActiveAlign(imageAlign);
      } else {
        setActiveAlign(currentCellTextAlign(editor));
      }
      setActiveValign(currentCellVerticalAlign(editor));
    } else {
      setActiveAlign(POL_TABLE_CELL_ALIGN_LEFT);
      setActiveValign(POL_TABLE_CELL_VALIGN_TOP);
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

  const applyAlign = (value) => {
    if (disabled || !inTable) return;
    if (applyInlineImageAlign(editor, mapCellAlignToImageAlign(value))) {
      setActiveAlign(mapCellAlignToImageAlign(value));
      focusEditorIfAppropriate(editor);
      return;
    }
    editor.update(() => {
      $applyTableCellTextAlignToSelection(editor, value);
    });
    setActiveAlign(value);
    if (value === POL_TABLE_CELL_ALIGN_CENTER) {
      setActiveValign(POL_TABLE_CELL_VALIGN_MIDDLE);
    }
    focusEditorIfAppropriate(editor);
  };

  const applyValign = (value) => {
    if (disabled || !inTable) return;
    editor.update(() => {
      $applyTableCellVerticalAlignToSelection(editor, value);
    });
    setActiveValign(value);
    focusEditorIfAppropriate(editor);
  };

  return (
    <>
      <span className="pol-lex-cell-align-group" title="표 셀 가로 정렬">
        {HORIZONTAL_ALIGN_BUTTONS.map((btn) => (
          <button
            key={btn.value}
            type="button"
            className={`pol-lex-cell-align-btn${activeAlign === btn.value ? ' is-active' : ''}`}
            title={btn.title}
            disabled={disabled || !inTable}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyAlign(btn.value)}
          >
            {btn.label}
          </button>
        ))}
      </span>
      <span className="pol-lex-cell-align-group" title="표 셀 세로 정렬">
        {VERTICAL_ALIGN_BUTTONS.map((btn) => (
          <button
            key={btn.value}
            type="button"
            className={`pol-lex-cell-align-btn${activeValign === btn.value ? ' is-active' : ''}`}
            title={btn.title}
            disabled={disabled || !inTable}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyValign(btn.value)}
          >
            {btn.label}
          </button>
        ))}
      </span>
    </>
  );
}

/** 표 셀 안이면 셀 정렬, 아니면 FORMAT_ELEMENT_COMMAND용 값 그대로 반환 */
export function applyTableOrBlockAlign(editor, align) {
  if (!isEditorSelectionInTable(editor)) {
    return false;
  }
  if (applyInlineImageAlign(editor, mapCellAlignToImageAlign(align))) {
    return true;
  }
  editor.update(() => {
    $applyTableCellTextAlignToSelection(editor, align);
  });
  return true;
}
