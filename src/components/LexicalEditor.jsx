/**
 * Lexical 기반 본문 에디터 — UI·단축키는 https://playground.lexical.dev/ 를 참고
 * (협업·댓글·이미지 업로드 등 Playground 전용 기능은 제외)
 */
import './LexicalEditor.css';

import { $createCodeHighlightNode, $createCodeNode } from '@lexical/code';
import { TOGGLE_LINK_COMMAND, formatUrl } from '@lexical/link';
import { insertList } from '@lexical/list';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import {
  $getSelectionStyleValueForProperty,
  $patchStyleText,
  $setBlocksType,
} from '@lexical/selection';
import {
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  FORMAT_ELEMENT_COMMAND,
  FORMAT_TEXT_COMMAND,
  INDENT_CONTENT_COMMAND,
  OUTDENT_CONTENT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
} from 'lexical';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createEditorConfig } from '../config';
import {
  EditorModeContext,
  usePolDraftMode,
} from '../context/EditorModeContext';
import { ApprovalDraftContext } from '../context/ApprovalDraftContext';
import { usePolSelectedTemplateFieldKey } from '../context/TemplateFieldSelectContext';
import { applyTemplateFieldBlockAlign } from '../utils/TemplateApprovalLineBlock';
import { TemplateAutoFieldContext } from '../context/TemplateAutoFieldContext';
import { TemplateFieldSelectContext } from '../context/TemplateFieldSelectContext';
import {
  isEditorComposing,
  registerUpdateListenerUnlessComposing,
} from '../utils/EditorComposition';
import { focusEditorIfAppropriate } from '../utils/EditorFocus';
import {
  CoreLexicalPlugins,
  PluginBundle,
  DebouncedOnChangePlugin,
  EditableSyncPlugin,
  EditorApiBridge,
  EditorStateRestorePlugin,
  EditorStateMetaHydratePlugin,
  HtmlHydratePlugin,
} from '../plugins';
import {
  A4_PAGE_LAYOUT,
  getPageLayoutCssVars,
} from '../utils/PageLayoutConfig';
import { printLexicalEditorContent } from '../utils/LexicalPrint';
import ToolbarHrMenu from './toolbar/ToolbarHrMenu';
import ToolbarLayoutMenu from './toolbar/ToolbarLayoutMenu';
import ToolbarTableInsertMenu from './toolbar/ToolbarTableInsertMenu';
import ToolbarExtrasMenu from './toolbar/ToolbarExtrasMenu';
import ToolbarTableCellBackgroundMenu from './toolbar/ToolbarTableCellBackgroundMenu';
import { applyInlineImageAlign } from '../utils/InlineImageAlign';
import ToolbarTableCellAlignMenu, {
  applyTableOrBlockAlign,
} from './toolbar/ToolbarTableCellAlignMenu';
import ToolbarTableRowHeightMenu from './toolbar/ToolbarTableRowHeightMenu';
import ToolbarTextColorMenu from './toolbar/ToolbarTextColorMenu';

const FONT_FAMILY_OPTIONS = [
  { label: '맑은 고딕', value: "'Malgun Gothic', '맑은 고딕', sans-serif" },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: '굴림', value: 'Gulim, 굴림, sans-serif' },
  { label: '돋움', value: 'Dotum, 돋움, sans-serif' },
  { label: '바탕', value: 'Batang, 바탕, serif' },
  { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Courier New', value: "'Courier New', Courier, monospace" },
];

const DEFAULT_FONT_FAMILY = FONT_FAMILY_OPTIONS[0].value;
const DEFAULT_FONT_SIZE_PX = 16;
const MIN_FONT_SIZE_PX = 8;
const MAX_FONT_SIZE_PX = 96;

function matchFontFamilyOption(cssValue) {
  if (!cssValue) return DEFAULT_FONT_FAMILY;
  const lower = cssValue.toLowerCase();
  const hit = FONT_FAMILY_OPTIONS.find(
    (opt) =>
      lower.includes(opt.label.toLowerCase()) ||
      lower.includes(opt.value.split(',')[0].replace(/['"]/g, '').trim().toLowerCase())
  );
  return hit ? hit.value : cssValue;
}

function parseFontSizePx(cssValue) {
  if (!cssValue) return DEFAULT_FONT_SIZE_PX;
  const num = parseInt(String(cssValue).replace(/px$/i, ''), 10);
  return Number.isNaN(num) ? DEFAULT_FONT_SIZE_PX : num;
}

function clampFontSize(px) {
  return Math.min(MAX_FONT_SIZE_PX, Math.max(MIN_FONT_SIZE_PX, px));
}

function ToolbarFontControls({ editor, disabled }) {
  const [fontFamily, setFontFamily] = useState(DEFAULT_FONT_FAMILY);
  const [fontSize, setFontSize] = useState(String(DEFAULT_FONT_SIZE_PX));
  const savedSelectionRef = useRef(null);
  const isInteractingRef = useRef(false);

  const saveSelection = useCallback(() => {
    editor.getEditorState().read(
      () => {
        const sel = $getSelection();
        if ($isRangeSelection(sel)) {
          savedSelectionRef.current = sel.clone();
        }
      },
      { editor }
    );
  }, [editor]);

  const restoreSelectionInUpdate = useCallback(() => {
    if (savedSelectionRef.current) {
      $setSelection(savedSelectionRef.current.clone());
      return;
    }
    const sel = $getSelection();
    if (!$isRangeSelection(sel)) {
      $getRoot().selectEnd();
    }
  }, []);

  const syncFromSelection = useCallback(() => {
    if (isInteractingRef.current || isEditorComposing(editor)) return;
    editor.getEditorState().read(
      () => {
        const sel = $getSelection();
        if (!$isRangeSelection(sel)) return;
        const ff = $getSelectionStyleValueForProperty(
          sel,
          'font-family',
          DEFAULT_FONT_FAMILY
        );
        const fs = $getSelectionStyleValueForProperty(
          sel,
          'font-size',
          `${DEFAULT_FONT_SIZE_PX}px`
        );
        setFontFamily(matchFontFamilyOption(ff || DEFAULT_FONT_FAMILY));
        setFontSize(String(parseFontSizePx(fs)));
      },
      { editor }
    );
  }, [editor]);

  useEffect(() => {
    return registerUpdateListenerUnlessComposing(editor, () => {
      syncFromSelection();
    });
  }, [editor, syncFromSelection]);

  const applyStylePatch = useCallback(
    (patch) => {
      if (disabled) return;
      editor.update(() => {
        restoreSelectionInUpdate();
        let sel = $getSelection();
        if (!$isRangeSelection(sel)) return;

        if (sel.isCollapsed()) {
          const anchorNode = sel.anchor.getNode();
          if ($isTextNode(anchorNode) && anchorNode.getTextContentSize() > 0) {
            anchorNode.select(0, anchorNode.getTextContentSize());
            sel = $getSelection();
          }
        }

        if (!$isRangeSelection(sel)) return;
        $patchStyleText(sel, patch);
      });
      focusEditorIfAppropriate(editor);
    },
    [disabled, editor, restoreSelectionInUpdate]
  );

  const applyFontFamily = (value) => {
    setFontFamily(value);
    applyStylePatch({ 'font-family': value });
  };

  const applyFontSize = (px) => {
    const size = clampFontSize(px);
    setFontSize(String(size));
    applyStylePatch({ 'font-size': `${size}px` });
  };

  const stepFontSize = (delta) => {
    let base = parseInt(fontSize, 10);
    if (Number.isNaN(base)) {
      base = DEFAULT_FONT_SIZE_PX;
    }
    editor.getEditorState().read(
      () => {
        const sel = $getSelection();
        if ($isRangeSelection(sel)) {
          const fs = $getSelectionStyleValueForProperty(
            sel,
            'font-size',
            `${base}px`,
          );
          base = parseFontSizePx(fs);
        }
      },
      { editor },
    );
    applyFontSize(base + delta);
  };

  const onControlPointerDown = (e) => {
    if (disabled) return;
    isInteractingRef.current = true;
    saveSelection();
    const tag = e.target?.tagName;
    if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT') {
      e.preventDefault();
    }
  };

  const onControlPointerUp = () => {
    isInteractingRef.current = false;
    syncFromSelection();
  };

  return (
    <div
      className="pol-lexical-toolbar__font-group"
      onPointerDownCapture={onControlPointerDown}
      onPointerUp={onControlPointerUp}
      onPointerLeave={onControlPointerUp}
    >
      <label className="pol-lexical-toolbar__font-label">
        <span className="pol-lexical-toolbar__font-icon" aria-hidden>
          T
        </span>
        <select
          className="pol-lexical-toolbar__select"
          title="글꼴"
          disabled={disabled}
          value={fontFamily}
          onChange={(e) => applyFontFamily(e.target.value)}
        >
          {FONT_FAMILY_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
      <div className="pol-lexical-toolbar__font-size" role="group" aria-label="글자 크기">
        <button
          type="button"
          className="pol-lexical-toolbar__size-btn"
          title="글자 크기 줄이기"
          disabled={disabled}
          onClick={() => stepFontSize(-1)}
        >
          −
        </button>
        <input
          type="number"
          className="pol-lexical-toolbar__size-input"
          title="글자 크기(px)"
          min={MIN_FONT_SIZE_PX}
          max={MAX_FONT_SIZE_PX}
          disabled={disabled}
          value={fontSize}
          onChange={(e) => {
            const n = parseInt(e.target.value, 10);
            if (!Number.isNaN(n)) applyFontSize(n);
          }}
          onBlur={() => {
            const n = parseInt(fontSize, 10);
            if (!Number.isNaN(n)) applyFontSize(n);
          }}
        />
        <button
          type="button"
          className="pol-lexical-toolbar__size-btn"
          title="글자 크기 키우기"
          disabled={disabled}
          onClick={() => stepFontSize(1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

function ToolbarPlugin({ disabled: toolbarDisabled = false, htmlFallback = '' }) {
  const [editor] = useLexicalComposerContext();
  const selectedTemplateFieldKey = usePolSelectedTemplateFieldKey();
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
    code: false,
  });
  const dis = toolbarDisabled;

  const syncFormats = useCallback(() => {
    if (isEditorComposing(editor)) return;
    editor.getEditorState().read(
      () => {
        const sel = $getSelection();
        if (!$isRangeSelection(sel)) {
          setActiveFormats({
            bold: false,
            italic: false,
            underline: false,
            strikethrough: false,
            code: false,
          });
          return;
        }
        setActiveFormats({
          bold: sel.hasFormat('bold'),
          italic: sel.hasFormat('italic'),
          underline: sel.hasFormat('underline'),
          strikethrough: sel.hasFormat('strikethrough'),
          code: sel.hasFormat('code'),
        });
      },
      { editor }
    );
  }, [editor]);

  useEffect(() => {
    return editor.registerCommand(
      CAN_UNDO_COMMAND,
      (payload) => {
        if (!isEditorComposing(editor)) {
          setCanUndo(payload);
        }
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
  }, [editor]);

  useEffect(() => {
    return editor.registerCommand(
      CAN_REDO_COMMAND,
      (payload) => {
        if (!isEditorComposing(editor)) {
          setCanRedo(payload);
        }
        return false;
      },
      COMMAND_PRIORITY_LOW
    );
  }, [editor]);

  useEffect(() => {
    return registerUpdateListenerUnlessComposing(editor, () => {
      syncFormats();
    });
  }, [editor, syncFormats]);

  const fmt = (type) => {
    editor.dispatchCommand(FORMAT_TEXT_COMMAND, type);
  };

  const align = (a) => {
    if (applyInlineImageAlign(editor, a)) {
      return;
    }
    if (applyTableOrBlockAlign(editor, a)) {
      return;
    }
    if (applyTemplateFieldBlockAlign(editor, a, selectedTemplateFieldKey)) {
      return;
    }
    editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, a);
  };

  const setHeading = (tag) => {
    editor.update(() => {
      const sel = $getSelection();
      if ($isRangeSelection(sel)) {
        if (tag === 'paragraph') {
          $setBlocksType(sel, () => $createParagraphNode());
        } else {
          $setBlocksType(sel, () => $createHeadingNode(tag));
        }
      }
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

  const editLink = () => {
    const current = window.prompt('링크 URL (비우면 링크 제거)', 'https://');
    if (current === null) return;
    const trimmed = current.trim();
    if (trimmed === '') {
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
    } else {
      editor.dispatchCommand(TOGGLE_LINK_COMMAND, formatUrl(trimmed));
    }
  };

  const handlePrint = () => {
    printLexicalEditorContent(editor, htmlFallback);
  };

  const Btn = ({ onClick, label, title, active, disabled: btnDisabled }) => (
    <button
      type="button"
      title={title || label}
      className={active ? 'is-active' : ''}
      disabled={btnDisabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {label}
    </button>
  );

  return (
    <div className="pol-lexical-toolbar">
      <Btn
        label="↶"
        title="실행 취소"
        disabled={dis || !canUndo}
        onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
      />
      <Btn
        label="↷"
        title="다시 실행"
        disabled={dis || !canRedo}
        onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
      />
      <span className="pol-lexical-toolbar__sep" />
      <ToolbarFontControls editor={editor} disabled={dis} />
      <ToolbarTextColorMenu disabled={dis} />
      <span className="pol-lexical-toolbar__sep" />
      <span className="pol-lex-page-badge" title="A4 세로 용지">
        A4
      </span>
      <span className="pol-lexical-toolbar__sep" />
      <ToolbarHrMenu editor={editor} disabled={dis} />
      <ToolbarTableInsertMenu editor={editor} disabled={dis} />
      <ToolbarLayoutMenu editor={editor} disabled={dis} />
      <ToolbarExtrasMenu editor={editor} disabled={dis} />
      <span className="pol-lexical-toolbar__sep" />
      <Btn label="B" title="굵게" active={activeFormats.bold} disabled={dis} onClick={() => fmt('bold')} />
      <Btn label="I" title="기울임" active={activeFormats.italic} disabled={dis} onClick={() => fmt('italic')} />
      <Btn label="U" title="밑줄" active={activeFormats.underline} disabled={dis} onClick={() => fmt('underline')} />
      <Btn
        label="S"
        title="취소선"
        active={activeFormats.strikethrough}
        disabled={dis}
        onClick={() => fmt('strikethrough')}
      />
      <Btn label="<>" title="인라인 코드" active={activeFormats.code} disabled={dis} onClick={() => fmt('code')} />
      <Btn label="x₂" title="아래첨자" disabled={dis} onClick={() => fmt('subscript')} />
      <Btn label="x²" title="위첨자" disabled={dis} onClick={() => fmt('superscript')} />
      <span className="pol-lexical-toolbar__sep" />
      <Btn label="P" title="문단" disabled={dis} onClick={() => setHeading('paragraph')} />
      <Btn label="H1" title="제목 1" disabled={dis} onClick={() => setHeading('h1')} />
      <Btn label="H2" title="제목 2" disabled={dis} onClick={() => setHeading('h2')} />
      <Btn label="H3" title="제목 3" disabled={dis} onClick={() => setHeading('h3')} />
      <Btn label="❝" title="인용" disabled={dis} onClick={setQuote} />
      <span className="pol-lexical-toolbar__sep" />
      <Btn label="•" title="글머리" disabled={dis} onClick={() => insertList(editor, 'bullet')} />
      <Btn label="1." title="번호 목록" disabled={dis} onClick={() => insertList(editor, 'number')} />
      <span className="pol-lexical-toolbar__sep" />
      <Btn label="◀" title="왼쪽 정렬" disabled={dis} onClick={() => align('left')} />
      <Btn label="▣" title="가운데" disabled={dis} onClick={() => align('center')} />
      <Btn label="▶" title="오른쪽" disabled={dis} onClick={() => align('right')} />
      <Btn label="≋" title="양쪽" disabled={dis} onClick={() => align('justify')} />
      <span className="pol-lexical-toolbar__sep" />
      <Btn
        label="⇥"
        title="들여쓰기"
        disabled={dis}
        onClick={() => editor.dispatchCommand(INDENT_CONTENT_COMMAND, undefined)}
      />
      <Btn
        label="⇤"
        title="내어쓰기"
        disabled={dis}
        onClick={() => editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined)}
      />
      <span className="pol-lexical-toolbar__sep" />
      <Btn label="링크" title="링크 삽입/제거" disabled={dis} onClick={editLink} />
      <Btn label="{ }" title="코드 블록" disabled={dis} onClick={insertCodeBlock} />
      <span className="pol-lexical-toolbar__sep" />
      <ToolbarTableCellBackgroundMenu disabled={dis} />
      <ToolbarTableCellAlignMenu disabled={dis} />
      <ToolbarTableRowHeightMenu disabled={dis} />
      <span className="pol-lexical-toolbar__sep" />
      <Btn label="인쇄" title="작성한 양식 인쇄" disabled={dis} onClick={handlePrint} />
    </div>
  );
}

export default function LexicalEditor({
  /** HTML 문자열 (SunEditor 시절 데이터 호환) */
  htmlValue,
  onHtmlChange,
  disabled,
  editorRef,
  composerKey,
  hideToolbar = false,
  /** design: 관리자 편집 / draft: 기안 작성 / templatePreview: 양식 미리보기 */
  editorMode = 'design',
  /** Lexical EditorState JSON — HTML 재파싱 없이 동일 문서 복제(미리보기 등) */
  initialEditorStateJson,
  onEditorStateRestoreFailed,
  /** EditorState 복원 시 표 셀 정렬 등 메타 복원용 저장 HTML */
  metaHydrateHtml,
  onTemplateValuesChange,
  templateValues = {},
  approvalSteps,
  selectedTemplateFieldKey = null,
  onTemplateFieldSelect,
  onTableSelect,
  /** 기안 시 자동항목 채움 — drafter, draftDept, draftDate, docNo 등 */
  autoFieldContext = {},
  /** 기안 작성 — 헤더 이미지 삽입 등 Composer 밖 API */
  draftEditorActionRef,
}) {
  const skipHydrate = !htmlValue?.trim();
  const useEditorStateBootstrap = Boolean(initialEditorStateJson?.trim());
  const isDraft = editorMode === 'draft' || editorMode === 'templatePreview';
  const isTemplatePreview = editorMode === 'templatePreview';
  const layoutLocked = disabled || isDraft;
  const [draggableAnchorEl, setDraggableAnchorEl] = useState(null);
  const pageViewportRef = useRef(null);
  const pageCanvasRef = useRef(null);
  const pageLayout = A4_PAGE_LAYOUT;

  const pageLayoutClassName = [
    'pol-lex-page-layout',
    'pol-lex-page-layout--a4',
    'pol-lex-page-orientation--portrait',
  ].join(' ');

  const pageLayoutStyle = getPageLayoutCssVars(
    pageLayout.pageSizeId,
    pageLayout.orientation
  );

  const initialConfig = useMemo(
    () => createEditorConfig({ disabled }),
    [disabled],
  );

  const autoContextValue = useMemo(
    () => autoFieldContext || {},
    [autoFieldContext],
  );

  const templateValuesRef = useRef(templateValues);
  templateValuesRef.current = templateValues;

  const handleTemplateValueChange = useCallback(
    (key, value) => {
      if (!onTemplateValuesChange) {
        return;
      }
      const next = {
        ...templateValuesRef.current,
        [key]: value,
      };
      templateValuesRef.current = next;
      onTemplateValuesChange(next);
    },
    [onTemplateValuesChange],
  );

  const approvalDraftContextValue = useMemo(
    () => ({
      approvalSteps: approvalSteps || [],
      templateValues: templateValues || {},
      onTemplateValueChange: isDraft ? handleTemplateValueChange : null,
    }),
    [approvalSteps, handleTemplateValueChange, isDraft, templateValues],
  );

  return (
    <EditorModeContext.Provider value={editorMode}>
      <ApprovalDraftContext.Provider value={approvalDraftContextValue}>
      <TemplateAutoFieldContext.Provider value={autoContextValue}>
      <TemplateFieldSelectContext.Provider
        value={{
          selectedNodeKey: selectedTemplateFieldKey,
          onSelectTemplateField: onTemplateFieldSelect,
        }}
      >
        <div
          className={`pol-lexical-editor-root${disabled ? ' pol-lexical-editor-root--disabled' : ''}${isDraft ? ' pol-lexical-editor-root--draft' : ''}${isTemplatePreview ? ' pol-lexical-editor-root--template-preview' : ''}`}
        >
          <LexicalComposer initialConfig={initialConfig} key={composerKey || 'default'}>
            {!hideToolbar && !isDraft ? (
              <ToolbarPlugin disabled={disabled} htmlFallback={htmlValue} />
            ) : null}
            <div
              className={`pol-lexical-inner ${pageLayoutClassName}`}
              style={pageLayoutStyle}
              ref={pageViewportRef}
            >
              <div className="pol-lex-page-fit-host">
                <div className="pol-lex-page-fit-scaler">
                  <div
                    className="pol-lex-page-canvas"
                    ref={(el) => {
                      pageCanvasRef.current = el;
                      setDraggableAnchorEl(el);
                    }}
                  >
                    <RichTextPlugin
                      contentEditable={
                        <ContentEditable
                          className="pol-lexical-content-editable ContentEditable__root"
                          aria-placeholder="내용을 입력하세요"
                          style={{ fontFamily: "'맑은 고딕', sans-serif" }}
                        />
                      }
                      placeholder={(isEditable) =>
                        isEditable ? (
                          <div className="pol-lexical-placeholder">내용을 입력하세요…</div>
                        ) : null
                      }
                      ErrorBoundary={LexicalErrorBoundary}
                    />
                    <CoreLexicalPlugins />
                    {useEditorStateBootstrap ? (
                      <EditorStateRestorePlugin
                        editorStateJson={initialEditorStateJson}
                        onRestoreFailed={onEditorStateRestoreFailed}
                      />
                    ) : (
                      <HtmlHydratePlugin html={htmlValue} skipHydrate={skipHydrate} />
                    )}
                    {useEditorStateBootstrap && metaHydrateHtml?.trim() ? (
                      <EditorStateMetaHydratePlugin html={metaHydrateHtml} />
                    ) : null}
                    <EditableSyncPlugin disabled={disabled} />
                    <EditorApiBridge hostRef={editorRef} />
                    <DebouncedOnChangePlugin
                      disabled={layoutLocked}
                      onHtmlChange={onHtmlChange}
                      delayMs={isDraft ? 280 : 1200}
                      exportOnUpdate={isDraft}
                    />
                    <PluginBundle
                      disabled={layoutLocked}
                      editorMode={editorMode}
                      draggableAnchorEl={draggableAnchorEl}
                      pageCanvasRef={pageCanvasRef}
                      pageViewportRef={pageViewportRef}
                      approvalSteps={approvalSteps}
                      onTemplateValuesChange={onTemplateValuesChange}
                      onTemplateFieldSelect={onTemplateFieldSelect}
                      onTableSelect={onTableSelect}
                      draftEditorActionRef={draftEditorActionRef}
                    />
                  </div>
                </div>
              </div>
            </div>
          </LexicalComposer>
        </div>
      </TemplateFieldSelectContext.Provider>
      </TemplateAutoFieldContext.Provider>
      </ApprovalDraftContext.Provider>
    </EditorModeContext.Provider>
  );
}
