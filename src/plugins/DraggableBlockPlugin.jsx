/**
 * Lexical Playground 스타일: 블록 왼쪽 여백의 + (삽입) · 드래그(순서 변경)
 * @see https://github.com/facebook/lexical/blob/main/packages/lexical-playground/src/plugins/DraggableBlockPlugin/index.tsx
 */
import { $createCodeHighlightNode, $createCodeNode } from '@lexical/code';
import { INSERT_HORIZONTAL_RULE_COMMAND } from '@lexical/extension';
import { focusEditorIfAppropriate } from '../utils/EditorFocus';
import { INSERT_POL_DOUBLE_DIVIDER_COMMAND } from '../utils/HorizontalRuleCommands';
import {
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from '@lexical/list';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { DraggableBlockPlugin_EXPERIMENTAL } from '@lexical/react/LexicalDraggableBlockPlugin';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import { $setBlocksType } from '@lexical/selection';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import {
  insertNestedTable,
  promptInsertNestedTable,
} from '../utils/NestedTableInsert';
import {
  $createParagraphNode,
  $createTextNode,
  $getNodeByKey,
  $getNearestNodeFromDOMNode,
  $getSelection,
  $isParagraphNode,
  $isRangeSelection,
  $isTextNode,
} from 'lexical';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { OPEN_EXCALIDRAW_MODAL_COMMAND } from '../utils/ExcalidrawCommands';
import { $getTopLevelBlockAncestor } from '../utils/DragBlockUtils';
import {
  addDays,
  insertDateParagraph,
  pickInsertImageFromFile,
  promptInsertImageFromUrl,
} from '../utils/LexicalInsertExtras';
import {
  insertApprovalBlockLayout,
  insertLayoutWithTableInColumn,
} from '../utils/LayoutInsert';

const MENU_ROOT_CLASS = 'pol-lex-draggable-menu';
const PICKER_CLASS = 'pol-lex-draggable-picker';

function isOnMenuElement(element) {
  if (!element || !element.closest) return false;
  return !!(element.closest(`.${MENU_ROOT_CLASS}`) || element.closest(`.${PICKER_CLASS}`));
}

function buildBasePickerOptions(editor) {
  return [
    {
      key: 'paragraph',
      title: '문단',
      keywords: ['paragraph', 'p', 'normal', 'text'],
      onSelect: () => {
        editor.update(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            $setBlocksType(sel, () => $createParagraphNode());
          }
        });
      },
    },
    ...[1, 2, 3].map((n) => ({
      key: `h${n}`,
      title: `제목 ${n}`,
      keywords: ['heading', 'header', `h${n}`],
      onSelect: () => {
        editor.update(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            $setBlocksType(sel, () => $createHeadingNode(`h${n}`));
          }
        });
      },
    })),
    {
      key: 'bullet',
      title: '글머리 목록',
      keywords: ['bullet', 'ul', 'unordered'],
      onSelect: () => {
        editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
      },
    },
    {
      key: 'number',
      title: '번호 목록',
      keywords: ['number', 'ol', 'ordered'],
      onSelect: () => {
        editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
      },
    },
    {
      key: 'check',
      title: '체크 목록',
      keywords: ['check', 'todo', 'task'],
      onSelect: () => {
        editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
      },
    },
    {
      key: 'quote',
      title: '인용',
      keywords: ['quote', 'blockquote'],
      onSelect: () => {
        editor.update(() => {
          const sel = $getSelection();
          if ($isRangeSelection(sel)) {
            $setBlocksType(sel, () => $createQuoteNode());
          }
        });
      },
    },
    {
      key: 'code',
      title: '코드 블록',
      keywords: ['code', 'codeblock'],
      onSelect: () => {
        editor.update(() => {
          const sel = $getSelection();
          if (!$isRangeSelection(sel)) return;
          const code = $createCodeNode('plaintext');
          const line = $createCodeHighlightNode('');
          code.append(line);
          sel.insertNodes([code]);
        });
      },
    },
    {
      key: 'hr',
      title: '한줄 구분선',
      keywords: ['hr', 'divider', 'horizontal', '구분선', '한줄'],
      onSelect: () => {
        editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined);
      },
    },
    {
      key: 'hr-double',
      title: '두줄 구분선',
      keywords: ['hr', 'divider', 'double', '구분선', '두줄'],
      onSelect: () => {
        editor.dispatchCommand(INSERT_POL_DOUBLE_DIVIDER_COMMAND, undefined);
      },
    },
    {
      key: 'layout-approval',
      title: '결재란 (글 + 표)',
      keywords: ['layout', 'approval', '결재', '글', '표', '2열'],
      onSelect: () => insertApprovalBlockLayout(editor),
    },
    {
      key: 'layout-text-table',
      title: '글 + 표 3×3 (2열)',
      keywords: ['layout', 'column', '2열', '나란히'],
      onSelect: () =>
        insertLayoutWithTableInColumn(editor, {
          template: '2fr 1fr',
          rows: 3,
          cols: 3,
          tableColumnIndex: 1,
        }),
    },
    {
      key: 'table33',
      title: '표 3×3',
      keywords: ['table', 'grid'],
      onSelect: () => {
        editor.dispatchCommand(INSERT_TABLE_COMMAND, {
          columns: '3',
          rows: '3',
          includeHeaders: true,
        });
      },
    },
    {
      key: 'table35',
      title: '표 3×5',
      keywords: ['table'],
      onSelect: () => {
        editor.dispatchCommand(INSERT_TABLE_COMMAND, {
          columns: '5',
          rows: '3',
          includeHeaders: true,
        });
      },
    },
    {
      key: 'nested-table33',
      title: '셀 안 표 3×3',
      keywords: ['nested', 'table', 'cell', '표', '중첩'],
      onSelect: () => insertNestedTable(editor, 3, 3),
    },
    {
      key: 'nested-table-prompt',
      title: '셀 안 표 (크기 입력)…',
      keywords: ['nested', 'table', 'cell'],
      onSelect: () => promptInsertNestedTable(editor),
    },
    {
      key: 'image-url',
      title: '이미지 (URL)',
      keywords: ['image', 'img', 'photo', 'url', 'picture'],
      onSelect: () => promptInsertImageFromUrl(editor),
    },
    {
      key: 'image-file',
      title: '이미지 (파일)',
      keywords: ['image', 'img', 'upload', 'file', 'photo'],
      onSelect: () => pickInsertImageFromFile(editor),
    },
    {
      key: 'excal-draw',
      title: 'Excalidraw',
      keywords: ['excalidraw', 'draw', 'diagram', 'whiteboard'],
      onSelect: () => {
        editor.dispatchCommand(OPEN_EXCALIDRAW_MODAL_COMMAND, undefined);
      },
    },
    {
      key: 'date-today',
      title: '날짜 · 오늘',
      keywords: ['date', 'today', '오늘', 'calendar'],
      onSelect: () => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        insertDateParagraph(editor, d);
      },
    },
    {
      key: 'date-yesterday',
      title: '날짜 · 어제',
      keywords: ['yesterday', '어제', 'date'],
      onSelect: () => {
        insertDateParagraph(editor, addDays(new Date(), -1));
      },
    },
    {
      key: 'date-tomorrow',
      title: '날짜 · 내일',
      keywords: ['tomorrow', '내일', 'date'],
      onSelect: () => {
        insertDateParagraph(editor, addDays(new Date(), 1));
      },
    },
  ];
}

function dynamicTableOptions(query, editor) {
  const q = (query || '').trim().toLowerCase();
  const m = q.match(/^([1-9]\d?)(?:x([1-9]\d?))?$/i);
  if (!m) return [];
  const rows = String(Math.min(20, Math.max(1, parseInt(m[1], 10) || 1)));
  const colCandidates = m[2]
    ? [String(Math.min(20, Math.max(1, parseInt(m[2], 10) || 1)))]
    : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  return colCandidates.map((columns) => ({
    key: `table-${rows}x${columns}`,
    title: `표 ${rows}×${columns}`,
    keywords: ['table'],
    onSelect: () => {
      editor.dispatchCommand(INSERT_TABLE_COMMAND, {
        columns,
        rows,
        includeHeaders: true,
      });
    },
  }));
}

export default function DraggableBlockPlugin({ anchorElem }) {
  const [editor] = useLexicalComposerContext();
  const menuRef = useRef(null);
  const targetLineRef = useRef(null);
  const pickerRef = useRef(null);
  const searchRef = useRef(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerPos, setPickerPos] = useState(null);
  const [pickerState, setPickerState] = useState(null);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [blockElem, setBlockElem] = useState(null);

  const baseOptions = useMemo(() => buildBasePickerOptions(editor), [editor]);

  const options = useMemo(() => {
    const dyn = dynamicTableOptions(query, editor);
    const q = (query || '').trim();
    if (!q) {
      return [...dyn, ...baseOptions];
    }
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const filtered = baseOptions.filter(
      (o) => re.test(o.title) || o.keywords.some((k) => re.test(k))
    );
    return [...dyn, ...filtered];
  }, [baseOptions, editor, query]);

  useEffect(() => {
    if (pickerOpen && searchRef.current) {
      searchRef.current.focus();
    }
  }, [pickerOpen]);

  useEffect(() => {
    if (!pickerOpen || !options.length) return;
    setHighlightedIndex((i) => Math.min(i, Math.max(0, options.length - 1)));
  }, [pickerOpen, options.length]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDoc = (e) => {
      const t = e.target;
      if (
        (pickerRef.current && pickerRef.current.contains(t)) ||
        (menuRef.current && menuRef.current.contains(t))
      ) {
        return;
      }
      setPickerOpen(false);
      setPickerState(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [pickerOpen]);

  const selectOption = useCallback(
    (option) => {
      if (!pickerState) {
        setPickerOpen(false);
        return;
      }
      setPickerOpen(false);
      setPickerState(null);
      editor.update(() => {
        const node = $getNodeByKey(pickerState.targetNodeKey);
        if (!node) return;
        const placeholder = $createParagraphNode();
        const textNode = $createTextNode('');
        placeholder.append(textNode);
        if (pickerState.insertBefore) {
          node.insertBefore(placeholder);
        } else {
          node.insertAfter(placeholder);
        }
        textNode.select();
        option.onSelect();
        const latest = placeholder.getLatest();
        if ($isParagraphNode(latest)) {
          const onlyChild = latest.getFirstChild();
          if (
            $isTextNode(onlyChild) &&
            onlyChild.getTextContent().length === 0 &&
            latest.getChildrenSize() === 1
          ) {
            latest.remove();
          }
        }
      });
      focusEditorIfAppropriate(editor);
    },
    [editor, pickerState]
  );

  useEffect(() => {
    if (!pickerOpen) return;
    const onKey = (e) => {
      if (!options.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((i) => (i + 1 >= options.length ? 0 : i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((i) => (i - 1 < 0 ? options.length - 1 : i - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const opt = options[highlightedIndex];
        if (opt) selectOption(opt);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPickerOpen(false);
        setPickerState(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [highlightedIndex, options, pickerOpen, selectOption]);

  const handleBlockElementChanged = useCallback(
    (elem) => {
      if (!elem) {
        setBlockElem(null);
        return;
      }
      let nextElem = elem;
      editor.getEditorState().read(
        () => {
          const node = $getNearestNodeFromDOMNode(elem);
          const top = node ? $getTopLevelBlockAncestor(node) : null;
          if (top) {
            const topDom = editor.getElementByKey(top.getKey());
            if (topDom?.classList?.contains('pol-lex-table-scroll-wrapper')) {
              nextElem = topDom.parentElement || topDom;
            } else {
              nextElem = topDom || elem;
            }
          }
        },
        { editor }
      );
      setBlockElem(nextElem);
    },
    [editor]
  );

  const openPicker = useCallback(
    (e) => {
      if (!blockElem) return;
      let targetNodeKey = null;
      editor.getEditorState().read(
        () => {
          const resolved = $getNearestNodeFromDOMNode(blockElem);
          if (resolved) {
            targetNodeKey = resolved.getKey();
          }
        },
        { editor }
      );
      if (!targetNodeKey) return;
      const insertBefore = e.altKey === true || e.ctrlKey === true;
      const rect = menuRef.current?.getBoundingClientRect();
      setPickerPos(
        rect
          ? {
              left: rect.left + rect.width + window.scrollX + 8,
              top: rect.top + window.scrollY,
            }
          : null
      );
      setPickerState({ insertBefore, targetNodeKey });
      setQuery('');
      setHighlightedIndex(0);
      setPickerOpen(true);
    },
    [blockElem, editor]
  );

  if (!anchorElem) {
    return null;
  }

  return (
    <>
      {pickerOpen && pickerPos
        ? createPortal(
            <div
              className={PICKER_CLASS}
              ref={pickerRef}
              style={{
                position: 'absolute',
                left: pickerPos.left,
                top: pickerPos.top,
                zIndex: 1000,
              }}
            >
              <input
                ref={searchRef}
                type="text"
                className="pol-lex-draggable-picker__search"
                placeholder="블록 검색… (예: 3x5, table, quote)"
                value={query}
                onChange={(ev) => setQuery(ev.target.value)}
              />
              <ul className="pol-lex-draggable-picker__list" role="listbox">
                {options.map((opt, i) => (
                  <li key={opt.key} role="option" aria-selected={i === highlightedIndex}>
                    <button
                      type="button"
                      className={
                        i === highlightedIndex
                          ? 'pol-lex-draggable-picker__item is-selected'
                          : 'pol-lex-draggable-picker__item'
                      }
                      onMouseEnter={() => setHighlightedIndex(i)}
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => selectOption(opt)}
                    >
                      {opt.title}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="pol-lex-draggable-picker__foot">
                표 셀 안에 넣으려면 셀을 클릭한 뒤 「이미지」를 선택하세요. YouTube·날짜(직접)는 상단 「기타」 메뉴를 이용해 주세요.
              </p>
            </div>,
            document.body
          )
        : null}
      <DraggableBlockPlugin_EXPERIMENTAL
        anchorElem={anchorElem}
        menuRef={menuRef}
        targetLineRef={targetLineRef}
        menuComponent={
          <div ref={menuRef} className={`${MENU_ROOT_CLASS} draggable-block-menu`}>
            <button
              type="button"
              className="pol-lex-draggable-plus"
              title="블록 삽입 (Ctrl/Alt+클릭 시 위쪽에 삽입)"
              draggable={false}
              onMouseDown={(ev) => ev.stopPropagation()}
              onPointerDown={(ev) => ev.stopPropagation()}
              onClick={openPicker}
            >
              +
            </button>
            <div
              className="pol-lex-draggable-grip icon"
              title="드래그: 위·아래 이동 · 표는 왼/오른쪽 가장자리에 놓으면 나란히"
            />
          </div>
        }
        targetLineComponent={
          <div
            ref={targetLineRef}
            className="pol-lex-draggable-target-line draggable-block-target-line"
          />
        }
        isOnMenu={isOnMenuElement}
        onElementChanged={handleBlockElementChanged}
      />
    </>
  );
}
