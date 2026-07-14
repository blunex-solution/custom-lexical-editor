/**
 * 툴바 — 양식·미디어·날짜 등 기타 삽입
 */
import { $createCodeHighlightNode, $createCodeNode } from '@lexical/code';
import { insertList } from '@lexical/list';
import { $createQuoteNode } from '@lexical/rich-text';
import { $setBlocksType } from '@lexical/selection';
import { $getSelection, $isRangeSelection } from 'lexical';
import { useEffect, useRef, useState } from 'react';

import { focusEditorIfAppropriate } from '../../utils/EditorFocus';
import { OPEN_EXCALIDRAW_MODAL_COMMAND } from '../../utils/ExcalidrawCommands';
import {
  promptInsertApprovalGrid,
  promptInsertApprovalLine,
  promptInsertCategoryContent,
  promptInsertCenterMarker,
  promptInsertColumnTable,
  promptInsertContactLine,
  promptInsertDateRow,
  promptInsertFormTitle,
  promptInsertLogoTitleHeader,
  promptInsertInfoGrid,
  promptInsertLabelRow,
  promptInsertLexicalTable,
  promptInsertSectionTitle,
  promptInsertSignRow,
  promptInsertVerticalContentBlock,
} from '../../utils/FormInsert';
import {
  addDays,
  insertDateParagraph,
  parseYmdLocal,
  pickInsertImageFromFile,
  promptInsertImageFromUrl,
  promptInsertYouTubeLink,
} from '../../utils/LexicalInsertExtras';

export default function ToolbarExtrasMenu({ editor, disabled }) {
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

  const insertCodeBlock = () => {
    editor.update(() => {
      const sel = $getSelection();
      if (!$isRangeSelection(sel)) return;
      const code = $createCodeNode('plaintext');
      const line = $createCodeHighlightNode('');
      code.append(line);
      sel.insertNodes([code]);
    });
  };

  const setQuote = () => {
    editor.update(() => {
      const sel = $getSelection();
      if ($isRangeSelection(sel)) {
        $setBlocksType(sel, () => $createQuoteNode());
      }
    });
  };

  const insertDateToday = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    insertDateParagraph(editor, d);
  };

  const insertDateFromPrompt = () => {
    const s = window.prompt('날짜 (YYYY-MM-DD)', new Date().toISOString().slice(0, 10));
    if (s === null) return;
    const d = parseYmdLocal(s);
    if (!d) {
      window.alert('형식이 올바르지 않습니다. 예: 2026-05-15');
      return;
    }
    insertDateParagraph(editor, d);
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

  const FormItem = ({ onPick, title }) => (
    <Item onPick={onPick} title={title}>
      {title}
    </Item>
  );

  return (
    <div className="pol-lex-insert-wrap" ref={wrapRef}>
      <button
        type="button"
        className="pol-lex-insert-trigger pol-lex-extras-trigger"
        title="양식·미디어·날짜 등 삽입"
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        기타
      </button>
      {open && (
        <div className="pol-lex-insert-menu pol-lex-extras-menu" role="menu">
          <div className="pol-lex-insert-section">블록</div>
          <Item onPick={() => insertList(editor, 'check')} title="체크 목록">
            체크 목록
          </Item>
          <Item onPick={insertCodeBlock} title="코드 블록">
            코드 블록
          </Item>
          <Item onPick={setQuote} title="인용">
            인용
          </Item>
          <div className="pol-lex-insert-section">양식 구성</div>
          <FormItem
            onPick={() => promptInsertLexicalTable(editor)}
            title="Lexical 편집 가능한 빈 표"
          />
          <FormItem
            onPick={() => promptInsertFormTitle(editor)}
            title="가운데 정렬 양식 제목"
          />
          <FormItem
            onPick={() => promptInsertLogoTitleHeader(editor)}
            title="로고(이미지) + 가운데 양식 제목 (업무처리요청서 형)"
          />
          <FormItem
            onPick={() => promptInsertLabelRow(editor)}
            title="라벨 + 입력 1행"
          />
          <FormItem
            onPick={() => promptInsertApprovalLine(editor)}
            title="결재 단계 수·이름 입력"
          />
          <FormItem
            onPick={() => promptInsertVerticalContentBlock(editor)}
            title="세로 라벨 + 본문"
          />
          <FormItem onPick={() => promptInsertDateRow(editor)} title="날짜 입력 행" />
          <FormItem onPick={() => promptInsertSignRow(editor)} title="서명·확인 칸" />
          <FormItem
            onPick={() => promptInsertInfoGrid(editor)}
            title="2열 정보표 (행 수 지정)"
          />
          <FormItem
            onPick={() => promptInsertContactLine(editor)}
            title="연락처·내선 한 줄"
          />
          <FormItem
            onPick={() => promptInsertApprovalGrid(editor)}
            title="결재/담당·공람/보존년한 행"
          />
          <FormItem
            onPick={() => promptInsertSectionTitle(editor)}
            title="1. 개요 형 섹션"
          />
          <FormItem
            onPick={() => promptInsertCenterMarker(editor)}
            title="--- 아 래 --- / --끝--"
          />
          <FormItem
            onPick={() => promptInsertColumnTable(editor)}
            title="현황/결과 비교 N열 표"
          />
          <FormItem
            onPick={() => promptInsertCategoryContent(editor)}
            title="구분/내용 + 중첩 표"
          />
          <div className="pol-lex-insert-section">미디어·링크</div>
          <Item onPick={() => promptInsertImageFromUrl(editor)} title="이미지 URL">
            이미지 (URL)…
          </Item>
          <Item onPick={() => pickInsertImageFromFile(editor)} title="PC에서 이미지 파일 선택">
            이미지 (파일)…
          </Item>
          <Item onPick={() => promptInsertYouTubeLink(editor)} title="YouTube 링크 문단">
            YouTube 링크…
          </Item>
          <div className="pol-lex-insert-section">Excalidraw · 날짜</div>
          <Item
            onPick={() => editor.dispatchCommand(OPEN_EXCALIDRAW_MODAL_COMMAND, undefined)}
            title="그리기 모달에서 Excalidraw 삽입"
          >
            Excalidraw
          </Item>
          <Item onPick={insertDateToday} title="오늘 날짜 문단">
            날짜 · 오늘
          </Item>
          <Item onPick={() => insertDateParagraph(editor, addDays(new Date(), -1))} title="어제 날짜">
            날짜 · 어제
          </Item>
          <Item onPick={() => insertDateParagraph(editor, addDays(new Date(), 1))} title="내일 날짜">
            날짜 · 내일
          </Item>
          <Item onPick={insertDateFromPrompt} title="YYYY-MM-DD 입력">
            날짜 (직접)…
          </Item>
          <p className="pol-lex-insert-foot">
            Excalidraw는 모달에서 그린 뒤 Save로 본문에 PNG로 들어갑니다.
          </p>
        </div>
      )}
    </div>
  );
}
