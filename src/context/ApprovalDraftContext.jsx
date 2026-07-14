import { createContext, useContext } from 'react';

const EMPTY_STEPS = [];
const EMPTY_VALUES = {};

export const ApprovalDraftContext = createContext({
  approvalSteps: EMPTY_STEPS,
  templateValues: EMPTY_VALUES,
  onTemplateValueChange: null,
});

export function usePolApprovalDraftSteps() {
  return useContext(ApprovalDraftContext).approvalSteps;
}

export function usePolApprovalDraftValues() {
  return useContext(ApprovalDraftContext).templateValues;
}

export function usePolApprovalDraftValueChange() {
  return useContext(ApprovalDraftContext).onTemplateValueChange;
}
