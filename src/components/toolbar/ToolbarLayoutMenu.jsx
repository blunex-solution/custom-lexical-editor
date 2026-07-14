/**
 * 툴바 — 글 옆 표·2열 레이아웃 (한글 스타일 나란히 배치)
 */
import { useEffect, useRef, useState } from 'react';

import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import {
  insertApprovalBlockLayout,
  insertColumnLayout,
  insertLayoutWithTableInColumn,
} from '../../utils/LayoutInsert';
import { insertDocMetaWithApprovalLineBlock } from '../../utils/TableApprovalPairUtils';
import { insertTableWithWrap } from '../../plugins/TableLayoutPlugin';

export default function ToolbarLayoutMenu({ editor, disabled }) {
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
        className="pol-lex-insert-trigger pol-lex-layout-trigger"
        title="글과 표를 나란히 배치 (2열·결재란·플로트)"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        글|표
      </button>
      {open && (
        <div className="pol-lex-insert-menu pol-lex-layout-menu" role="menu">
          <div className="pol-lex-insert-section">2열 (글 + 표)</div>
          <Item
            onPick={() => insertDocMetaWithApprovalLineBlock(editor)}
            title="왼쪽 문서정보 표 + 오른쪽 매트릭스 결재선 (업무처리요청서 상단)"
          >
            문서정보 + 결재선 (한 줄)
          </Item>
          <Item
            onPick={() => insertApprovalBlockLayout(editor)}
            title="왼쪽 글 + 오른쪽 4열 결재 표 · 열 경계를 드래그해 영역 너비 조절"
          >
            결재란 (글 + 표 4열)
          </Item>
          <Item
            onPick={() =>
              insertLayoutWithTableInColumn(editor, {
                template: '2fr 1fr',
                rows: 3,
                cols: 3,
                tableColumnIndex: 1,
              })
            }
            title="왼쪽 넓게 글, 오른쪽에 3×3 표"
          >
            글 + 표 3×3 (2:1)
          </Item>
          <Item
            onPick={() => insertColumnLayout(editor, '1fr 1fr')}
            title="빈 2열 — 각 열에 글·표를 직접 입력"
          >
            2열 레이아웃 (빈 칸)
          </Item>
          <Item
            onPick={() => insertColumnLayout(editor, '1fr 2fr')}
            title="왼쪽 좁게·오른쪽 넓게"
          >
            2열 (1:2)
          </Item>
          <Item
            onPick={() => insertColumnLayout(editor, '2fr 1fr')}
            title="왼쪽 넓게·오른쪽 좁게"
          >
            2열 (2:1)
          </Item>
          <div className="pol-lex-insert-section">본문 안 글 옆 표</div>
          <Item
            onPick={() => insertTableWithWrap(editor, 3, 3, 'float-right')}
            title="표를 오른쪽에 두고 왼쪽·아래로 글이 흐름"
          >
            표 오른쪽 (글 감싸기)
          </Item>
          <Item
            onPick={() => insertTableWithWrap(editor, 3, 3, 'float-left')}
            title="표를 왼쪽에 두고 오른쪽·아래로 글이 흐름"
          >
            표 왼쪽 (글 감싸기)
          </Item>
          <Item
            onPick={() => insertTableWithWrap(editor, 3, 3, 'inline')}
            title="한 줄에 표를 나란히"
          >
            표 한 줄 나란히
          </Item>
        </div>
      )}
    </div>
  );
}
