# @blunex/custom-lexical-editor

전자결재용 Lexical 리치 텍스트 에디터입니다.

## 설치

```bash
npm install @blunex/custom-lexical-editor
```

peer 의존성도 함께 설치하세요 (`react`, `react-dom`, `lexical`, `@lexical/*`, `@excalidraw/excalidraw`).

## 사용

```jsx
import {
  EapprovalLexicalEditor,
  DEFAULT_POLICY_DOCUMENT_HTML,
} from '@blunex/custom-lexical-editor';
import '@blunex/custom-lexical-editor/style.css';

export function Example() {
  return (
    <EapprovalLexicalEditor
      htmlValue={DEFAULT_POLICY_DOCUMENT_HTML}
      editorMode="design"
      onHtmlChange={(html) => console.log(html)}
    />
  );
}
```

## 주요 export

- `EapprovalLexicalEditor` / `LexicalEditor` / `HtmlPreviewCanvas`
- `createEditorConfig`, `EDITOR_NAMESPACE`, `EDITOR_NODES`, `EDITOR_THEME`
- Context 훅 (`usePolEditorMode`, `usePolDraftMode`, …)
- 결재선·필드 레이아웃 상수, FormInsert 헬퍼

## 로컬 개발 / 배포

```bash
cd packages/custom-lexical-editor
npm install
npm run build
npm publish --access public
```

패키지 페이지: https://www.npmjs.com/package/@blunex/custom-lexical-editor
# custom-lexical-editor
