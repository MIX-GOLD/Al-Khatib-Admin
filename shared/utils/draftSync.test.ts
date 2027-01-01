import { describe, expect, it } from "vitest";
import { SEED_FAMILY_TREE } from "../data/seedFamily";
import { draftHasLocalChanges } from "./draftSync";

describe("draft refetch synchronization", () => {
  it("treats structurally identical query data as clean even when object identity differs", () => {
    expect(draftHasLocalChanges(structuredClone(SEED_FAMILY_TREE), SEED_FAMILY_TREE)).toBe(false);
  });

  it("preserves locally edited content as dirty against its base snapshot", () => {
    const working = structuredClone(SEED_FAMILY_TREE);
    working.design.treeTitle = "عنوان محلي غير محفوظ";
    expect(draftHasLocalChanges(working, SEED_FAMILY_TREE)).toBe(true);
  });
});
