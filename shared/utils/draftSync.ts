import type { FamilyTreeDocument } from "../types/family";

/** Compare content rather than object identity because query refetches may rehydrate JSON. */
export function draftHasLocalChanges(
  workingDocument: FamilyTreeDocument | null,
  baselineDocument: FamilyTreeDocument | null,
): boolean {
  if (!workingDocument || !baselineDocument) return false;
  return JSON.stringify(workingDocument) !== JSON.stringify(baselineDocument);
}
