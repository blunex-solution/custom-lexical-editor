/**
 * 툴바 — 글자색 (한글오피스 스타일)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
  COMMAND_PRIORITY_LOW,
  SELECTION_CHANGE_COMMAND,
} from 'lexical';
import { $getSelectionStyleValueForProperty, $patchStyleText } from '@lexical/selection';
import { useCallback, useEffect, useRef, useState } from 'react';

import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import { isEditorComposing, registerUpdateListenerUnlessComposing } from '../../utils/EditorComposition';
import { TextColorPicker } from '../TableMenuUi';

const DEFAULT_TEXT_COLOR = '#000000';

export default function ToolbarTextColorMenu({ disabled }) {
  const [editor] = useLexicalComposerContext();
  const [open, setOpen] = useState(false);
  const [textColor, setTextColor] = useState('');
  const wrapRef = useRef(null);
  const savedSelectionRef = useRef(null);

  const saveSelection = useCallback(() => {
    editor.getEditorState().read(
      () => {
        const sel = $getSelection();
        if ($isRangeSelection(sel)) {
          savedSelectionRef.current = sel.clone();
        }
      },
      { editor },
    );
  }, [editor]);

  const syncColor = useCallback(() => {
    if (isEditorComposing(editor)) return;
    editor.getEditorState().read(
      () => {
        const sel = $getSelection();
        if (!$isRangeSelection(sel)) {
          setTextColor('');
          return;
        }
        const color = $getSelectionStyleValueForProperty(sel, 'color', '');
        setTextColor(color || '');
      },
      { editor },
    );
  }, [editor]);

  useEffect(() => {
    syncColor();
    return registerUpdateListenerUnlessComposing(editor, syncColor);
  }, [editor, syncColor]);

  useEffect(() => {
    return editor.registerCommand(
      SELECTION_CHANGE_COMMAND,
      () => {
        syncColor();
        return false;
      },
      COMMAND_PRIORITY_LOW,
    );
  }, [editor, syncColor]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const applyColor = (value) => {
    if (disabled) return;

    editor.focus();

    editor.update(() => {
      if (savedSelectionRef.current) {
        $setSelection(savedSelectionRef.current.clone());
      }
      let sel = $getSelection();
      if (!$isRangeSelection(sel)) {
        $getRoot().selectEnd();
        sel = $getSelection();
      }
      if (!$isRangeSelection(sel)) return;

      if (sel.isCollapsed()) {
        const anchorNode = sel.anchor.getNode();
        if ($isTextNode(anchorNode) && anchorNode.getTextContentSize() > 0) {
          anchorNode.select(0, anchorNode.getTextContentSize());
          sel = $getSelection();
        }
      }

      if (!$isRangeSelection(sel)) return;
      $patchStyleText(sel, { color: value ? value : null });
    });

    setTextColor(value || '');
    setOpen(false);
    savedSelectionRef.current = null;
    focusEditorIfAppropriate(editor);
  };

  const barColor = textColor || DEFAULT_TEXT_COLOR;

  return (
    <div className="pol-lex-text-color-wrap" ref={wrapRef}>
      <button
        type="button"
        className="pol-lex-text-color-trigger"
        title="글자색"
        disabled={disabled}
        aria-expanded={open}
        onMouseDown={(event) => {
          if (disabled) return;
          event.preventDefault();
          saveSelection();
        }}
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev);
          }
        }}
      >
        <span className="pol-lex-text-color-trigger__glyph" aria-hidden>
          A
        </span>
        <span
          className="pol-lex-text-color-trigger__bar"
          style={{ backgroundColor: barColor }}
          aria-hidden
        />
      </button>
      {open ? (
        <div className="pol-lex-text-color-menu" role="menu">
          <div className="pol-lex-text-color-menu__title">글자색</div>
          <TextColorPicker
            color={textColor || DEFAULT_TEXT_COLOR}
            onChange={applyColor}
          />
        </div>
      ) : null}
    </div>
  );
}
