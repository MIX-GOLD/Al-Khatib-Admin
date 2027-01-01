import { describe, expect, it } from "vitest";
import { SEED_FAMILY_TREE } from "./data/seedFamily";
import { addChildMember, addSpouseMember, deleteMemberSafely, getMemberSpouseIds, moveMemberToParent } from "./utils/familyActions";
import { validateFamilyTree } from "./familyValidation";

describe("family tree document validation", () => {
  it("accepts the full existing Al-Khatib tree", () => {
    const result = validateFamilyTree(SEED_FAMILY_TREE);
    expect(result.ok).toBe(true);
    expect(Object.keys(SEED_FAMILY_TREE.members)).toHaveLength(129);
  });

  it("rejects missing parent-child links and unknown spouse references", () => {
    const broken = structuredClone(SEED_FAMILY_TREE);
    broken.members.m_almuneer.childrenIds = [];
    expect(validateFamilyTree(broken)).toMatchObject({ ok: false });

    const brokenSpouse = structuredClone(SEED_FAMILY_TREE);
    brokenSpouse.members.m_mousa.spouseIds = ["missing-spouse"];
    expect(validateFamilyTree(brokenSpouse)).toMatchObject({ ok: false });
  });

  it("keeps the current tree valid when adding children and spouses", () => {
    const child = addChildMember(SEED_FAMILY_TREE, "m_almuneer", {
      name: "اختبار عضو جديد",
      gender: "male",
      birthYear: "2000",
    });
    expect(child.ok).toBe(true);
    expect(validateFamilyTree(child.doc).ok).toBe(true);

    const spouse = addSpouseMember(SEED_FAMILY_TREE, "m_almuneer", {
      name: "اختبار زوجة",
      gender: "female",
    });
    expect(spouse.ok).toBe(true);
    expect(validateFamilyTree(spouse.doc).ok).toBe(true);
  });

  it("prevents deleting the founder and validates a safe subtree deletion", () => {
    expect(deleteMemberSafely(SEED_FAMILY_TREE, SEED_FAMILY_TREE.rootId).ok).toBe(false);
    const deleted = deleteMemberSafely(SEED_FAMILY_TREE, "m_bassem_ahmed");
    expect(deleted.ok).toBe(true);
    expect(validateFamilyTree(deleted.doc).ok).toBe(true);
  });

  it("unlinks surviving spouses when deleting a branch that crosses another branch", () => {
    const deleted = deleteMemberSafely(SEED_FAMILY_TREE, "m_sayed");
    expect(deleted.ok).toBe(true);
    expect(deleted.doc.members.m_sayed_hend).toBeUndefined();
    expect(getMemberSpouseIds(deleted.doc.members.m_almuneer_tariq)).not.toContain("m_sayed_hend");
    expect(validateFamilyTree(deleted.doc).ok).toBe(true);
  });

  it("requires an unparented root and rejects members disconnected from it", () => {
    const parentedRoot = structuredClone(SEED_FAMILY_TREE);
    const rootId = parentedRoot.rootId;
    parentedRoot.members.m_test_root_parent = {
      id: "m_test_root_parent",
      name: "والد الجذر",
      gender: "male",
      parentId: null,
      spouseId: null,
      childrenIds: [rootId],
    };
    parentedRoot.members[rootId].parentId = "m_test_root_parent";
    expect(validateFamilyTree(parentedRoot)).toMatchObject({ ok: false, error: "يجب أن يكون الجذر الرئيسي بلا والد." });

    const disconnected = structuredClone(SEED_FAMILY_TREE);
    disconnected.members.m_unlinked = {
      id: "m_unlinked",
      name: "فرد منفصل",
      gender: "male",
      parentId: null,
      spouseId: null,
      childrenIds: [],
    };
    expect(validateFamilyTree(disconnected)).toMatchObject({ ok: false, error: "الفرد «فرد منفصل» غير متصل بجذر الشجرة." });
  });

  it("moves members without breaking links and blocks ancestry cycles", () => {
    const moved = moveMemberToParent(SEED_FAMILY_TREE, "m_bassem_ahmed", "m_sabry_moataz");
    expect(moved.ok).toBe(true);
    expect(moved.doc.members.m_bassem_ahmed.parentId).toBe("m_sabry_moataz");
    expect(validateFamilyTree(moved.doc).ok).toBe(true);

    const cyclic = moveMemberToParent(SEED_FAMILY_TREE, "m_almuneer", "m_bassem_ahmed");
    expect(cyclic.ok).toBe(false);
  });
});
