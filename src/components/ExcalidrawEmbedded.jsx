/**
 * Lexical Playground ExcalidrawComponent (MIT) — JSX 포팅 (리사이저 제외)
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalEditable } from '@lexical/react/useLexicalEditable';
import { useLexicalNodeSelection } from '@lexical/react/useLexicalNodeSelection';
import { mergeRegister } from '@lexical/utils';
import {
  $getNodeByKey,
  CLICK_COMMAND,
  COMMAND_PRIORITY_LOW,
  isDOMNode,
} from 'lexical';
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import ExcalidrawImage from './ExcalidrawImage';
import { $isExcalidrawNode } from '../nodes/ExcalidrawNode';

const ExcalidrawModal = React.lazy(() => import('./ExcalidrawModal'));

export default function ExcalidrawEmbedded({ nodeKey, data, width, height }) {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const [isModalOpen, setModalOpen] = useState(false);
  const imageContainerRef = useRef(null);
  const [isSelected, setSelected, clearSelection] = useLexicalNodeSelection(nodeKey);

  const { elements = [], files = {}, appState = {} } = useMemo(() => {
    try {
      return JSON.parse(data);
    } catch {
      return { elements: [], files: {}, appState: {} };
    }
  }, [data]);

  useEffect(() => {
    if (!isEditable) {
      if (isSelected) clearSelection();
      return undefined;
    }
    return mergeRegister(
      editor.registerCommand(
        CLICK_COMMAND,
        (event) => {
          const container = imageContainerRef.current;
          const target = event.target;
          if (
            container === null ||
            !isDOMNode(target) ||
            !container.contains(target)
          ) {
            return false;
          }
          if (!event.shiftKey) clearSelection();
          setSelected(!isSelected);
          if (event.detail > 1) {
            setModalOpen(true);
          }
          return true;
        },
        COMMAND_PRIORITY_LOW
      )
    );
  }, [clearSelection, editor, isSelected, setSelected, isEditable]);

  const setData = useCallback(
    (els, aps, fls) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isExcalidrawNode(node)) {
          const hasContent =
            (els && els.some((el) => !el.isDeleted)) ||
            Object.keys(fls || {}).length > 0;
          if (hasContent) {
            node.setData(
              JSON.stringify({
                appState: aps,
                elements: els,
                files: fls,
              })
            );
          } else {
            node.remove();
          }
        }
      });
    },
    [editor, nodeKey]
  );

  const onDelete = useCallback(() => {
    setModalOpen(false);
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if (node) node.remove();
    });
  }, [editor, nodeKey]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  if (elements.length === 0) {
    return null;
  }

  return (
    <>
      {isEditable && isModalOpen && (
        <Suspense fallback={null}>
          <ExcalidrawModal
            isShown
            initialElements={elements}
            initialAppState={appState}
            initialFiles={files}
            onClose={closeModal}
            onDelete={onDelete}
            onSave={(els, aps, fls) => {
              setData(els, aps, fls);
              setModalOpen(false);
            }}
            closeOnClickOutside={false}
          />
        </Suspense>
      )}
      <div
        className={
          isSelected ? 'pol-lex-excal-embed-wrap is-selected' : 'pol-lex-excal-embed-wrap'
        }
      >
        <ExcalidrawImage
          elements={elements}
          files={files}
          appState={appState}
          imageContainerRef={imageContainerRef}
          rootClassName="pol-lex-excal-embed-image"
          width={width}
          height={height}
        />
        {isEditable && (
          <button
            type="button"
            className="pol-lex-excal-edit-btn"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setModalOpen(true);
            }}
          >
            편집
          </button>
        )}
      </div>
    </>
  );
}
