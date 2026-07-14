/**
 * 전자결재 공용 Lexical 에디터 (PolBasic01 래퍼)
 *
 * @param {object} props
 * @param {string} [props.htmlValue] — 초기 HTML
 * @param {(html: string) => void} [props.onHtmlChange]
 * @param {boolean} [props.disabled] — 조회 전용
/**
 * @param {import('react').MutableRefObject} [props.editorRef] — { insertHtml, setHtml, getHtml, insertTable, insertTemplateCheckboxField, insertTemplateInputField, focus }
 * @param {string} [props.composerKey] — 리마운트 키
 * @param {'design' | 'draft'} [props.editorMode] — design: 관리자 편집 / draft: 기안 작성
 * @param {(values: Record<string, unknown>) => void} [props.onTemplateValuesChange]
 * @param {Array<{id?: string, title?: string, name?: string}>} [props.approvalSteps]
 */
export { default } from './LexicalEditor';
