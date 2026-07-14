import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getNodeByKey } from 'lexical';
import { useCallback } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';
import {
  usePolDesignTemplateFieldSelect,
  usePolSelectedTemplateFieldKey,
} from '../context/TemplateFieldSelectContext';
import TemplateFieldDesignChrome from './TemplateFieldDesignChrome';
import { $isTemplateCheckboxFieldNode } from '../nodes/TemplateCheckboxFieldNode';
import { useTemplateFieldBodyLayout } from '../hooks/useTemplateFieldBodyLayout';

function stopFieldEvent(event) {
  event.stopPropagation();
}

export default function TemplateCheckboxFieldComponent({
  nodeKey,
  fieldId,
  label,
  options,
  checkedLabels,
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = 'block',
}) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const selectedNodeKey = usePolSelectedTemplateFieldKey();
  const isSelected = selectedNodeKey === nodeKey;
  const handleDesignSelect = usePolDesignTemplateFieldSelect(nodeKey);
  const checkedSet = new Set(checkedLabels || []);

  const isNodeMatch = useCallback((node) => $isTemplateCheckboxFieldNode(node), []);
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

  const handleToggle = (optionLabel, nextChecked) => {
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (!$isTemplateCheckboxFieldNode(node)) {
        return;
      }
      node.setOptionChecked(optionLabel, nextChecked);
    });
  };

  const WrapperTag = isInlinePlacement ? 'span' : 'div';

  return (
    <TemplateFieldDesignChrome
      as={isInlinePlacement ? 'span' : 'div'}
      nodeKey={nodeKey}
      className={`pol-template-field pol-template-field--checkbox${
        isSelected ? ' pol-template-field--selected' : ''
      }${!isDraft ? ' pol-template-field--selectable' : ''}${
        useBlockLayout ? ' pol-template-field--block-layout' : ''
      }${isInlinePlacement ? ' pol-template-field--inline-placement' : ''}`}
      style={layoutStyle}
      data-template-field-id={fieldId}
      data-template-field-type="checkbox"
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
        <span className="pol-template-field-checkbox" contentEditable={false}>
          {options.map((optionLabel, index) => {
            const inputId = `${fieldId || nodeKey}-opt-${index}`;
            return (
              <label
                key={`opt-${index}`}
                className="pol-template-checkbox-option"
                htmlFor={inputId}
                contentEditable={false}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  className="pol-template-checkbox-input"
                  data-option-index={index}
                  value={optionLabel}
                  checked={checkedSet.has(optionLabel)}
                  disabled={!isDraft}
                  onChange={(event) => {
                    handleToggle(optionLabel, event.target.checked);
                  }}
                  onClick={stopFieldEvent}
                  onPointerDown={stopFieldEvent}
                />
                <span className="pol-template-checkbox-label">{optionLabel}</span>
              </label>
            );
          })}
        </span>
      </WrapperTag>
    </TemplateFieldDesignChrome>
  );
}
