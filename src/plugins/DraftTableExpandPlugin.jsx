/**
 * 기안 작성 — 확장 가능 표 위 추가/삭제 버튼
 */
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $isTableNode } from '@lexical/table';
import { $getRoot, $isElementNode } from 'lexical';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '../ui';
import { getEditorPortalContainer, measureBlockDomInPortalForOverlay } from '../utils/EditorPortalUtils';
import { usePolDraftMode } from '../context/EditorModeContext';
import { registerUpdateListenerUnlessComposing } from '../utils/EditorComposition';
import {
  $isExpandableTable,
  $hydrateDynamicTableRowsFromEditorDom,
  $syncDynamicTableRowDomFromStore,
  pruneDynamicTableRowStore,
} from '../utils/TableExpandable';
import { $addDraftTableRow, $deleteDraftTableRow } from '../utils/TableRowClone';
import { $getTableBlockDomForNode } from '../utils/TableCellWidth';

function collectExpandableTables(editor) {
  const items = [];
  editor.getEditorState().read(() => {
    const visit = (node) => {
      if ($isTableNode(node) && $isExpandableTable(node, editor)) {
        const blockDom = $getTableBlockDomForNode(node, editor);
        if (blockDom instanceof HTMLElement) {
          items.push({
            tableKey: node.getKey(),
            blockDom,
          });
        }
      }
      if ($isElementNode(node)) {
        node.getChildren().forEach(visit);
      }
    };
    $getRoot().getChildren().forEach(visit);
  });
  return items;
}

function ExpandableTableToolbar({ editor, tableKey, blockDom }) {
  const portalRef = useRef(getEditorPortalContainer(editor));
  const [rect, setRect] = useState(null);

  const syncRect = useCallback(() => {
    const portalEl = getEditorPortalContainer(editor);
    portalRef.current = portalEl;
    const next = measureBlockDomInPortalForOverlay(blockDom, portalEl);
    if (next) {
      setRect((prev) => {
        const nextRect = {
          top: next.top,
          left: next.left + next.width,
        };
        if (
          prev &&
          prev.top === nextRect.top &&
          prev.left === nextRect.left
        ) {
          return prev;
        }
        return nextRect;
      });
    }
  }, [blockDom, editor]);

  useEffect(() => {
    syncRect();
    const onChange = () => syncRect();
    window.addEventListener('scroll', onChange, true);
    window.addEventListener('resize', onChange);
    return () => {
      window.removeEventListener('scroll', onChange, true);
      window.removeEventListener('resize', onChange);
    };
  }, [syncRect]);

  if (!rect) {
    return null;
  }

  const handleAdd = (event) => {
    event.preventDefault();
    event.stopPropagation();
    $addDraftTableRow(editor, tableKey);
    requestAnimationFrame(syncRect);
  };

  const handleDelete = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const removed = $deleteDraftTableRow(editor, tableKey);
    if (!removed) {
      window.alert('삭제할 추가 행이 없습니다.');
    }
    requestAnimationFrame(syncRect);
  };

  return createPortal(
    <div
      className="pol-draft-table-expand-toolbar"
      style={{
        position: 'absolute',
        top: rect.top,
        left: rect.left,
        zIndex: 40,
      }}
      contentEditable={false}
      onPointerDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="pol-draft-table-expand-toolbar__btn"
        onClick={handleAdd}
      >
        추가
      </Button>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        className="pol-draft-table-expand-toolbar__btn"
        onClick={handleDelete}
      >
        삭제
      </Button>
    </div>,
    portalRef.current,
  );
}

export default function DraftTableExpandPlugin() {
  const [editor] = useLexicalComposerContext();
  const isDraft = usePolDraftMode();
  const [tables, setTables] = useState([]);

  const refreshTables = useCallback(() => {
    setTables((prev) => {
      const next = collectExpandableTables(editor);
      if (
        prev.length === next.length &&
        prev.every((item, index) => item.tableKey === next[index]?.tableKey)
      ) {
        return prev;
      }
      return next;
    });
  }, [editor]);

  useEffect(() => {
    if (!isDraft) {
      setTables([]);
      return undefined;
    }

    refreshTables();
    $hydrateDynamicTableRowsFromEditorDom(editor);
    return registerUpdateListenerUnlessComposing(editor, () => {
      pruneDynamicTableRowStore(editor);
      $syncDynamicTableRowDomFromStore(editor);
      refreshTables();
    });
  }, [editor, isDraft, refreshTables]);

  if (!isDraft || !tables.length) {
    return null;
  }

  return (
    <>
      {tables.map((item) => (
        <ExpandableTableToolbar
          key={item.tableKey}
          editor={editor}
          tableKey={item.tableKey}
          blockDom={item.blockDom}
        />
      ))}
    </>
  );
}
