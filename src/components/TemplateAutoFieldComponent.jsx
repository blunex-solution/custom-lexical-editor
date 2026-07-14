import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useCallback } from 'react';

import { usePolDraftMode } from '../context/EditorModeContext';
import {
  usePolDesignTemplateFieldSelect,
  usePolSelectedTemplateFieldKey,
} from '../context/TemplateFieldSelectContext';
import TemplateFieldDesignChrome from './TemplateFieldDesignChrome';
import {
  getTemplateAutoFieldLabel,
  resolveAutoFieldDesignHint,
} from '../utils/TemplateAutoField';
import { $isTemplateAutoFieldNode } from '../nodes/TemplateAutoFieldNode';
import { useTemplateFieldBodyLayout } from '../hooks/useTemplateFieldBodyLayout';

export default function TemplateAutoFieldComponent({
  nodeKey,
  fieldId,
  autoType,
  value,
  fieldWidth = 100,
  fieldAlign = 'left',
  fieldPlacement = 'block',
}) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const selectedNodeKey = usePolSelectedTemplateFieldKey();
  const isSelected = selectedNodeKey === nodeKey;
  const handleDesignSelect = usePolDesignTemplateFieldSelect(nodeKey);
  const displayValue = isDraft
    ? value || '-'
    : value || resolveAutoFieldDesignHint(autoType);

  const isNodeMatch = useCallback((node) => $isTemplateAutoFieldNode(node), []);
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

  return (
    <TemplateFieldDesignChrome
      as={isInlinePlacement ? 'span' : 'div'}
      nodeKey={nodeKey}
      className={`pol-template-field pol-template-field--auto pol-template-field--${autoType}${
        isSelected ? ' pol-template-field--selected' : ''
      }${!isDraft ? ' pol-template-field--selectable' : ''}${
        useBlockLayout ? ' pol-template-field--block-layout' : ''
      }${isInlinePlacement ? ' pol-template-field--inline-placement' : ''}`}
      style={layoutStyle}
      data-template-field-id={fieldId}
      data-template-field-type={autoType}
      data-template-auto-type={autoType}
      title={getTemplateAutoFieldLabel(autoType)}
      onPointerDownCapture={!isDraft ? handleDesignSelect : undefined}
    >
      <span
        className={`pol-template-auto-value pol-template-field-inline-placement${
          isDraft ? '' : ' pol-template-auto-value--design'
        }`}
        aria-label={getTemplateAutoFieldLabel(autoType)}
      >
        {displayValue}
      </span>
    </TemplateFieldDesignChrome>
  );
}
