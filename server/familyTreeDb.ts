import { and, eq, sql } from "drizzle-orm";
import type { FamilyTreeDocument } from "@shared/types/family";
import { SEED_FAMILY_TREE } from "@shared/data/seedFamily";
import { validateFamilyTree } from "@shared/familyValidation";
import { familyTreeState, type FamilyTreeState } from "../drizzle/schema";
import { getDb } from "./db";

export const FAMILY_TREE_ID = "al-khatib";

function affectedRows(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  const count = (header as { affectedRows?: unknown } | null)?.affectedRows;
  return typeof count === "number" ? count : 0;
}

function isDuplicateEntry(error: unknown): boolean {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const candidate = current as { code?: unknown; errno?: unknown; cause?: unknown };
    if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062) return true;
    current = candidate.cause;
  }
  return false;
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("DATABASE_UNAVAILABLE");
  return db;
}

export async function getFamilyTreeState(): Promise<FamilyTreeState | null> {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(familyTreeState)
    .where(eq(familyTreeState.treeId, FAMILY_TREE_ID))
    .limit(1);
  return rows[0] ?? null;
}

/** Initializes only an empty project row; it never replaces a user-edited tree. */
export async function initializeFamilyTree(openId: string): Promise<{
  created: boolean;
  state: FamilyTreeState;
}> {
  const db = await requireDb();
  let created = false;
  try {
    await db.insert(familyTreeState).values({
      treeId: FAMILY_TREE_ID,
      draftData: SEED_FAMILY_TREE,
      publishedData: SEED_FAMILY_TREE,
      draftVersion: 1,
      publishedVersion: 1,
      updatedBy: openId,
    }).execute();
    created = true;
  } catch (error) {
    if (isDuplicateEntry(error) === false) throw error;
  }

  const state = await getFamilyTreeState();
  if (!state) throw new Error("FAMILY_TREE_INITIALIZATION_FAILED");
  return { created, state };
}

export async function saveFamilyTreeDraft(
  document: FamilyTreeDocument,
  expectedVersion: number,
  openId: string,
): Promise<FamilyTreeState | null> {
  const validation = validateFamilyTree(document);
  if (validation.ok === false) throw new Error(validation.error);

  const db = await requireDb();
  const result = await db.update(familyTreeState).set({
    draftData: validation.document,
    draftVersion: sql`${familyTreeState.draftVersion} + 1`,
    updatedBy: openId,
  }).where(and(
    eq(familyTreeState.treeId, FAMILY_TREE_ID),
    eq(familyTreeState.draftVersion, expectedVersion),
  )).execute();

  if (affectedRows(result) !== 1) return null;
  return getFamilyTreeState();
}

export async function publishFamilyTreeDraft(
  expectedVersion: number,
): Promise<FamilyTreeState | null> {
  const db = await requireDb();
  const result = await db.update(familyTreeState).set({
    publishedData: sql<FamilyTreeDocument>`${familyTreeState.draftData}`,
    publishedVersion: sql`${familyTreeState.publishedVersion} + 1`,
    publishedAt: new Date(),
  }).where(and(
    eq(familyTreeState.treeId, FAMILY_TREE_ID),
    eq(familyTreeState.draftVersion, expectedVersion),
  )).execute();

  if (affectedRows(result) !== 1) return null;
  return getFamilyTreeState();
}

export async function getPublishedFamilyTree(): Promise<{
  document: FamilyTreeDocument;
  version: number;
  publishedAt: Date;
} | null> {
  const state = await getFamilyTreeState();
  if (!state) return null;
  return {
    document: state.publishedData,
    version: state.publishedVersion,
    publishedAt: state.publishedAt,
  };
}
