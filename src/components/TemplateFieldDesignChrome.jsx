import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getNodeByKey } from 'lexical';
import { useState } from 'react';

import { Icon } from '../ui';
import { usePolDraftMode } from '../context/EditorModeContext';
import {
  usePolSelectedTemplateFieldKey,
  usePolTemplateFieldSelect,
} from '../context/TemplateFieldSelectContext';

/**
 * design 모드 — 템플릿 필드 호버·선택 시 삭제 버튼
 */
export default function TemplateFieldDesignChrome({
  nodeKey,
  as: Tag = 'div',
  className = '',
  children,
  ...rest
}) {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const selectedNodeKey = usePolSelectedTemplateFieldKey();
  const { onSelectTemplateField } = usePolTemplateFieldSelect();
  const [hovered, setHovered] = useState(false);
  const isSelected = selectedNodeKey === nodeKey;
  const showChrome = !isDraft && (hovered || isSelected);

  const handleDelete = (event) => {
    event.preventDefault();
    event.stopPropagation();

    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      node?.remove();
    });
    onSelectTemplateField?.(null);
  };

  if (isDraft) {
    return (
      <Tag className={className} {...rest}>
        {children}
      </Tag>
    );
  }

  return (
    <Tag
      className={`${className}${showChrome ? ' pol-template-field--hover' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      {...rest}
    >
      {children}
      {showChrome ? (
        <button
          type="button"
          className="pol-template-field-delete"
          title="항목 삭제"
          aria-label="항목 삭제"
          onMouseDown={(event) => event.preventDefault()}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={handleDelete}
        >
          <Icon name="delete" className="pol-template-field-delete__icon" />
        </button>
      ) : null}
    </Tag>
  );
}
