import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { SEED_FAMILY_TREE } from "../shared/data/seedFamily";
import { familyTreeState } from "../drizzle/schema";
import { closeDbForTests, getDb } from "./db";
import {
  FAMILY_TREE_ID,
  getPublishedFamilyTree,
  initializeFamilyTree,
  publishFamilyTreeDraft,
  saveFamilyTreeDraft,
} from "./familyTreeDb";

const isolated = process.env.MANUS_WEBDEV_TEST_ACTIVE === "1";

describe.skipIf(!isolated)("family tree persistence (isolated database only)", () => {
  async function clearTreeRow() {
    const db = await getDb();
    if (!db) throw new Error("Isolated database is unavailable");
    await db.delete(familyTreeState).where(eq(familyTreeState.treeId, FAMILY_TREE_ID)).execute();
  }

  beforeEach(clearTreeRow);
  afterAll(async () => {
    await clearTreeRow();
    await closeDbForTests();
  });

  it("initializes the existing tree once and never replaces later edits", async () => {
    const first = await initializeFamilyTree("isolated-test-owner");
    expect(first.created).toBe(true);
    expect(Object.keys(first.state.draftData.members)).toHaveLength(129);

    const edited = structuredClone(first.state.draftData);
    edited.members[edited.rootId]!.title = "اختبار مسودة محفوظة";
    const saved = await saveFamilyTreeDraft(edited, first.state.draftVersion, "isolated-test-owner");
    expect(saved?.draftData.members[saved.draftData.rootId]?.title).toBe("اختبار مسودة محفوظة");

    const second = await initializeFamilyTree("another-owner");
    expect(second.created).toBe(false);
    expect(second.state.draftData.members[second.state.draftData.rootId]?.title).toBe("اختبار مسودة محفوظة");
  });

  it("uses optimistic versions and publishes the saved draft without exposing it early", async () => {
    const initialized = await initializeFamilyTree("isolated-test-owner");
    const memberId = initialized.state.draftData.rootId;
    const originalName = initialized.state.publishedData.members[memberId]!.name;
    const draft = structuredClone(initialized.state.draftData);
    draft.members[memberId]!.name = `${originalName} (مسودة)`;

    const saved = await saveFamilyTreeDraft(draft, initialized.state.draftVersion, "isolated-test-owner");
    expect(saved?.draftVersion).toBe(2);
    expect(saved?.publishedVersion).toBe(1);
    expect(saved?.draftData.members[memberId]?.name).toBe(`${originalName} (مسودة)`);
    expect(saved?.publishedData.members[memberId]?.name).toBe(originalName);

    const staleSave = await saveFamilyTreeDraft(draft, initialized.state.draftVersion, "isolated-test-owner");
    expect(staleSave).toBeNull();

    const published = await publishFamilyTreeDraft(2);
    expect(published?.publishedVersion).toBe(2);
    expect(published?.publishedData.members[memberId]?.name).toBe(`${originalName} (مسودة)`);
    expect(await publishFamilyTreeDraft(1)).toBeNull();

    const publicSnapshot = await getPublishedFamilyTree();
    expect(publicSnapshot?.document.members[memberId]?.name).toBe(`${originalName} (مسودة)`);
    expect(publicSnapshot?.version).toBe(2);
    expect(publicSnapshot?.publishedAt).toBeInstanceOf(Date);
    expect(SEED_FAMILY_TREE.members[memberId]?.name).toBe(originalName);
  });
});
