/**
 * 결재란 표 셀 — 임베드된 기본/자동 항목 렌더
 */
import { useCallback } from 'react';

import { ComboBox, DateField, TextField, TimeField } from '../ui';
import { useImeSafeControlledValue } from '../hooks/useImeSafeControlledValue';
import {
  usePolApprovalDraftValueChange,
  usePolApprovalDraftValues,
} from '../context/ApprovalDraftContext';
import { usePolDraftMode } from '../context/EditorModeContext';
import {
  FormatCurrencyDisplay,
  ParseCurrencyRawInput,
} from '../utils/TemplateCurrencyField';
import {
  FormatNumberDisplay,
  ParseNumberRawInput,
} from '../utils/TemplateNumberField';
import {
  getTemplateAutoFieldLabel,
  isTemplateAutoFieldType,
  resolveAutoFieldDisplayValue,
} from '../utils/TemplateAutoField';
import { usePolTemplateAutoFieldContext } from '../context/TemplateAutoFieldContext';

function stopFieldEvent(event) {
  event.stopPropagation();
}

function useEmbeddedDraftValue(fieldId, initialValue = '') {
  const templateValues = usePolApprovalDraftValues();
  const onTemplateValueChange = usePolApprovalDraftValueChange();
  const stored = templateValues?.[fieldId];
  const value =
    stored === undefined || stored === null ? initialValue : String(stored);

  const commit = useCallback(
    (nextValue) => {
      onTemplateValueChange?.(fieldId, nextValue);
    },
    [fieldId, onTemplateValueChange],
  );

  return useImeSafeControlledValue(value, commit);
}

function EmbeddedTextLike({ fieldId, fieldType, placeholder, readOnly = false }) {
  const input = useEmbeddedDraftValue(fieldId);

  if (fieldType === 'date') {
    return (
      <DateField
        id={`${fieldId}-embedded-date`}
        value={input.value}
        onChange={(event) => input.onChange(event)}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
        readOnly={readOnly}
      />
    );
  }

  if (fieldType === 'time') {
    return (
      <TimeField
        id={`${fieldId}-embedded-time`}
        value={input.value}
        onChange={(event) => input.onChange(event)}
        onPointerDown={stopFieldEvent}
        onMouseDown={stopFieldEvent}
        readOnly={readOnly}
      />
    );
  }

  return (
    <TextField
      id={`${fieldId}-embedded-input`}
      value={input.value}
      placeholder={placeholder}
      onChange={input.onChange}
      onCompositionStart={input.onCompositionStart}
      onCompositionEnd={input.onCompositionEnd}
      onPointerDown={stopFieldEvent}
      onMouseDown={stopFieldEvent}
      readOnly={readOnly}
    />
  );
}

function EmbeddedNumberField({ fieldId, fieldType, placeholder }) {
  const templateValues = usePolApprovalDraftValues();
  const onTemplateValueChange = usePolApprovalDraftValueChange();
  const raw = String(templateValues?.[fieldId] ?? '');
  const display =
    fieldType === 'currency'
      ? FormatCurrencyDisplay(raw)
      : FormatNumberDisplay(raw);

  const handleChange = (event) => {
    const nextRaw =
      fieldType === 'currency'
        ? ParseCurrencyRawInput(event.target.value)
        : ParseNumberRawInput(event.target.value);
    onTemplateValueChange?.(fieldId, nextRaw);
  };

  return (
    <TextField
      id={`${fieldId}-embedded-number`}
      value={display}
      placeholder={placeholder}
      onChange={handleChange}
      onPointerDown={stopFieldEvent}
      onMouseDown={stopFieldEvent}
      inputMode="decimal"
    />
  );
}

function EmbeddedDropdownField({ fieldId, placeholder, options }) {
  const templateValues = usePolApprovalDraftValues();
  const onTemplateValueChange = usePolApprovalDraftValueChange();
  const value = String(templateValues?.[fieldId] ?? '');
  const comboOptions = (options || []).map((option) => ({
    value: option,
    label: option,
  }));

  return (
    <ComboBox
      id={`${fieldId}-embedded-dropdown`}
      placeholder={placeholder || '선택'}
      options={comboOptions}
      value={value}
      onChange={(event) => onTemplateValueChange?.(fieldId, event.target.value)}
      onPointerDown={stopFieldEvent}
      onMouseDown={stopFieldEvent}
    />
  );
}

function EmbeddedCheckboxField({ fieldId, label, options }) {
  const templateValues = usePolApprovalDraftValues();
  const onTemplateValueChange = usePolApprovalDraftValueChange();
  const checked = Array.isArray(templateValues?.[fieldId])
    ? templateValues[fieldId]
    : [];

  const toggle = (optionLabel, nextChecked) => {
    const set = new Set(checked);
    if (nextChecked) {
      set.add(optionLabel);
    } else {
      set.delete(optionLabel);
    }
    onTemplateValueChange?.(fieldId, [...set]);
  };

  return (
    <div className="pol-template-embedded-checkbox-group" onPointerDown={stopFieldEvent}>
      {label ? <div className="pol-template-field-label">{label}</div> : null}
      {(options || []).map((optionLabel, index) => {
        const inputId = `${fieldId}-embedded-checkbox-${index}`;
        return (
          <label key={inputId} className="pol-template-checkbox-option" htmlFor={inputId}>
            <input
              id={inputId}
              type="checkbox"
              checked={checked.includes(optionLabel)}
              onChange={(event) => toggle(optionLabel, event.target.checked)}
            />
            <span>{optionLabel}</span>
          </label>
        );
      })}
    </div>
  );
}

function EmbeddedRadioField({ fieldId, label, options }) {
  const templateValues = usePolApprovalDraftValues();
  const onTemplateValueChange = usePolApprovalDraftValueChange();
  const selected = String(templateValues?.[fieldId] ?? '');

  return (
    <div className="pol-template-embedded-radio-group" onPointerDown={stopFieldEvent}>
      {label ? <div className="pol-template-field-label">{label}</div> : null}
      {(options || []).map((optionLabel, index) => {
        const inputId = `${fieldId}-embedded-radio-${index}`;
        return (
          <label key={inputId} className="pol-template-radio-option" htmlFor={inputId}>
            <input
              id={inputId}
              type="radio"
              name={`${fieldId}-embedded-radio`}
              checked={selected === optionLabel}
              onChange={() => onTemplateValueChange?.(fieldId, optionLabel)}
            />
            <span>{optionLabel}</span>
          </label>
        );
      })}
    </div>
  );
}

function EmbeddedContentField({ fieldId, placeholder }) {
  const input = useEmbeddedDraftValue(fieldId);
  return (
    <textarea
      className="pol-template-embedded-content-input"
      value={input.value}
      placeholder={placeholder}
      onChange={input.onChange}
      onCompositionStart={input.onCompositionStart}
      onCompositionEnd={input.onCompositionEnd}
      onPointerDown={stopFieldEvent}
      onMouseDown={stopFieldEvent}
    />
  );
}

function EmbeddedAutoField({ fieldType }) {
  const isDraft = usePolDraftMode();
  const autoContext = usePolTemplateAutoFieldContext();
  const displayValue = isDraft
    ? resolveAutoFieldDisplayValue(fieldType, autoContext)
    : resolveAutoFieldDisplayValue(fieldType, autoContext) ||
      getTemplateAutoFieldLabel(fieldType);

  return (
    <span className="pol-template-auto-value pol-template-embedded-auto-value">
      {displayValue || '-'}
    </span>
  );
}

export default function TemplateEmbeddedFieldHost({ embedded }) {
  const isDraft = usePolDraftMode();
  if (!embedded?.fieldId || !embedded?.fieldType) {
    return null;
  }

  const { fieldId, fieldType, label, placeholder, options } = embedded;
  const readOnly = !isDraft || fieldType === 'title' || fieldType === 'sum';

  if (isTemplateAutoFieldType(fieldType)) {
    return <EmbeddedAutoField fieldType={fieldType} />;
  }

  if (fieldType === 'checkbox') {
    return (
      <EmbeddedCheckboxField fieldId={fieldId} label={label} options={options} />
    );
  }

  if (fieldType === 'radio') {
    return (
      <EmbeddedRadioField fieldId={fieldId} label={label} options={options} />
    );
  }

  if (fieldType === 'dropdown') {
    return (
      <EmbeddedDropdownField
        fieldId={fieldId}
        placeholder={placeholder}
        options={options}
      />
    );
  }

  if (fieldType === 'content') {
    return <EmbeddedContentField fieldId={fieldId} placeholder={placeholder} />;
  }

  if (fieldType === 'number' || fieldType === 'currency' || fieldType === 'sum') {
    return (
      <EmbeddedNumberField
        fieldId={fieldId}
        fieldType={fieldType}
        placeholder={placeholder}
      />
    );
  }

  return (
    <EmbeddedTextLike
      fieldId={fieldId}
      fieldType={fieldType}
      placeholder={placeholder}
      readOnly={readOnly}
    />
  );
}
