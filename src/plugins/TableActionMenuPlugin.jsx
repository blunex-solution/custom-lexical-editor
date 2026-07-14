/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 */




import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {useLexicalEditable} from '@lexical/react/useLexicalEditable';
import {
  $computeTableMapSkipCellCheck,
  $deleteTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $getTableCellNodeFromLexicalNode,
  $getTableColumnIndexFromTableCellNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $getTableRowIndexFromTableCellNode,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableCellNode,
  $isTableSelection,
  $mergeCells,
  $unmergeCell,
  getTableElement,
  getTableObserverFromTableElement,
  TableCellHeaderStates,
  TableCellNode,
} from '@lexical/table';
import {mergeRegister} from '@lexical/utils';
import {
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
  COMMAND_PRIORITY_CRITICAL,
  getDOMSelection,
  isDOMNode,
  SELECTION_CHANGE_COMMAND,
} from 'lexical';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  documentRectToPortalLocal,
  getEditorPortalContainer,
} from '../utils/EditorPortalUtils';
import './TableActionMenuPlugin.css';
import { isEditorComposing } from '../utils/EditorComposition';
import { deleteTableCellsAtSelection } from '../utils/TableCellDelete';
import {
  pickInsertImageFromFile,
  promptInsertImageFromUrl,
} from '../utils/LexicalInsertExtras';
import {
  insertNestedTable,
  promptInsertNestedTable,
} from '../utils/NestedTableInsert';
import {
  UNWRAP_TABLE_COMMAND,
  WRAP_TABLE_COMMAND,
} from './TableLayoutPlugin';
import {
  $applyTableCellBorderStyleToSelection,
  currentCellBorderStyle,
} from '../utils/TableCellBorder';
import {
  $toggleTableCellDiagonalSelection,
  currentCellDiagonalEnabled,
  syncTableCellDiagonalDomFromStore,
} from '../utils/TableCellDiagonal';
import {
  $applyTableCellBackgroundToSelection,
  currentCellBackgroundColor,
} from '../utils/TableCellBackground';
import {
  applyInlineImageAlign,
  mapCellAlignToImageAlign,
} from '../utils/InlineImageAlign';
import {
  $applyTableCellTextAlignToSelection,
  currentCellTextAlign,
} from '../utils/TableCellTextAlign';
import {
  $applyTableCellVerticalAlignToSelection,
} from '../utils/TableCellVerticalAlign';
import {
  $applyColumnWidthToSelection,
  $applyRowHeightToSelection,
  currentCellColumnWidth,
  currentCellRowHeight,
  MIN_COLUMN_WIDTH,
  MIN_ROW_HEIGHT,
} from '../utils/TableCellWidth';
import {
  TableBorderStyleItems,
  TableCellColorPicker,
  TableCellDiagonalToggle,
  TableCellHorizontalAlignItems,
  TableCellSizePicker,
  TableVerticalAlignItems,
  useTableMenuModal,
} from '../components/TableMenuUi';

const ACTIVE_TABLE_CLASS = 'pol-lex-table--cell-menu-active';

function positionTableCellActionMenu(menu, tableCellDom, portalEl) {
  if (!(menu instanceof HTMLElement) || !(tableCellDom instanceof HTMLElement)) {
    return;
  }
  if (!(portalEl instanceof HTMLElement)) {
    return;
  }

  const cellLocal = documentRectToPortalLocal(
    tableCellDom.getBoundingClientRect(),
    portalEl,
  );
  const buttonSize = 22;
  const top = cellLocal.top + 4;
  const left = cellLocal.left + Math.max(4, cellLocal.width - buttonSize - 4);
  menu.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
}

function computeSelectionCount(selection) {
  const selectionShape = selection.getShape();
  return {
    columns: selectionShape.toX - selectionShape.fromX + 1,
    rows: selectionShape.toY - selectionShape.fromY + 1,
  };
}

function $canUnmerge() {
  const selection = $getSelection();
  if (
    ($isRangeSelection(selection) && !selection.isCollapsed()) ||
    ($isTableSelection(selection) && !selection.anchor.is(selection.focus)) ||
    (!$isRangeSelection(selection) && !$isTableSelection(selection))
  ) {
    return false;
  }
  const anchorNode = selection.anchor.getNode();
  const cell = $isTableCellNode(anchorNode)
    ? anchorNode
    : $getTableCellNodeFromLexicalNode(anchorNode);
  if (!$isTableCellNode(cell)) {
    return false;
  }
  return cell.__colSpan > 1 || cell.__rowSpan > 1;
}

function $selectLastDescendant(node) {
  const lastDescendant = node.getLastDescendant();
  if ($isTextNode(lastDescendant)) {
    lastDescendant.select();
  } else if ($isElementNode(lastDescendant)) {
    lastDescendant.selectEnd();
  } else if (lastDescendant !== null) {
    lastDescendant.selectNext();
  }
}

function TableActionMenu({
  onClose,
  tableCellNode: _tableCellNode,
  setIsMenuOpen,
  contextRef,
  cellMerge,
  showColorPickerModal,
}) {
  const [editor] = useLexicalComposerContext();
  const dropDownRef = useRef(null);
  const [tableCellNode, updateTableCellNode] = useState(_tableCellNode);
  const [selectionCounts, updateSelectionCounts] = useState({
    columns: 1,
    rows: 1,
  });
  const [canMergeCells, setCanMergeCells] = useState(false);
  const [canUnmergeCell, setCanUnmergeCell] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState(
    () => currentCellBackgroundColor(editor) || '',
  );
  const [borderStyle, setBorderStyle] = useState(
    () => currentCellBorderStyle(editor),
  );
  const [diagonalEnabled, setDiagonalEnabled] = useState(
    () => currentCellDiagonalEnabled(editor, _tableCellNode),
  );
  const [columnWidth, setColumnWidth] = useState(
    () => currentCellColumnWidth(editor),
  );
  const [rowHeight, setRowHeight] = useState(
    () => currentCellRowHeight(editor),
  );
  const [textAlign, setTextAlign] = useState(
    () => currentCellTextAlign(editor),
  );

  useEffect(() => {
    return editor.registerMutationListener(
      TableCellNode,
      nodeMutations => {
        const nodeUpdated =
          nodeMutations.get(tableCellNode.getKey()) === 'updated';

        if (nodeUpdated) {
          editor.getEditorState().read(() => {
            updateTableCellNode(tableCellNode.getLatest());
          }, { editor });
          setBackgroundColor(currentCellBackgroundColor(editor) || '');
          setBorderStyle(currentCellBorderStyle(editor));
          setDiagonalEnabled(currentCellDiagonalEnabled(editor, tableCellNode));
          setColumnWidth(currentCellColumnWidth(editor));
          setRowHeight(currentCellRowHeight(editor));
          setTextAlign(currentCellTextAlign(editor));
        }
      },
      {skipInitialization: true},
    );
  }, [editor, tableCellNode]);

  useEffect(() => {
    setTextAlign(currentCellTextAlign(editor));
  }, [editor, tableCellNode]);

  useEffect(() => {
    editor.getEditorState().read(() => {
      const selection = $getSelection();
      // 셀 병합
      if ($isTableSelection(selection)) {
        const currentSelectionCounts = computeSelectionCount(selection);
        updateSelectionCounts(computeSelectionCount(selection));
        const isCollapsedTableSelection = selection.anchor.is(selection.focus);
        setCanMergeCells(
          !isCollapsedTableSelection &&
            (currentSelectionCounts.columns > 1 ||
              currentSelectionCounts.rows > 1),
        );
      }
      // Unmerge cell
      setCanUnmergeCell($canUnmerge());
    }, { editor });
  }, [editor]);

  useEffect(() => {
    const menuButtonElement = contextRef.current;
    const dropDownElement = dropDownRef.current;
    const rootElement = editor.getRootElement();

    if (
      menuButtonElement != null &&
      dropDownElement != null &&
      rootElement != null
    ) {
      const rootEleRect = rootElement.getBoundingClientRect();
      const menuButtonRect = menuButtonElement.getBoundingClientRect();
      dropDownElement.style.opacity = '1';
      const dropDownElementRect = dropDownElement.getBoundingClientRect();
      const margin = 5;
      let leftPosition = menuButtonRect.right + margin;
      if (
        leftPosition + dropDownElementRect.width > window.innerWidth ||
        leftPosition + dropDownElementRect.width > rootEleRect.right
      ) {
        const position =
          menuButtonRect.left - dropDownElementRect.width - margin;
        leftPosition = (position < 0 ? margin : position) + window.pageXOffset;
      }
      dropDownElement.style.left = `${leftPosition + window.pageXOffset}px`;

      let topPosition = menuButtonRect.top;
      if (topPosition + dropDownElementRect.height > window.innerHeight) {
        const position = menuButtonRect.bottom - dropDownElementRect.height;
        topPosition = position < 0 ? margin : position;
      }
      dropDownElement.style.top = `${topPosition}px`;
    }
  }, [contextRef, dropDownRef, editor]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        dropDownRef.current != null &&
        contextRef.current != null &&
        isDOMNode(event.target) &&
        !dropDownRef.current.contains(event.target) &&
        !contextRef.current.contains(event.target)
      ) {
        setIsMenuOpen(false);
      }
    }

    window.addEventListener('click', handleClickOutside);

    return () => window.removeEventListener('click', handleClickOutside);
  }, [setIsMenuOpen, contextRef]);

  const clearTableSelection = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        const tableElement = getTableElement(
          tableNode,
          editor.getElementByKey(tableNode.getKey()),
        );

        if (tableElement === null) {
          throw new Error(
            'TableActionMenu: Expected to find tableElement in DOM',
          );
        }

        const tableObserver = getTableObserverFromTableElement(tableElement);
        if (tableObserver !== null) {
          tableObserver.$clearHighlight();
        }

        tableNode.markDirty();
        updateTableCellNode(tableCellNode.getLatest());
      }
      $setSelection(null);
    });
  }, [editor, tableCellNode]);

  const mergeTableCellsAtSelection = () => {
    editor.update(() => {
      const selection = $getSelection();
      if (!$isTableSelection(selection)) {
        return;
      }

      const nodes = selection.getNodes();
      const tableCells = nodes.filter($isTableCellNode);
      const targetCell = $mergeCells(tableCells);

      if (targetCell) {
        $selectLastDescendant(targetCell);
        onClose();
      }
    });
  };

  const unmergeTableCellsAtSelection = () => {
    editor.update(() => {
      $unmergeCell();
    });
    clearTableSelection();
  };

  const insertTableRowAtSelection = useCallback(
    (shouldInsertAfter) => {
      editor.update(() => {
        for (let i = 0; i < selectionCounts.rows; i++) {
          $insertTableRowAtSelection(shouldInsertAfter);
        }
        onClose();
      });
    },
    [editor, onClose, selectionCounts.rows],
  );

  const insertTableColumnAtSelection = useCallback(
    (shouldInsertAfter) => {
      editor.update(() => {
        for (let i = 0; i < selectionCounts.columns; i++) {
          $insertTableColumnAtSelection(shouldInsertAfter);
        }
        onClose();
      });
    },
    [editor, onClose, selectionCounts.columns],
  );

  const deleteTableRowAtSelection = useCallback(() => {
    editor.update(() => {
      $deleteTableRowAtSelection();
      onClose();
    });
  }, [editor, onClose]);

  const deleteTableAtSelection = useCallback(() => {
    editor.update(() => {
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
      tableNode.remove();

      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const deleteCellsAtSelection = useCallback(() => {
    deleteTableCellsAtSelection(editor);
    clearTableSelection();
    onClose();
  }, [editor, clearTableSelection, onClose]);

  const deleteTableColumnAtSelection = useCallback(() => {
    editor.update(() => {
      $deleteTableColumnAtSelection();
      onClose();
    });
  }, [editor, onClose]);

  const toggleTableRowIsHeader = useCallback(() => {
    editor.update(() => {
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);

      const tableRowIndex = $getTableRowIndexFromTableCellNode(tableCellNode);

      const [gridMap] = $computeTableMapSkipCellCheck(tableNode, null, null);

      const rowCells = new Set();

      const newStyle =
        tableCellNode.getHeaderStyles() ^ TableCellHeaderStates.ROW;

      for (let col = 0; col < gridMap[tableRowIndex].length; col++) {
        const mapCell = gridMap[tableRowIndex][col];

        if (!mapCell?.cell) {
          continue;
        }

        if (!rowCells.has(mapCell.cell)) {
          rowCells.add(mapCell.cell);
          mapCell.cell.setHeaderStyles(newStyle, TableCellHeaderStates.ROW);
        }
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleTableColumnIsHeader = useCallback(() => {
    editor.update(() => {
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);

      const tableColumnIndex =
        $getTableColumnIndexFromTableCellNode(tableCellNode);

      const [gridMap] = $computeTableMapSkipCellCheck(tableNode, null, null);

      const columnCells = new Set();
      const newStyle =
        tableCellNode.getHeaderStyles() ^ TableCellHeaderStates.COLUMN;

      for (let row = 0; row < gridMap.length; row++) {
        const mapCell = gridMap[row][tableColumnIndex];

        if (!mapCell?.cell) {
          continue;
        }

        if (!columnCells.has(mapCell.cell)) {
          columnCells.add(mapCell.cell);
          mapCell.cell.setHeaderStyles(newStyle, TableCellHeaderStates.COLUMN);
        }
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleRowStriping = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        if (tableNode) {
          tableNode.setRowStriping(!tableNode.getRowStriping());
        }
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleFirstRowFreeze = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        if (tableNode) {
          tableNode.setFrozenRows(tableNode.getFrozenRows() === 0 ? 1 : 0);
        }
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const toggleFirstColumnFreeze = useCallback(() => {
    editor.update(() => {
      if (tableCellNode.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        if (tableNode) {
          tableNode.setFrozenColumns(
            tableNode.getFrozenColumns() === 0 ? 1 : 0,
          );
        }
      }
      clearTableSelection();
      onClose();
    });
  }, [editor, tableCellNode, clearTableSelection, onClose]);

  const handleCellBackgroundColor = useCallback(
    (value) => {
      editor.update(() => {
        $applyTableCellBackgroundToSelection(editor, value, tableCellNode);
      });
      setBackgroundColor(value || '');
    },
    [editor, tableCellNode],
  );

  const formatHorizontalAlign = useCallback(
    (value) => {
      if (applyInlineImageAlign(editor, mapCellAlignToImageAlign(value))) {
        setTextAlign(value);
        return;
      }
      editor.update(() => {
        $applyTableCellTextAlignToSelection(editor, value, tableCellNode);
      });
      setTextAlign(value);
    },
    [editor, tableCellNode],
  );

  const formatVerticalAlign = useCallback(
    (value) => {
      editor.update(() => {
        $applyTableCellVerticalAlignToSelection(editor, value, tableCellNode);
      });
    },
    [editor, tableCellNode],
  );

  const formatBorderStyle = useCallback(
    (value) => {
      editor.update(() => {
        $applyTableCellBorderStyleToSelection(editor, value);
      });
      setBorderStyle(value);
    },
    [editor],
  );

  const toggleCellDiagonal = useCallback(() => {
    editor.update(() => {
      $toggleTableCellDiagonalSelection(editor, tableCellNode);
    });
    queueMicrotask(() => {
      syncTableCellDiagonalDomFromStore(editor);
      setDiagonalEnabled(currentCellDiagonalEnabled(editor, tableCellNode));
    });
  }, [editor, tableCellNode]);

  const applyColumnWidth = useCallback(
    (value) => {
      const width = Number(value);
      if (!Number.isFinite(width) || width < MIN_COLUMN_WIDTH) return;
      editor.update(() => {
        $applyColumnWidthToSelection(editor, width);
      });
      setColumnWidth(width);
    },
    [editor],
  );

  const applyRowHeight = useCallback(
    (value) => {
      const height = Number(value);
      if (!Number.isFinite(height) || height < MIN_ROW_HEIGHT) return;
      editor.update(() => {
        $applyRowHeightToSelection(editor, height);
      });
      setRowHeight(height);
    },
    [editor],
  );

  let mergeCellButton = null;
  if (cellMerge) {
    if (canMergeCells) {
      mergeCellButton = (
        <button
          type="button"
          className="item"
          onClick={() => mergeTableCellsAtSelection()}
          data-test-id="table-merge-cells">
          <span className="text">셀 병합</span>
        </button>
      );
    } else if (canUnmergeCell) {
      mergeCellButton = (
        <button
          type="button"
          className="item"
          onClick={() => unmergeTableCellsAtSelection()}
          data-test-id="table-unmerge-cells">
          <span className="text">셀 병합 해제</span>
        </button>
      );
    }
  }

  return createPortal(
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="dropdown"
      ref={dropDownRef}
      onClick={e => {
        e.stopPropagation();
      }}>
      <p className="pol-lex-table-menu-hint">
        셀 블록 선택: 한 셀에서 누른 채 다른 셀까지 드래그 (또는 Shift+클릭) → 「셀 병합」
      </p>
      <button
        type="button"
        className="item"
        onClick={() => {
          editor.dispatchCommand(WRAP_TABLE_COMMAND, 'inline');
          onClose();
        }}
        data-test-id="table-wrap-inline">
        <span className="text">한 줄에 나란히 (인라인)</span>
      </button>
      <p className="pol-lex-table-menu-hint">
        표 2개: 각 표에서 「한 줄에 나란히」를 누르거나, ＋삽입 → 「표 3×3 (한 줄·나란히)」 사용
      </p>
      <button
        type="button"
        className="item"
        onClick={() => {
          editor.dispatchCommand(WRAP_TABLE_COMMAND, 'float-right');
          onClose();
        }}
        data-test-id="table-wrap-float-right">
        <span className="text">글 옆 · 오른쪽 배치</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => {
          editor.dispatchCommand(WRAP_TABLE_COMMAND, 'float-left');
          onClose();
        }}
        data-test-id="table-wrap-float-left">
        <span className="text">글 옆 · 왼쪽 배치</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => {
          editor.dispatchCommand(UNWRAP_TABLE_COMMAND, undefined);
          onClose();
        }}
        data-test-id="table-wrap-block">
        <span className="text">전체 너비 (배치 해제)</span>
      </button>
      <hr />
      {mergeCellButton}
      <button
        type="button"
        className="item"
        onClick={() =>
          showColorPickerModal('셀 배경색', (close) => (
            <TableCellColorPicker
              color={backgroundColor}
              onChange={(value) => {
                handleCellBackgroundColor(value);
                close();
              }}
            />
          ))
        }
        data-test-id="table-background-color">
        <span className="text">배경색</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => toggleRowStriping()}
        data-test-id="table-row-striping">
        <span className="text">줄무늬 행 전환</span>
      </button>
      <TableCellHorizontalAlignItems
        onPick={formatHorizontalAlign}
        current={textAlign}
      />
      <TableVerticalAlignItems onPick={formatVerticalAlign} />
      <TableBorderStyleItems onPick={formatBorderStyle} current={borderStyle} />
      <TableCellDiagonalToggle enabled={diagonalEnabled} onToggle={toggleCellDiagonal} />
      <button
        type="button"
        className="item"
        onClick={() =>
          showColorPickerModal('행 높이', (close) => (
            <TableCellSizePicker
              columnWidth={columnWidth}
              rowHeight={rowHeight}
              showColumnWidth={false}
              onApplyColumnWidth={(value) => {
                applyColumnWidth(value);
                close();
              }}
              onApplyRowHeight={(value) => {
                applyRowHeight(value);
                close();
              }}
            />
          ))
        }
        data-test-id="table-row-height">
        <span className="text">행 높이 조절</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() =>
          showColorPickerModal('셀 크기', (close) => (
            <TableCellSizePicker
              columnWidth={columnWidth}
              rowHeight={rowHeight}
              showRowHeight={false}
              onApplyColumnWidth={(value) => {
                applyColumnWidth(value);
                close();
              }}
              onApplyRowHeight={(value) => {
                applyRowHeight(value);
                close();
              }}
            />
          ))
        }
        data-test-id="table-cell-size">
        <span className="text">열 너비</span>
      </button>
      <hr />
      <button
        type="button"
        className="item"
        onClick={() => {
          insertNestedTable(editor, 3, 3);
          onClose();
        }}
        data-test-id="table-insert-nested-33">
        <span className="text">셀 안에 표 3×3</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => {
          promptInsertNestedTable(editor);
          onClose();
        }}
        data-test-id="table-insert-nested-prompt">
        <span className="text">셀 안에 표 (크기 입력)…</span>
      </button>
      <hr />
      <button
        type="button"
        className="item"
        onClick={() => {
          promptInsertImageFromUrl(editor);
          onClose();
        }}
        data-test-id="table-insert-image-url">
        <span className="text">이미지 (URL)…</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => {
          pickInsertImageFromFile(editor);
          onClose();
        }}
        data-test-id="table-insert-image-file">
        <span className="text">이미지 (파일)…</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => toggleFirstRowFreeze()}
        data-test-id="table-freeze-first-row">
        <span className="text">첫 행 고정 전환</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => toggleFirstColumnFreeze()}
        data-test-id="table-freeze-first-column">
        <span className="text">첫 열 고정 전환</span>
      </button>
      <hr />
      <button
        type="button"
        className="item"
        onClick={() => insertTableRowAtSelection(false)}
        data-test-id="table-insert-row-above">
        <span className="text">
          {selectionCounts.rows === 1 ? '행' : `${selectionCounts.rows}개 행`} 위에 삽입
        </span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => insertTableRowAtSelection(true)}
        data-test-id="table-insert-row-below">
        <span className="text">
          {selectionCounts.rows === 1 ? '행' : `${selectionCounts.rows}개 행`} 아래에 삽입
        </span>
      </button>
      <hr />
      <button
        type="button"
        className="item"
        onClick={() => insertTableColumnAtSelection(false)}
        data-test-id="table-insert-column-before">
        <span className="text">
          {selectionCounts.columns === 1 ? '열' : `${selectionCounts.columns}개 열`} 왼쪽에 삽입
        </span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => insertTableColumnAtSelection(true)}
        data-test-id="table-insert-column-after">
        <span className="text">
          {selectionCounts.columns === 1 ? '열' : `${selectionCounts.columns}개 열`} 오른쪽에 삽입
        </span>
      </button>
      <hr />
      <button
        type="button"
        className="item"
        onClick={() => deleteCellsAtSelection()}
        data-test-id="table-delete-cells">
        <span className="text">셀 삭제 (병합·비우기)</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => deleteTableColumnAtSelection()}
        data-test-id="table-delete-columns">
        <span className="text">열 삭제</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => deleteTableRowAtSelection()}
        data-test-id="table-delete-rows">
        <span className="text">행 삭제</span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => deleteTableAtSelection()}
        data-test-id="table-delete">
        <span className="text">표 삭제</span>
      </button>
      <hr />
      <button
        type="button"
        className="item"
        onClick={() => toggleTableRowIsHeader()}
        data-test-id="table-row-header">
        <span className="text">
          {(tableCellNode.__headerState & TableCellHeaderStates.ROW) ===
          TableCellHeaderStates.ROW
            ? '행 헤더 제거'
            : '행 헤더 추가'}
        </span>
      </button>
      <button
        type="button"
        className="item"
        onClick={() => toggleTableColumnIsHeader()}
        data-test-id="table-column-header">
        <span className="text">
          {(tableCellNode.__headerState & TableCellHeaderStates.COLUMN) ===
          TableCellHeaderStates.COLUMN
            ? '열 헤더 제거'
            : '열 헤더 추가'}
        </span>
      </button>
    </div>,
    document.body,
  );
}

function TableCellActionMenuContainer({ pageCanvasRef, scrollContainerRef, cellMerge }) {
  const [editor] = useLexicalComposerContext();

  const menuButtonRef = useRef(null);
  const menuRootRef = useRef(null);
  const activeTableRef = useRef(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [tableCellNode, setTableMenuCellNode] = useState(null);

  const [colorPickerModal, showColorPickerModal] = useTableMenuModal();

  const checkTableCellOverflow = useCallback(
    (tableCellParentNodeDOM) => {
      const owningTable = tableCellParentNodeDOM.closest('table.pol-lex-table');
      const scrollableContainer = owningTable?.parentElement?.classList?.contains(
        'pol-lex-table-scroll-wrapper',
      )
        ? owningTable.parentElement
        : tableCellParentNodeDOM.closest('.pol-lex-table-scroll-wrapper');
      if (scrollableContainer) {
        const containerRect = scrollableContainer.getBoundingClientRect();
        const cellRect = tableCellParentNodeDOM.getBoundingClientRect();

        // 버튼은 셀 우측 안쪽(4px)에 배치
        const actionButtonRight = cellRect.right - 4;
        const actionButtonLeft = actionButtonRight - 28;

        // Only hide if the action button would overflow the container
        if (
          actionButtonRight > containerRect.right ||
          actionButtonLeft < containerRect.left
        ) {
          return true;
        }
      }
      return false;
    },
    [],
  );

  const $moveMenu = useCallback(() => {
    const menu = menuButtonRef.current;
    const selection = $getSelection();
    const nativeSelection = getDOMSelection(editor._window);
    const activeElement = document.activeElement;
    const portalEl =
      pageCanvasRef?.current || getEditorPortalContainer(editor);
    const rootElement = editor.getRootElement();

    function disable() {
      if (menu) {
        menu.classList.remove('table-cell-action-button-container--active');
        menu.classList.add('table-cell-action-button-container--inactive');
        menu.style.transform = '';
        menu.removeAttribute('data-pol-table-key');
      }
      if (activeTableRef.current) {
        activeTableRef.current.classList.remove(ACTIVE_TABLE_CLASS);
        activeTableRef.current = null;
      }
      setTableMenuCellNode(null);
    }

    if (selection == null || menu == null || !portalEl) {
      return disable();
    }
    let tableObserver = null;
    let tableCellParentNodeDOM = null;
    let tableElement = null;
    let tableNode = null;

    if (
      $isRangeSelection(selection) &&
      rootElement !== null &&
      nativeSelection !== null &&
      rootElement.contains(nativeSelection.anchorNode)
    ) {
      const tableCellNodeFromSelection = $getTableCellNodeFromLexicalNode(
        selection.anchor.getNode(),
      );

      if (tableCellNodeFromSelection == null) {
        return disable();
      }

      tableCellParentNodeDOM = editor.getElementByKey(
        tableCellNodeFromSelection.getKey(),
      );

      if (
        tableCellParentNodeDOM == null ||
        !tableCellNodeFromSelection.isAttached()
      ) {
        return disable();
      }

      if (checkTableCellOverflow(tableCellParentNodeDOM)) {
        return disable();
      }

      const resolvedTableNode = $getTableNodeFromLexicalNodeOrThrow(
        tableCellNodeFromSelection,
      );
      tableNode = resolvedTableNode;
      tableElement = getTableElement(
        resolvedTableNode,
        editor.getElementByKey(resolvedTableNode.getKey()),
      );

      if (tableElement === null) {
        throw new Error(
          'TableActionMenu: Expected to find tableElement in DOM',
        );
      }

      tableObserver = getTableObserverFromTableElement(tableElement);
      setTableMenuCellNode(tableCellNodeFromSelection);
    } else if ($isTableSelection(selection)) {
      const anchorNode = $getTableCellNodeFromLexicalNode(
        selection.anchor.getNode(),
      );
      if (!$isTableCellNode(anchorNode)) {
        throw new Error('TableSelection anchorNode must be a TableCellNode');
      }
      const resolvedTableNode = $getTableNodeFromLexicalNodeOrThrow(anchorNode);
      tableNode = resolvedTableNode;
      tableElement = getTableElement(
        resolvedTableNode,
        editor.getElementByKey(resolvedTableNode.getKey()),
      );
      if (tableElement === null) {
        throw new Error(
          'TableActionMenu: Expected to find tableElement in DOM',
        );
      }
      tableObserver = getTableObserverFromTableElement(tableElement);
      tableCellParentNodeDOM = editor.getElementByKey(anchorNode.getKey());

      if (tableCellParentNodeDOM === null) {
        return disable();
      }

      if (checkTableCellOverflow(tableCellParentNodeDOM)) {
        return disable();
      }

      setTableMenuCellNode(anchorNode);
    } else if (!activeElement) {
      return disable();
    }
    if (tableObserver === null || tableCellParentNodeDOM === null) {
      return disable();
    }
    const enabled = !tableObserver || !tableObserver.isSelecting;
    menu.classList.toggle(
      'table-cell-action-button-container--active',
      enabled,
    );
    menu.classList.toggle(
      'table-cell-action-button-container--inactive',
      !enabled,
    );
    if (enabled) {
      positionTableCellActionMenu(menu, tableCellParentNodeDOM, portalEl);
      if (tableElement instanceof HTMLElement) {
        if (
          activeTableRef.current &&
          activeTableRef.current !== tableElement
        ) {
          activeTableRef.current.classList.remove(ACTIVE_TABLE_CLASS);
        }
        tableElement.classList.add(ACTIVE_TABLE_CLASS);
        activeTableRef.current = tableElement;
        menu.setAttribute('data-pol-table-key', tableNode.getKey());
      }
    } else if (activeTableRef.current) {
      activeTableRef.current.classList.remove(ACTIVE_TABLE_CLASS);
      activeTableRef.current = null;
    }
  }, [editor, pageCanvasRef, checkTableCellOverflow]);

  useEffect(() => {
    let timeoutId = undefined;
    const callback = () => {
      timeoutId = undefined;
      editor.getEditorState().read($moveMenu, {editor});
    };
    const delayedCallback = () => {
      if (isEditorComposing(editor)) {
        return false;
      }
      if (timeoutId === undefined) {
        timeoutId = setTimeout(callback, 0);
      }
      return false;
    };

    const scrollTargets = new Set();
    const bindScroll = (el) => {
      if (!el || scrollTargets.has(el)) return;
      el.addEventListener('scroll', delayedCallback, { passive: true });
      scrollTargets.add(el);
    };

    bindScroll(scrollContainerRef?.current);
    bindScroll(pageCanvasRef?.current?.closest('.pol-lexical-inner'));

    return mergeRegister(
      editor.registerUpdateListener(delayedCallback),
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        delayedCallback,
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerRootListener((rootElement) => {
        if (rootElement) {
          rootElement.addEventListener('pointerup', delayedCallback);
          delayedCallback();
          return () =>
            rootElement.removeEventListener('pointerup', delayedCallback);
        }
      }),
      () => {
        clearTimeout(timeoutId);
        scrollTargets.forEach((el) => {
          el.removeEventListener('scroll', delayedCallback);
        });
        scrollTargets.clear();
      },
    );
  }, [editor, pageCanvasRef, scrollContainerRef, $moveMenu]);

  const prevTableCellDOM = useRef(tableCellNode);

  useEffect(() => {
    if (prevTableCellDOM.current !== tableCellNode) {
      setIsMenuOpen(false);
    }

    prevTableCellDOM.current = tableCellNode;
  }, [prevTableCellDOM, tableCellNode]);

  return (
    <div className="table-cell-action-button-container" ref={menuButtonRef}>
      {tableCellNode != null && (
        <>
          <button
            type="button"
            className="table-cell-action-button chevron-down"
            onClick={e => {
              e.stopPropagation();
              setIsMenuOpen(!isMenuOpen);
            }}
            ref={menuRootRef}>
            <i className="chevron-down" />
          </button>
          {colorPickerModal}
          {isMenuOpen && (
            <TableActionMenu
              contextRef={menuRootRef}
              setIsMenuOpen={setIsMenuOpen}
              onClose={() => setIsMenuOpen(false)}
              tableCellNode={tableCellNode}
              cellMerge={cellMerge}
              showColorPickerModal={showColorPickerModal}
            />
          )}
        </>
      )}
    </div>
  );
}

export default function TableActionMenuPlugin({
  pageCanvasRef,
  scrollContainerRef,
  cellMerge = true,
  canvasAnchorEl = null,
}) {
  const [editor] = useLexicalComposerContext();
  const isEditable = useLexicalEditable();
  const [portalEl, setPortalEl] = useState(null);

  useEffect(() => {
    const syncPortal = () => {
      const next =
        pageCanvasRef?.current ||
        canvasAnchorEl ||
        getEditorPortalContainer(editor);
      setPortalEl((prev) => (prev === next ? prev : next));
    };

    syncPortal();
    const frameId = requestAnimationFrame(syncPortal);

    const removeRootListener = editor.registerRootListener((rootElement) => {
      if (rootElement) {
        syncPortal();
      }
    });

    return () => {
      cancelAnimationFrame(frameId);
      removeRootListener();
    };
  }, [canvasAnchorEl, editor, pageCanvasRef]);

  if (!isEditable || !portalEl) {
    return null;
  }

  return createPortal(
    <TableCellActionMenuContainer
      pageCanvasRef={pageCanvasRef}
      scrollContainerRef={scrollContainerRef}
      cellMerge={cellMerge}
    />,
    portalEl,
  );
}
