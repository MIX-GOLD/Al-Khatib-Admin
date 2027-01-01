import type { FamilyMember, FamilyTreeDocument } from "./types/family";

export type TreeValidationResult =
  | { ok: true; document: FamilyTreeDocument }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && Array.isArray(value) === false;
}

function spouseIds(member: FamilyMember): string[] {
  const ids = Array.isArray(member.spouseIds) ? member.spouseIds : [];
  return [...new Set([...ids, ...(member.spouseId ? [member.spouseId] : [])])];
}

export function validateFamilyTree(value: unknown): TreeValidationResult {
  if (isRecord(value) === false || isRecord(value.members) === false || isRecord(value.design) === false) {
    return { ok: false, error: "بيانات الشجرة غير مكتملة." };
  }

  const raw = value as unknown as FamilyTreeDocument;
  const members = raw.members;
  const entries = Object.entries(members);

  if (typeof raw.version !== "number" || Number.isInteger(raw.version) === false) {
    return { ok: false, error: "إصدار وثيقة الشجرة غير صالح." };
  }
  if (typeof raw.rootId !== "string" || Object.hasOwn(members, raw.rootId) === false) {
    return { ok: false, error: "الجذر الرئيسي غير موجود." };
  }
  if (entries.length === 0 || entries.length > 1000) {
    return { ok: false, error: "يجب أن تحتوي الشجرة على فرد واحد على الأقل وألا تتجاوز 1000 فرد." };
  }

  const design = raw.design;
  if (
    typeof design.treeTitle !== "string" ||
    typeof design.treeSubtitle !== "string" ||
    typeof design.founderNote !== "string" ||
    ["andalusian", "olive", "gallery", "royal"].includes(design.theme) === false ||
    ["vertical", "horizontal"].includes(design.layoutDirection) === false ||
    ["ornate", "medallion", "minimal"].includes(design.cardStyle) === false ||
    ["curved", "orthogonal"].includes(design.connectorStyle) === false ||
    typeof design.showDates !== "boolean" ||
    typeof design.showTitles !== "boolean" ||
    typeof design.showCities !== "boolean" ||
    typeof design.showOrnateBorder !== "boolean"
  ) {
    return { ok: false, error: "إعدادات عرض الشجرة غير صالحة." };
  }

  for (const [id, rawMember] of entries) {
    if (isRecord(rawMember) === false) {
      return { ok: false, error: "يوجد سجل فرد غير صالح." };
    }
    const member = rawMember as unknown as FamilyMember;
    if (
      member.id !== id ||
      typeof member.name !== "string" ||
      member.name.trim().length < 2 ||
      ["male", "female"].includes(member.gender) === false ||
      (member.parentId !== null && typeof member.parentId !== "string") ||
      Array.isArray(member.childrenIds) === false ||
      member.childrenIds.some((childId) => typeof childId !== "string")
    ) {
      return { ok: false, error: `بيانات الفرد «${id}» غير صالحة.` };
    }

    for (const field of ["title", "birthYear", "deathYear", "city", "bio"] as const) {
      const fieldValue = member[field];
      if (fieldValue !== undefined && typeof fieldValue !== "string") {
        return { ok: false, error: `قيمة «${field}» غير صالحة للفرد «${member.name}».` };
      }
    }
    if (
      (member.birthYear && /^\d{3,4}$/.test(member.birthYear) === false) ||
      (member.deathYear && /^\d{3,4}$/.test(member.deathYear) === false) ||
      (member.birthYear && member.deathYear && Number(member.deathYear) < Number(member.birthYear))
    ) {
      return { ok: false, error: `سنوات الميلاد والوفاة غير صالحة للفرد «${member.name}».` };
    }
    if (member.motherId !== undefined && typeof member.motherId !== "string") {
      return { ok: false, error: `بيانات الأم غير صالحة للفرد «${member.name}».` };
    }
    if (member.spousesSameLevel !== undefined && typeof member.spousesSameLevel !== "boolean") {
      return { ok: false, error: `إعداد الزوج/الزوجة غير صالح للفرد «${member.name}».` };
    }
    if (member.spouseId !== undefined && member.spouseId !== null && typeof member.spouseId !== "string") {
      return { ok: false, error: `رابط الزوج/الزوجة غير صالح للفرد «${member.name}».` };
    }
    if (member.spouseIds !== undefined && (Array.isArray(member.spouseIds) === false || member.spouseIds.some((id) => typeof id !== "string"))) {
      return { ok: false, error: `قائمة الأزواج غير صالحة للفرد «${member.name}».` };
    }
  }

  for (const [id, member] of Object.entries(members)) {
    if (member.parentId !== null) {
      const parent = members[member.parentId];
      if (parent === undefined || parent.childrenIds.includes(id) === false) {
        return { ok: false, error: `رابط الوالد غير متطابق للفرد «${member.name}».` };
      }
    }
    for (const childId of member.childrenIds) {
      const child = members[childId];
      if (child === undefined || child.parentId !== id) {
        return { ok: false, error: `رابط الابن/الابنة غير متطابق للفرد «${member.name}».` };
      }
    }
    for (const spouseId of spouseIds(member)) {
      const spouse = members[spouseId];
      if (spouse === undefined || spouseIds(spouse).includes(id) === false) {
        return { ok: false, error: `رابط الزوج/الزوجة غير متطابق للفرد «${member.name}».` };
      }
    }
    if (member.motherId && members[member.motherId] === undefined) {
      return { ok: false, error: `بيانات الأم تشير إلى فرد غير موجود للفرد «${member.name}».` };
    }
  }

  if (members[raw.rootId].parentId !== null) {
    return { ok: false, error: "يجب أن يكون الجذر الرئيسي بلا والد." };
  }

  for (const id of Object.keys(members)) {
    const visited = new Set<string>();
    let current: FamilyMember | undefined = members[id];
    while (current?.parentId) {
      if (visited.has(current.id)) {
        return { ok: false, error: `يوجد تسلسل نسب دائري قرب «${current.name}».` };
      }
      visited.add(current.id);
      current = members[current.parentId];
    }
  }

  const reachable = new Set<string>([raw.rootId]);
  const queue = [raw.rootId];
  for (let index = 0; index < queue.length; index += 1) {
    const member = members[queue[index]];
    const neighbors = [
      ...member.childrenIds,
      ...spouseIds(member),
      ...(member.parentId ? [member.parentId] : []),
      ...(member.motherId ? [member.motherId] : []),
    ];
    for (const neighborId of neighbors) {
      if (reachable.has(neighborId)) continue;
      reachable.add(neighborId);
      queue.push(neighborId);
    }
  }
  const disconnectedMember = entries.find(([id]) => !reachable.has(id))?.[1];
  if (disconnectedMember) {
    return { ok: false, error: `الفرد «${disconnectedMember.name}» غير متصل بجذر الشجرة.` };
  }

  return { ok: true, document: raw };
}
