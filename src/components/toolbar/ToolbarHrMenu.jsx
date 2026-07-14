/**
 * 툴바 — 가로 구분선 (한 줄 / 두 줄)
 */
import { INSERT_HORIZONTAL_RULE_COMMAND } from '@lexical/extension';
import { useEffect, useRef, useState } from 'react';

import { INSERT_POL_DOUBLE_DIVIDER_COMMAND } from '../../utils/HorizontalRuleCommands';

import { focusEditorIfAppropriate } from '../../utils/EditorFocus';

export default function ToolbarHrMenu({ editor, disabled }) {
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

  const Item = ({ children, onPick, title, previewClass }) => (
    <button
      type="button"
      role="menuitem"
      className="pol-lex-insert-item pol-lex-hr-menu-item"
      title={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => run(onPick)}
    >
      <span className="pol-lex-hr-menu-label">{children}</span>
      <span
        className={`pol-lex-hr-menu-preview ${previewClass}`}
        aria-hidden
      />
    </button>
  );

  return (
    <div className="pol-lex-insert-wrap" ref={wrapRef}>
      <button
        type="button"
        className="pol-lex-insert-trigger pol-lex-hr-insert-trigger"
        title="가로 구분선 삽입"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        구분선
      </button>
      {open && (
        <div className="pol-lex-insert-menu pol-lex-hr-insert-menu" role="menu">
          <Item
            title="한 줄 가로 구분선"
            previewClass="pol-lex-hr-menu-preview--single"
            onPick={() =>
              editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined)
            }
          >
            한줄 구분선
          </Item>
          <Item
            title="두 줄 가로 구분선"
            previewClass="pol-lex-hr-menu-preview--double"
            onPick={() =>
              editor.dispatchCommand(INSERT_POL_DOUBLE_DIVIDER_COMMAND, undefined)
            }
          >
            두줄 구분선
          </Item>
        </div>
      )}
    </div>
  );
}
