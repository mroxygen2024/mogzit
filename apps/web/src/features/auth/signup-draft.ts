import type { RegisterInput } from '@mogzit/contracts';

// Memory only: survives moving between screens, never written to web storage (SRS 9.3).
let draft: Partial<RegisterInput> = {};

export const loadDraft = () => draft;

export function saveDraft(next: Partial<RegisterInput>) {
  draft = next;
}
