import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const external = [
  'react',
  'react-dom',
  'react/jsx-runtime',
  'react-dom/client',
  'lexical',
  /^@lexical\//,
  '@excalidraw/excalidraw',
];

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.js'),
      name: 'CustomLexicalEditor',
      formats: ['es', 'cjs'],
      fileName: (format) =>
        format === 'es'
          ? 'custom-lexical-editor.js'
          : 'custom-lexical-editor.cjs',
    },
    rollupOptions: {
      external,
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'custom-lexical-editor.[ext]',
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          lexical: 'Lexical',
        },
      },
    },
    cssCodeSplit: false,
    sourcemap: true,
    emptyOutDir: true,
  },
});
