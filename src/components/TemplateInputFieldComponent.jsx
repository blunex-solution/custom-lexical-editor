import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getNodeByKey } from 'lexical';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

import { ComboBox, DateField, TextField, TimeField } from '../ui';
import { usePolDraftMode } from '../context/EditorModeContext';
import {
  $syncTableRowHeightForLexicalNode,
  resizeTemplateContentTextareaElement,
} from '../utils/TableRowFit';
import {
  FormatCurrencyDisplay,
  ParseCurrencyRawInput,
  DEFAULT_CURRENCY_UNIT,
} from '../utils/TemplateCurrencyField';
import {
  FormatNumberDisplay,
  ParseNumberRawInput,
} from '../utils/TemplateNumberField';
import {
  usePolDesignTemplateFieldSelect,
  usePolSelectedTemplateFieldKey,
} from '../context/TemplateFieldSelectContext';
import TemplateFieldDesignChrome from './TemplateFieldDesignChrome';
import { usePolApprovalDraftValueChange } from '../context/ApprovalDraftContext';
import {
  $isTemplateFieldInTableCell,
  getTemplateFieldInlineStyle,
  getTemplateFieldLayoutStyle,
  normalizeFieldAlign,
  normalizeFieldInlineWidthEm,
  normalizeFieldWidthPercent,
  TEMPLATE_FIELD_PLACEMENT_INLINE,
} from '../utils/TemplateFieldLayout';
import { $isTemplateInputFieldNode } from '../nodes/TemplateInputFieldNode';
import { useTemplateContentFieldDraft } from '../hooks/useTemplateContentFieldDraft';

function stopFieldEvent(event) {
  event.stopPropagation();
}

const INLINE_FIELD_TYPES = new Set([
  'text',
  'date',
  'time',
  'dropdown',
  'period',
  'currency',
  'number',
  'sum',
]);

export default function TemplateInputFieldComponent({
  nodeKey,
  fieldId,
  fieldType,
  label,
  placeholder,
  options,
  value,
  valueEnd,
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = 'block',
}) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const selectedNodeKey = usePolSelectedTemplateFieldKey();
  const isSelected = selectedNodeKey === nodeKey;
  const handleDesignSelect = usePolDesignTemplateFieldSelect(nodeKey);
  const isSelectable = !isDraft;
  // 기안·양식 미리보기 모두 멀티텍스트 입력 가능 (미리보기는 높이 제한만 다름)
  const isContentDraft = isDraft && fieldType === 'content';
  const [inTableCell, setInTableCell] = useState(false);
  const [layoutProps, setLayoutProps] = useState({
    fieldWidth,
    fieldAlign,
    fieldPlacement,
  });
  const inputId = `${fieldId || nodeKey}-input`;
  const isReadOnly = !isDraft || fieldType === 'title' || fieldType === 'sum';
  const isInline = INLINE_FIELD_TYPES.has(fieldType);

  const syncContentRowHeight = useCallback(() => {
    if (!isDraft) {
      return;
    }
    requestAnimationFrame(() => {
      editor.getEditorState().read(() => {
        const node = $getNodeByKey(nodeKey);
        if (node) {
          $syncTableRowHeightForLexicalNode(editor, node);
        }
      });
    });
  }, [editor, isDraft, nodeKey]);

  const onDraftValueChange = usePolApprovalDraftValueChange();

  const handleContentResize = useCallback(
    (textarea, { syncRow = false } = {}) => {
      if (textarea instanceof HTMLTextAreaElement) {
        resizeTemplateContentTextareaElement(textarea);
      }
      if (syncRow) {
        syncContentRowHeight();
      }
    },
    [syncContentRowHeight],
  );

  const contentDraft = useTemplateContentFieldDraft(editor, nodeKey, fieldId, value, {
    enabled: isContentDraft,
    onDraftValueChange,
    onResize: handleContentResize,
  });
  const contentTextareaRef = contentDraft.textareaRef;

  useEffect(() => {
    const syncFromNode = () => {
      editor.getEditorState().read(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isTemplateInputFieldNode(node)) {
          return;
        }
        setInTableCell($isTemplateFieldInTableCell(node));
        setLayoutProps({
          fieldWidth: node.getFieldWidth(),
          fieldAlign: node.getFieldAlign(),
          fieldPlacement: node.getFieldPlacement(),
        });
      });
    };

    syncFromNode();
    return editor.registerUpdateListener(() => {
      if (isContentDraft && contentDraft.isFocusedRef.current) {
        return;
      }
      syncFromNode();
    });
  }, [contentDraft.isFocusedRef, editor, isContentDraft, nodeKey]);

  const resolvedFieldWidth = layoutProps.fieldWidth ?? fieldWidth;
  const resolvedFieldAlign = layoutProps.fieldAlign ?? fieldAlign;
  const resolvedFieldPlacement = layoutProps.fieldPlacement ?? fieldPlacement;
  const isInlinePlacement = resolvedFieldPlacement === TEMPLATE_FIELD_PLACEMENT_INLINE;

  useLayoutEffect(() => {
    const host = editor.getElementByKey(nodeKey);
    if (!(host instanceof HTMLElement)) {
      return undefined;
    }

    host.classList.remove(
      'pol-template-input-field-host--inline',
      'pol-template-input-field-host--sized-block',
    );
    host.style.width = '';
    host.style.maxWidth = '';
    host.style.marginLeft = '';
    host.style.marginRight = '';
    host.style.display = '';
    host.style.verticalAlign = '';

    if (inTableCell) {
      return undefined;
    }

    if (isInlinePlacement) {
      const widthEm = normalizeFieldInlineWidthEm(resolvedFieldWidth);
      host.classList.add('pol-template-input-field-host--inline');
      host.style.display = 'inline-block';
      host.style.width = `${widthEm}em`;
      host.style.maxWidth = '100%';
      host.style.margin = '0';
      host.style.verticalAlign = 'baseline';
      return undefined;
    }

    const widthPct = normalizeFieldWidthPercent(resolvedFieldWidth);
    if (widthPct >= 100) {
      host.style.display = 'block';
      host.style.width = '100%';
      return undefined;
    }

    const align = normalizeFieldAlign(resolvedFieldAlign);
    host.classList.add('pol-template-input-field-host--sized-block');
    host.style.display = 'block';
    host.style.width = `${widthPct}%`;
    host.style.maxWidth = '100%';
    host.style.marginLeft = align === 'center' || align === 'right' ? 'auto' : '0';
    host.style.marginRight =
      align === 'center' ? 'auto' : align === 'right' ? '0' : 'auto';

    return undefined;
  }, [
    editor,
    inTableCell,
    isInlinePlacement,
    nodeKey,
    resolvedFieldAlign,
    resolvedFieldWidth,
  ]);

  const blockLayoutStyle =
    !inTableCell && !isInlinePlacement
      ? {
          ...getTemplateFieldLayoutStyle(resolvedFieldWidth, resolvedFieldAlign),
          width: '100%',
          maxWidth: '100%',
        }
      : undefined;
  const inlineLayoutStyle =
    !inTableCell && isInlinePlacement
      ? { ...getTemplateFieldInlineStyle(resolvedFieldWidth), width: '100%' }
      : undefined;
  const layoutStyle = inlineLayoutStyle || blockLayoutStyle;
  const useBlockLayout =
    !inTableCell && !isInlinePlacement && (resolvedFieldWidth < 100 || resolvedFieldAlign !== 'left');

  const updateValue = useCallback(
    (nextValue) => {
      if (isDraft && fieldType === 'title') {
        return;
      }
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isTemplateInputFieldNode(node)) return;
        node.setValue(nextValue);
      });
    },
    [editor, fieldType, isDraft, nodeKey],
  );

  const updateValueEnd = useCallback(
    (nextValue) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if (!$isTemplateInputFieldNode(node)) return;
        node.setValueEnd(nextValue);
      });
    },
    [editor, nodeKey],
  );

  useLayoutEffect(() => {
    if (fieldType !== 'content' || !isDraft) {
      return undefined;
    }
    if (isContentDraft && contentDraft.isFocusedRef.current) {
      return undefined;
    }
    const textarea = contentTextareaRef.current;
    if (textarea) {
      resizeTemplateContentTextareaElement(textarea);
      syncContentRowHeight();
    }
    return undefined;
  }, [
    contentDraft.isFocusedRef,
    contentTextareaRef,
    fieldType,
    isContentDraft,
    isDraft,
    syncContentRowHeight,
    value,
  ]);

  const labelNode =
    !isInlinePlacement && label ? (
    isInline ? (
      <span className="pol-template-field-label pol-template-field-label--inline">
        <strong>{label}</strong>
      </span>
    ) : (
      <div className="pol-template-field-label">
        <strong>{label}</strong>
      </div>
    )
  ) : null;

  const wrapperClass = isInlinePlacement
    ? 'pol-template-field-inline-placement'
    : isInline
      ? 'pol-template-field-inline'
      : 'pol-template-field-stack';
  const WrapperTag = isInlinePlacement ? 'span' : 'div';
  const InlineGroupTag = isInlinePlacement ? 'span' : 'div';

  const compactInputClass = isInlinePlacement ? '' : ' min-h-9 h-full';

  let control = null;

  if (fieldType === 'content') {
    control = (
      <textarea
        ref={contentTextareaRef}
        id={inputId}
        className="pol-template-input pol-template-input--content"
        placeholder={placeholder}
        {...(isContentDraft ? { defaultValue: value } : { value })}
        readOnly={isReadOnly}
        rows={1}
        onInput={isContentDraft ? contentDraft.handleInput : undefined}
        onChange={
          isContentDraft
            ? undefined
            : (event) => {
                updateValue(event.target.value);
              }
        }
        onFocus={isContentDraft ? contentDraft.handleFocus : undefined}
        onBlur={isContentDraft ? contentDraft.handleBlur : undefined}
        onCompositionStart={
          isContentDraft ? contentDraft.handleCompositionStart : undefined
        }
        onCompositionEnd={
          isContentDraft ? contentDraft.handleCompositionEnd : undefined
        }
        onKeyDown={isContentDraft ? contentDraft.handleKeyDown : undefined}
        onClick={stopFieldEvent}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
      />
    );
  } else if (fieldType === 'date') {
    control = (
      <DateField
        id={inputId}
        className="pol-template-field-datefield"
        inputClassName={`pol-template-input pol-template-input--date${compactInputClass}`}
        leftIcon={null}
        value={value}
        readOnly={isReadOnly}
        onChange={(event) => updateValue(event.target.value)}
        onClick={stopFieldEvent}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
      />
    );
  } else if (fieldType === 'time') {
    control = (
      <TimeField
        id={inputId}
        className="pol-template-field-timefield"
        inputClassName={`pol-template-input pol-template-input--time${compactInputClass}`}
        leftIcon={null}
        value={value}
        readOnly={isReadOnly}
        onChange={(event) => updateValue(event.target.value)}
        onClick={stopFieldEvent}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
      />
    );
  } else if (fieldType === 'period') {
    control = (
      <InlineGroupTag className="pol-template-field-period">
        <DateField
          id={`${inputId}-start`}
          className="pol-template-field-datefield pol-template-field-datefield--period"
          inputClassName={`pol-template-input pol-template-input--date${compactInputClass}`}
          leftIcon={null}
          value={value}
          readOnly={isReadOnly}
          onChange={(event) => updateValue(event.target.value)}
          onClick={stopFieldEvent}
          onPointerDown={stopFieldEvent}
          onMouseDown={stopFieldEvent}
        />
        <span className="pol-template-field-period-sep" aria-hidden="true">
          ~
        </span>
        <DateField
          id={`${inputId}-end`}
          className="pol-template-field-datefield pol-template-field-datefield--period"
          inputClassName={`pol-template-input pol-template-input--date${compactInputClass}`}
          leftIcon={null}
          value={valueEnd}
          readOnly={isReadOnly}
          onChange={(event) => updateValueEnd(event.target.value)}
          onClick={stopFieldEvent}
          onPointerDown={stopFieldEvent}
          onMouseDown={stopFieldEvent}
        />
      </InlineGroupTag>
    );
  } else if (fieldType === 'dropdown') {
    control = (
      <ComboBox
        id={inputId}
        className="pol-template-field-combobox"
            selectClassName="pol-template-input pol-template-input--dropdown min-h-9 h-full"
        placeholder={placeholder || '선택하세요'}
        options={options}
        value={value}
        disabled={isReadOnly}
        onChange={(event) => updateValue(event.target.value)}
        onClick={stopFieldEvent}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
      />
    );
  } else if (fieldType === 'currency') {
    control = (
      <InlineGroupTag className="pol-template-field-textfield pol-template-field-currency">
        <TextField
          id={inputId}
          className="pol-template-field-currency-input"
          inputClassName="pol-template-input pol-template-input--currency min-h-9 h-full"
          placeholder={placeholder || '0'}
          value={FormatCurrencyDisplay(value)}
          readOnly={isReadOnly}
          inputMode="numeric"
          onChange={(event) => {
            updateValue(ParseCurrencyRawInput(event.target.value));
          }}
          onClick={stopFieldEvent}
          onPointerDown={stopFieldEvent}
          onMouseDown={stopFieldEvent}
        />
        <span className="pol-template-currency-unit" aria-hidden="true">
          {DEFAULT_CURRENCY_UNIT}
        </span>
      </InlineGroupTag>
    );
  } else if (fieldType === 'number') {
    control = (
      <TextField
        id={inputId}
        className="pol-template-field-textfield min-w-0 w-full max-w-full"
        inputClassName="pol-template-input pol-template-input--number min-h-9 h-full"
        placeholder={placeholder || '0'}
        value={FormatNumberDisplay(value)}
        readOnly={isReadOnly}
        inputMode="numeric"
        onChange={(event) => {
          updateValue(ParseNumberRawInput(event.target.value));
        }}
        onClick={stopFieldEvent}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
      />
    );
  } else if (fieldType === 'sum') {
    control = (
      <TextField
        id={inputId}
        className="pol-template-field-textfield pol-template-field-sum"
        inputClassName="pol-template-input pol-template-input--sum min-h-9 h-full"
        placeholder={placeholder || '0'}
        value={FormatNumberDisplay(value)}
        readOnly
        inputMode="numeric"
        title="같은 열 위쪽 숫자·금액·숫자형 텍스트를 자동 합산합니다."
        onClick={stopFieldEvent}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
      />
    );
  } else {
    control = (
      <TextField
        id={inputId}
        className="pol-template-field-textfield min-w-0 w-full max-w-full"
            inputClassName={`pol-template-input pol-template-input--${fieldType === 'text' ? 'text' : 'title'}${compactInputClass}`}
        placeholder={placeholder}
        value={value}
        readOnly={isReadOnly}
        onChange={(event) => updateValue(event.target.value)}
        onClick={stopFieldEvent}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
      />
    );
  }

  return (
    <TemplateFieldDesignChrome
      as={isInlinePlacement ? 'span' : 'div'}
      nodeKey={nodeKey}
      className={`pol-template-field pol-template-field--${fieldType}${
        isSelected ? ' pol-template-field--selected' : ''
      }${isSelectable ? ' pol-template-field--selectable' : ''}${
        useBlockLayout ? ' pol-template-field--block-layout' : ''
      }${isInlinePlacement ? ' pol-template-field--inline-placement' : ''}`}
      style={layoutStyle}
      data-template-field-id={fieldId}
      data-template-field-type={fieldType}
      onPointerDownCapture={isSelectable ? handleDesignSelect : undefined}
    >
      <WrapperTag className={wrapperClass}>
        {labelNode}
        {control}
      </WrapperTag>
    </TemplateFieldDesignChrome>
  );
}
