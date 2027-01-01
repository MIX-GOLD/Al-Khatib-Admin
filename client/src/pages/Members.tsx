import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { ArrowRight, LoaderCircle, Plus, Save, Search, UserPlus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import type { FamilyMember, FamilyTreeDocument, Gender } from "@shared/types/family";
import {
  addChildMember,
  addRootParentMember,
  addSpouseMember,
  collectSubtreeIds,
  deleteMemberSafely,
  getGenerationArabicLabel,
  getMemberGenerationMap,
  getMemberSpouseIds,
  moveMemberToParent,
  type MemberInput,
  updateMemberDetails,
} from "@shared/utils/familyActions";
import { validateFamilyTree } from "@shared/familyValidation";
import { toast } from "sonner";
import { draftHasLocalChanges } from "@shared/utils/draftSync";

type EditorMode =
  | { kind: "edit"; memberId: string }
  | { kind: "child"; relatedId: string }
  | { kind: "spouse"; relatedId: string }
  | { kind: "ancestor" };

function dateText(member: FamilyMember): string {
  const birth = member.birthYear || "؟";
  const death = member.deathYear || (member.birthYear ? "حي" : "—");
  return `${birth} – ${death}`;
}

function MemberDialog({
  document,
  mode,
  onClose,
  onApply,
}: {
  document: FamilyTreeDocument;
  mode: EditorMode;
  onClose: () => void;
  onApply: (next: FamilyTreeDocument) => void;
}) {
  const existing = mode.kind === "edit" ? document.members[mode.memberId] : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [gender, setGender] = useState<Gender>(existing?.gender ?? (mode.kind === "spouse" && document.members[mode.relatedId]?.gender === "male" ? "female" : "male"));
  const [title, setTitle] = useState(existing?.title ?? "");
  const [birthYear, setBirthYear] = useState(existing?.birthYear ?? "");
  const [deathYear, setDeathYear] = useState(existing?.deathYear ?? "");
  const [city, setCity] = useState(existing?.city ?? "");
  const [bio, setBio] = useState(existing?.bio ?? "");
  const [parentId, setParentId] = useState(existing?.parentId ?? "");
  const [relatedId, setRelatedId] = useState(mode.kind === "child" || mode.kind === "spouse" ? mode.relatedId : document.rootId);
  const [formError, setFormError] = useState("");
  const generationMap = getMemberGenerationMap(document);
  const excluded = existing ? new Set(collectSubtreeIds(document, existing.id)) : new Set<string>();
  const parentOptions = Object.values(document.members)
    .filter((candidate) => candidate.id !== existing?.id && excluded.has(candidate.id) === false)
    .sort((a, b) => a.name.localeCompare(b.name, "ar"));

  const titleText = mode.kind === "edit"
    ? "تعديل بيانات الفرد"
    : mode.kind === "child"
      ? "إضافة ابن أو ابنة"
      : mode.kind === "spouse"
        ? "إضافة زوج أو زوجة"
        : "إضافة أصل أعلى للشجرة";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const input: MemberInput = { name, gender, title, birthYear, deathYear, city, bio };
    let next: FamilyTreeDocument;

    if (mode.kind === "edit" && existing) {
      const updated = updateMemberDetails(document, existing.id, input);
      if (updated.ok === false) return setFormError(updated.error || "تعذر تحديث الفرد.");
      next = updated.doc;
      if (existing.id !== document.rootId && parentId && parentId !== existing.parentId) {
        const moved = moveMemberToParent(next, existing.id, parentId);
        if (moved.ok === false) return setFormError(moved.error || "تعذر تحديث صلة القرابة.");
        next = moved.doc;
      }
    } else if (mode.kind === "child") {
      const added = addChildMember(document, relatedId, input);
      if (added.ok === false) return setFormError(added.error || "تعذر إضافة الفرد.");
      next = added.doc;
    } else if (mode.kind === "spouse") {
      const added = addSpouseMember(document, relatedId, input);
      if (added.ok === false) return setFormError(added.error || "تعذر إضافة الزوج أو الزوجة.");
      next = added.doc;
    } else {
      const added = addRootParentMember(document, input);
      if (added.ok === false) return setFormError(added.error || "تعذر إضافة الأصل.");
      next = added.doc;
    }

    const validation = validateFamilyTree(next);
    if (validation.ok === false) return setFormError(validation.error);
    onApply(next);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/45 p-3 sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="member-dialog-title" className="my-auto max-h-[95vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#e6dcc9] bg-[#fffdf9] p-5 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-bold text-[#8a6129]">بيانات شجرة آل الخطيب</p><h2 id="member-dialog-title" className="mt-1 font-heritage text-2xl font-bold">{titleText}</h2></div>
          <button onClick={onClose} type="button" aria-label="إغلاق" className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"><X size={19} /></button>
        </div>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium">الاسم الكامل
              <input required minLength={2} value={name} onChange={(event) => setName(event.target.value)} className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm outline-none focus:border-[#9d7b4a]" autoFocus />
            </label>
            <label className="space-y-1.5 text-sm font-medium">النوع
              <select value={gender} onChange={(event) => setGender(event.target.value as Gender)} className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm">
                <option value="male">ذكر</option><option value="female">أنثى</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm font-medium">اللقب أو الصفة
              <input value={title} onChange={(event) => setTitle(event.target.value)} className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm" />
            </label>
            <label className="space-y-1.5 text-sm font-medium">سنة الميلاد
              <input inputMode="numeric" maxLength={4} value={birthYear} onChange={(event) => setBirthYear(event.target.value)} placeholder="مثال: 1985" className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm tabular-nums" />
            </label>
            <label className="space-y-1.5 text-sm font-medium">سنة الوفاة
              <input inputMode="numeric" maxLength={4} value={deathYear} onChange={(event) => setDeathYear(event.target.value)} placeholder="اتركها فارغة للأحياء" className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm tabular-nums" />
            </label>
            <label className="space-y-1.5 text-sm font-medium">المدينة
              <input value={city} onChange={(event) => setCity(event.target.value)} className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm" />
            </label>
          </div>

          {mode.kind === "edit" && existing && existing.id !== document.rootId && (
            <label className="block space-y-1.5 text-sm font-medium">الوالد أو الوالدة في الشجرة
              <select value={parentId} onChange={(event) => setParentId(event.target.value)} className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm">
                {existing.parentId === null && <option value="">لا يوجد — زوج/زوجة أو فرد مستقل</option>}
                {parentOptions.map((person) => <option key={person.id} value={person.id}>{person.name} · {getGenerationArabicLabel(generationMap[person.id] || 1)}</option>)}
              </select>
            </label>
          )}

          {(mode.kind === "child" || mode.kind === "spouse") && (
            <label className="block space-y-1.5 text-sm font-medium">{mode.kind === "child" ? "والد أو والدة الابن/الابنة" : "الفرد المرتبط"}
              <select value={relatedId} onChange={(event) => setRelatedId(event.target.value)} className="h-11 w-full rounded-xl border border-[#ddd3c2] bg-white px-3 text-sm">
                {Object.values(document.members).sort((a, b) => a.name.localeCompare(b.name, "ar")).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
          )}

          <label className="block space-y-1.5 text-sm font-medium">نبذة
            <textarea rows={3} value={bio} onChange={(event) => setBio(event.target.value)} className="w-full resize-y rounded-xl border border-[#ddd3c2] bg-white p-3 text-sm leading-6" />
          </label>
          {formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-[#eee7dc] pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose}>إلغاء</Button>
            <Button type="submit" className="bg-[#1e4d3b] hover:bg-[#173d2f]">{mode.kind === "edit" ? "حفظ التعديل محليًا" : "إضافة إلى المسودة"}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function Members() {
  const utils = trpc.useUtils();
  const stateQuery = trpc.familyTree.getState.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const saveMutation = trpc.familyTree.saveDraft.useMutation();
  const [workingDocument, setWorkingDocument] = useState<FamilyTreeDocument | null>(null);
  const [baseDocument, setBaseDocument] = useState<FamilyTreeDocument | null>(null);
  const [baseDraftVersion, setBaseDraftVersion] = useState<number | null>(null);
  const [mode, setMode] = useState<EditorMode | null>(null);
  const [search, setSearch] = useState("");
  const [generationFilter, setGenerationFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");

  const document = workingDocument;
  const serverState = stateQuery.data;
  const dirty = draftHasLocalChanges(document, baseDocument);
  const staleDraft = Boolean(dirty && serverState && baseDraftVersion !== null && serverState.draftVersion !== baseDraftVersion);

  useEffect(() => {
    if (stateQuery.data === undefined) return;
    if (draftHasLocalChanges(workingDocument, baseDocument)) return;
    if (stateQuery.data) {
      setWorkingDocument(stateQuery.data.draftData);
      setBaseDocument(stateQuery.data.draftData);
      setBaseDraftVersion(stateQuery.data.draftVersion);
    } else {
      setWorkingDocument(null);
      setBaseDocument(null);
      setBaseDraftVersion(null);
    }
  }, [stateQuery.data, workingDocument, baseDocument]);

  const generations = useMemo(() => document ? getMemberGenerationMap(document) : {}, [document]);
  const memberList = useMemo(() => {
    if (!document) return [];
    const normalized = search.trim().toLocaleLowerCase("ar");
    return Object.values(document.members)
      .filter((member) => {
        const matchesSearch = normalized.length === 0 || [member.name, member.title || "", member.city || "", member.bio || ""].some((value) => value.toLocaleLowerCase("ar").includes(normalized));
        const matchesGeneration = generationFilter === "all" || String(generations[member.id] || "0") === generationFilter;
        const matchesGender = genderFilter === "all" || member.gender === genderFilter;
        return matchesSearch && matchesGeneration && matchesGender;
      })
      .sort((a, b) => (generations[a.id] || 99) - (generations[b.id] || 99) || a.name.localeCompare(b.name, "ar"));
  }, [document, genderFilter, generationFilter, generations, search]);
  const generationCount = Math.max(0, ...Object.values(generations));

  async function saveDraft() {
    if (!document || !serverState || !dirty || staleDraft || baseDraftVersion === null) return;
    const validation = validateFamilyTree(document);
    if (validation.ok === false) {
      toast.error(validation.error);
      return;
    }
    try {
      const submittedDocument = validation.document;
      const saved = await saveMutation.mutateAsync({ expectedVersion: baseDraftVersion, document: submittedDocument });
      setWorkingDocument((current) => current === submittedDocument ? saved.draftData : current);
      setBaseDocument(saved.draftData);
      setBaseDraftVersion(saved.draftVersion);
      await utils.familyTree.getState.invalidate();
      toast.success("حُفظت التعديلات كمسودة. انشرها من صفحة النظرة العامة لإظهارها للعامة.");
    } catch (error) {
      const conflict = error instanceof Error && error.message.includes("تغيرت المسودة");
      if (conflict) await utils.familyTree.getState.invalidate();
      toast.error(conflict ? "تغيرت المسودة في جلسة أخرى؛ احتفظنا بتعديلاتك. حمّل أحدث مسودة أو انسخ التعديلات قبل الاستبدال." : "تعذر حفظ المسودة.");
    }
  }

  async function discardLocalDraft() {
    const result = await stateQuery.refetch();
    if (result.error) {
      toast.error("تعذر تحميل أحدث مسودة؛ بقيت تعديلاتك المحلية كما هي.");
      return;
    }
    const latest = result.data;
    setWorkingDocument(latest?.draftData ?? null);
    setBaseDocument(latest?.draftData ?? null);
    setBaseDraftVersion(latest?.draftVersion ?? null);
    toast.success(latest ? "تم تحميل أحدث نسخة محفوظة للمسودة." : "لم تُهيأ الشجرة بعد.");
  }

  function applyChange(next: FamilyTreeDocument) {
    setWorkingDocument(next);
    setMode(null);
    toast.success("تم التعديل في المسودة المحلية. احفظها لإرسالها إلى قاعدة البيانات.");
  }

  function deleteMember(member: FamilyMember) {
    if (!document) return;
    const affected = collectSubtreeIds(document, member.id);
    if (!window.confirm(`سيُحذف «${member.name}» وكل فرعه المرتبط (حتى ${affected.length} سجلًا). لا يمكن حذف الجد المؤسس. هل تريد المتابعة؟`)) return;
    const result = deleteMemberSafely(document, member.id);
    if (result.ok === false) return toast.error(result.error || "تعذر حذف الفرد.");
    const validation = validateFamilyTree(result.doc);
    if (validation.ok === false) return toast.error(validation.error);
    setWorkingDocument(result.doc);
    toast.success("حُذف الفرد من المسودة المحلية. احفظ التعديلات لتثبيتها.");
  }

  if (stateQuery.isLoading) return <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-stone-500"><LoaderCircle className="animate-spin" size={18} />جارٍ تحميل سجلات الأفراد…</div>;
  if (stateQuery.error) return <section className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-800">تعذر تحميل أفراد الشجرة. تحقق من الاتصال ثم أعد تحميل الصفحة.</section>;
  if (!serverState || !document) return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-[#e7dcc7] bg-[#fffdf9] p-8 text-center">
      <Users className="mx-auto text-[#8a6129]" size={32} />
      <h1 className="mt-4 font-heritage text-2xl font-bold">لم تُهيأ الشجرة بعد</h1>
      <p className="mt-2 text-sm leading-6 text-stone-600">استورد بيانات الموقع الحالي أولًا من صفحة النظرة العامة.</p>
      <Link href="/"><Button className="mt-5 bg-[#1e4d3b] hover:bg-[#173d2f]">العودة إلى النظرة العامة<ArrowRight className="mr-2 h-4 w-4" /></Button></Link>
    </section>
  );

  const allGenerations = Array.from({ length: generationCount }, (_, index) => index + 1);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {mode && <MemberDialog key={`${mode.kind}:${"memberId" in mode ? mode.memberId : "relatedId" in mode ? mode.relatedId : "ancestor"}`} document={document} mode={mode} onClose={() => setMode(null)} onApply={applyChange} />}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-[#1e4d3b]"><ArrowRight size={14} />نظرة عامة</Link>
          <h1 className="mt-2 font-heritage text-3xl font-bold">أفراد الشجرة</h1>
          <p className="mt-2 text-sm text-stone-600">{Object.keys(document.members).toLocaleString("ar-EG")} سجلًا · {generationCount.toLocaleString("ar-EG")} أجيال · {staleDraft ? "وصلت نسخة أحدث؛ تعديلاتك المحلية محفوظة مؤقتًا" : dirty ? "تغييرات لم تُحفظ بعد" : `مسودة محفوظة رقم ${serverState.draftVersion}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setMode({ kind: "ancestor" })} className="border-[#ded3c1]"><Plus className="ml-2 h-4 w-4" />إضافة أصل</Button>
          <Button variant="outline" onClick={() => setMode({ kind: "spouse", relatedId: document.rootId })} className="border-[#ded3c1]"><UserPlus className="ml-2 h-4 w-4" />إضافة زوج/زوجة</Button>
          <Button onClick={() => setMode({ kind: "child", relatedId: document.rootId })} className="bg-[#1e4d3b] hover:bg-[#173d2f]"><Plus className="ml-2 h-4 w-4" />إضافة ابن/ابنة</Button>
        </div>
      </div>

      <section className="rounded-2xl border border-[#e8dfd0] bg-[#fffdf9] p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative min-w-0 flex-1">
            <Search size={17} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالاسم أو اللقب أو المدينة…" aria-label="البحث في أفراد الشجرة" className="h-11 w-full rounded-xl border border-[#e4dccd] bg-white pr-10 pl-3 text-sm outline-none focus:border-[#9d7b4a]" />
          </label>
          <select value={generationFilter} onChange={(event) => setGenerationFilter(event.target.value)} aria-label="تصفية حسب الجيل" className="h-11 rounded-xl border border-[#e4dccd] bg-white px-3 text-sm text-stone-700">
            <option value="all">كل الأجيال</option>{allGenerations.map((generation) => <option key={generation} value={String(generation)}>{getGenerationArabicLabel(generation)}</option>)}
          </select>
          <select value={genderFilter} onChange={(event) => setGenderFilter(event.target.value)} aria-label="تصفية حسب النوع" className="h-11 rounded-xl border border-[#e4dccd] bg-white px-3 text-sm text-stone-700">
            <option value="all">الجميع</option><option value="male">الذكور</option><option value="female">الإناث</option>
          </select>
          <span className="text-xs text-stone-500">النتائج: {memberList.length.toLocaleString("ar-EG")}</span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#eee7dc]">
          <table className="w-full min-w-[780px] border-collapse text-right text-sm">
            <thead><tr className="bg-[#f6f1e8] text-xs text-stone-600"><th className="px-4 py-3 font-semibold">الفرد</th><th className="px-4 py-3 font-semibold">الجيل</th><th className="px-4 py-3 font-semibold">الوالد/الوالدة</th><th className="px-4 py-3 font-semibold">العمر المسجل</th><th className="px-4 py-3 font-semibold">الأزواج</th><th className="px-4 py-3 font-semibold">إجراءات</th></tr></thead>
            <tbody>
              {memberList.map((member) => {
                const parent = member.parentId ? document.members[member.parentId] : undefined;
                const spouses = getMemberSpouseIds(member).map((id) => document.members[id]?.name).filter(Boolean);
                const root = member.id === document.rootId;
                return <tr key={member.id} className="border-t border-[#eee7dc] hover:bg-[#fbf8f2]">
                  <td className="px-4 py-3"><div className="flex items-center gap-3"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${member.gender === "male" ? "bg-[#e8efe8] text-[#1e4d3b]" : "bg-[#f4e6e0] text-[#8c3b2b]"}`}>{member.name.slice(0, 1)}</span><div><p className="font-semibold">{member.name}{root && <span className="mr-2 rounded-full bg-[#f2e8d5] px-2 py-0.5 text-[10px] text-[#76521e]">الجذر</span>}</p><p className="mt-0.5 text-xs text-stone-500">{member.title || member.city || (member.gender === "male" ? "ذكر" : "أنثى")}</p></div></div></td>
                  <td className="px-4 py-3 text-xs text-stone-600">{getGenerationArabicLabel(generations[member.id] || 1)}</td>
                  <td className="px-4 py-3 text-xs text-stone-600">{parent?.name || (root ? "— مؤسس الشجرة —" : "—")}</td>
                  <td className="px-4 py-3 text-xs tabular-nums text-stone-600">{dateText(member)}</td>
                  <td className="max-w-48 px-4 py-3 text-xs text-stone-600"><span className="line-clamp-2">{spouses.join("، ") || "—"}</span></td>
                  <td className="px-4 py-3"><div className="flex items-center gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => setMode({ kind: "edit", memberId: member.id })} className="h-8 border-[#ddd3c2] px-2.5 text-xs">تعديل</Button>
                    <Button variant="ghost" size="sm" disabled={root} onClick={() => deleteMember(member)} title={root ? "لا يمكن حذف مؤسس الشجرة" : "حذف الفرد والفرع التابع له"} className="h-8 px-2.5 text-xs text-red-700 hover:bg-red-50 hover:text-red-800"><X size={14} className="ml-1" />حذف</Button>
                  </div></td>
                </tr>;
              })}
              {memberList.length === 0 && <tr><td colSpan={6} className="px-4 py-14 text-center text-sm text-stone-500">لا توجد نتائج مطابقة للبحث والتصفية.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-2xl border border-[#dbc9a9] bg-[#fffdf9]/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="text-xs leading-5 text-stone-600">{staleDraft ? "هناك مسودة أحدث من الخادم؛ لن نستبدلها بتعديلاتك. حمّل أحدث مسودة بعد حفظ ما تريد الاحتفاظ به." : dirty ? "هناك تعديلات لم تصل إلى قاعدة البيانات بعد." : "حُفظت المسودة. انتقل إلى النظرة العامة لنشرها للعامة."}</p>
        <div className="flex gap-2">
          <Button variant="outline" disabled={!dirty || saveMutation.isPending} onClick={() => {
            const message = staleDraft ? "سيتم تجاهل تعديلاتك المحلية وتحميل أحدث مسودة محفوظة. هل تريد المتابعة؟" : "سيتم تجاهل التعديلات المحلية غير المحفوظة وتحميل النسخة المحفوظة. هل تريد المتابعة؟";
            if (window.confirm(message)) void discardLocalDraft();
          }} className="border-[#ded3c1]">{staleDraft ? "تحميل أحدث المسودة" : "تجاهل التعديلات"}</Button>
          <Button disabled={!dirty || staleDraft || saveMutation.isPending} onClick={() => void saveDraft()} className="min-w-36 bg-[#1e4d3b] hover:bg-[#173d2f]">
            {saveMutation.isPending ? <LoaderCircle className="ml-2 h-4 w-4 animate-spin" /> : <Save className="ml-2 h-4 w-4" />}
            حفظ المسودة
          </Button>
        </div>
      </div>
    </div>
  );
}
