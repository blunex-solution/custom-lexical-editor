import { createContext, useContext } from 'react';

/** @typedef {Record<string, unknown>} TemplateAutoFieldContextValue */

export const TemplateAutoFieldContext = createContext(
  /** @type {TemplateAutoFieldContextValue} */ ({}),
);

export function usePolTemplateAutoFieldContext() {
  return useContext(TemplateAutoFieldContext);
}
