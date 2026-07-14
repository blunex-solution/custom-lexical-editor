import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getNodeByKey } from 'lexical';
import { useCallback } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';
import {
  usePolDesignTemplateFieldSelect,
  usePolSelectedTemplateFieldKey,
} from '../context/TemplateFieldSelectContext';
import TemplateFieldDesignChrome from './TemplateFieldDesignChrome';
import { $isTemplateRadioFieldNode } from '../nodes/TemplateRadioFieldNode';
import { useTemplateFieldBodyLayout } from '../hooks/useTemplateFieldBodyLayout';

function stopFieldEvent(event) {
  event.stopPropagation();
}

export default function TemplateRadioFieldComponent({
  nodeKey,
  fieldId,
  label,
  options,
  selectedValue,
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = 'block',
}) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const selectedNodeKey = usePolSelectedTemplateFieldKey();
  const isSelected = selectedNodeKey === nodeKey;
  const handleDesignSelect = usePolDesignTemplateFieldSelect(nodeKey);
  const groupName = `${fieldId || nodeKey}-radio`;

  const isNodeMatch = useCallback((node) => $isTemplateRadioFieldNode(node), []);
  const readLayoutFromNode = useCallback(
    (node) => ({
      fieldWidth: node.getFieldWidth(),
      fieldAlign: node.getFieldAlign(),
      fieldPlacement: node.getFieldPlacement(),
    }),
    [],
  );

  const { isInlinePlacement, layoutStyle, useBlockLayout } = useTemplateFieldBodyLayout(
    editor,
    nodeKey,
    {
      fieldWidth,
      fieldAlign,
      fieldPlacement,
      isNodeMatch,
      readLayoutFromNode,
      hostInlineClass: 'pol-template-field-host--inline',
    },
  );

  const handleSelect = (optionLabel) => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (!$isTemplateRadioFieldNode(node)) return;
      node.setSelectedValue(optionLabel);
    });
  };

  const WrapperTag = isInlinePlacement ? 'span' : 'div';

  return (
    <TemplateFieldDesignChrome
      as={isInlinePlacement ? 'span' : 'div'}
      nodeKey={nodeKey}
      className={`pol-template-field pol-template-field--radio${
        isSelected ? ' pol-template-field--selected' : ''
      }${!isDraft ? ' pol-template-field--selectable' : ''}${
        useBlockLayout ? ' pol-template-field--block-layout' : ''
      }${isInlinePlacement ? ' pol-template-field--inline-placement' : ''}`}
      style={layoutStyle}
      data-template-field-id={fieldId}
      data-template-field-type="radio"
      onPointerDownCapture={!isDraft ? handleDesignSelect : undefined}
    >
      <WrapperTag
        className={
          isInlinePlacement ? 'pol-template-field-inline-placement' : 'pol-template-field-inline'
        }
      >
        {label ? (
          <span className="pol-template-field-label pol-template-field-label--inline">
            <strong>{label}</strong>
          </span>
        ) : null}
        <span className="pol-template-field-radio" contentEditable={false}>
          {options.map((optionLabel, index) => {
            const inputId = `${groupName}-opt-${index}`;
            return (
              <label
                key={`opt-${index}`}
                className="pol-template-radio-option"
                htmlFor={inputId}
                contentEditable={false}
              >
                <input
                  id={inputId}
                  type="radio"
                  className="pol-template-radio-input"
                  name={groupName}
                  value={optionLabel}
                  checked={selectedValue === optionLabel}
                  disabled={!isDraft}
                  onChange={() => handleSelect(optionLabel)}
                  onClick={stopFieldEvent}
                  onPointerDown={stopFieldEvent}
                />
                <span className="pol-template-radio-label">{optionLabel}</span>
              </label>
            );
          })}
        </span>
      </WrapperTag>
    </TemplateFieldDesignChrome>
  );
}
