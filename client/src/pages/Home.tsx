import { useState } from "react";
import { Link } from "wouter";
import { ArrowUpLeft, Check, Clock3, LoaderCircle, Network, PencilLine, Send, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { getMemberGenerationMap } from "@shared/utils/familyActions";
import { toast } from "sonner";

function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function MetricCard({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: typeof Users }) {
  return (
    <article className="rounded-2xl border border-[#e8dfd0] bg-[#fffdf9] p-5 shadow-[0_4px_20px_rgba(56,45,26,0.035)]">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-stone-500">{label}</p>
          <p className="mt-3 text-3xl font-bold tabular-nums text-stone-900">{value}</p>
          <p className="mt-1 text-xs text-stone-500">{detail}</p>
        </div>
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#edf1e9] text-[#1e4d3b]"><Icon size={20} /></span>
      </div>
    </article>
  );
}

export default function Home() {
  const utils = trpc.useUtils();
  const stateQuery = trpc.familyTree.getState.useQuery(undefined, { retry: false });
  const initialize = trpc.familyTree.initializeFromCurrentSite.useMutation();
  const publish = trpc.familyTree.publish.useMutation();
  const [isPublishing, setIsPublishing] = useState(false);
  const state = stateQuery.data;
  const pending = Boolean(state && state.draftVersion > state.publishedVersion);
  const generationCount = state ? Math.max(0, ...Object.values(getMemberGenerationMap(state.draftData))) : 0;

  async function initializeTree() {
    if (!window.confirm("ستُهيأ النسخة المنشورة الأولى وتصبح بياناتها متاحة عبر نقطة القراءة العامة عند تشغيل خدمة الإدارة. قد تشمل الأسماء وصلات القرابة والتواريخ والمدن والنبذات. تابع فقط إذا كانت هذه الحقول معتمدة للنشر العام. هل تريد المتابعة؟")) return;
    try {
      const result = await initialize.mutateAsync();
      await utils.familyTree.getState.invalidate();
      toast.success(result.created ? "تم استيراد بيانات الشجرة الحالية." : "الشجرة مهيأة مسبقًا ولم تتغير بياناتها.");
    } catch {
      toast.error("تعذر تهيئة بيانات الشجرة. أعد المحاولة بعد قليل.");
    }
  }

  async function publishDraft() {
    if (!state || pending === false) return;
    if (!window.confirm("سيستبدل هذا النسخة المنشورة بالمسودة الحالية ويتيحها للقراءة العامة عبر نقطة API. يشمل ذلك الأسماء وصلات القرابة والتواريخ والمدن والنبذات الموجودة في السجلات. تابع فقط إذا كانت معتمدة للنشر. هل تريد المتابعة؟")) return;
    setIsPublishing(true);
    try {
      await publish.mutateAsync({ expectedVersion: state.draftVersion });
      await utils.familyTree.getState.invalidate();
      toast.success("تم نشر النسخة الحالية للشجرة.");
    } catch (error) {
      toast.error(error instanceof Error && error.message.includes("تغيرت المسودة")
        ? "تغيرت المسودة في جلسة أخرى؛ حدّث الصفحة قبل النشر."
        : "تعذر نشر الشجرة. حاول مرة أخرى.");
    } finally {
      setIsPublishing(false);
    }
  }

  if (stateQuery.isLoading) {
    return <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-stone-500"><LoaderCircle className="animate-spin" size={18} />جارٍ تحميل بيانات الشجرة…</div>;
  }
  if (stateQuery.error) {
    return <section className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-800">تعذر تحميل لوحة الشجرة. تحقق من الاتصال ثم أعد تحميل الصفحة.</section>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold text-[#8a6129]">إدارة النسب والنشر</p>
          <h1 className="mt-2 font-heritage text-3xl font-bold sm:text-4xl">نظرة عامة</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-stone-600">راجع حالة البيانات، وافتح سجل الأفراد لتعديل المسودة. لا تظهر تغييراتك في الموقع العام قبل نشرها.</p>
        </div>
        {state && <Link href="/members"><Button className="h-11 bg-[#1e4d3b] hover:bg-[#173d2f]"><PencilLine className="ml-2 h-4 w-4" />إدارة الأفراد<ArrowUpLeft className="mr-2 h-4 w-4" /></Button></Link>}
      </div>

      {!state ? (
        <section className="rounded-3xl border border-[#e7dcc7] bg-[#fffdf9] p-7 shadow-sm sm:p-10">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f3ead7] text-[#8a6129]"><Network size={24} /></div>
          <h2 className="mt-5 font-heritage text-2xl font-bold">تهيئة شجرة الموقع الحالي</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-stone-600">سيتم استيراد سجلات آل الخطيب الحالية إلى قاعدة التحكم كمسودة ونسخة منشورة أولية. تُنفذ العملية مرة واحدة فقط، ولن تستبدل أي بيانات موجودة.</p>
          <p role="note" className="mt-3 max-w-2xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">تنبيه خصوصية: النسخة المنشورة متاحة بلا تسجيل دخول؛ وقد تتضمن الأسماء والعلاقات والتواريخ والمدن والنبذات، حتى إن لم تعرضها واجهة الموقع حاليًا.</p>
          <Button disabled={initialize.isPending} onClick={() => void initializeTree()} className="mt-6 h-11 bg-[#1e4d3b] hover:bg-[#173d2f]">
            {initialize.isPending ? <LoaderCircle className="ml-2 h-4 w-4 animate-spin" /> : <Network className="ml-2 h-4 w-4" />}
            استيراد بيانات الشجرة الحالية
          </Button>
        </section>
      ) : (
        <>
          <section className={`flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${pending ? "border-[#d7bd8c] bg-[#fbf5e9]" : "border-[#cbdccf] bg-[#f2f7f1]"}`}>
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${pending ? "bg-[#f1e0bd] text-[#76521e]" : "bg-[#dfece0] text-[#1e4d3b]"}`}>
                {pending ? <Clock3 size={18} /> : <Check size={18} />}
              </span>
              <div>
                <p className="font-semibold">{pending ? "هناك تغييرات محفوظة لم تُنشر" : "النسخة المنشورة محدثة"}</p>
                <p className="mt-1 text-sm leading-6 text-stone-600">المسودة رقم {state.draftVersion} · المنشور رقم {state.publishedVersion} · آخر نشر {formatDate(state.publishedAt)}</p>
              </div>
            </div>
            <Button onClick={() => void publishDraft()} disabled={!pending || isPublishing} className="h-11 shrink-0 bg-[#8a6129] hover:bg-[#76521e]">
              {isPublishing ? <LoaderCircle className="ml-2 h-4 w-4 animate-spin" /> : <Send className="ml-2 h-4 w-4" />}
              نشر التغييرات
            </Button>
          </section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <MetricCard label="سجلات الأفراد" value={Object.keys(state.draftData.members).length.toLocaleString("ar-EG")} detail="يشمل أفراد العائلة والأزواج" icon={Users} />
            <MetricCard label="أجيال الشجرة" value={generationCount.toLocaleString("ar-EG")} detail="بحسب الروابط الحالية" icon={Network} />
            <MetricCard label="حالة البيانات" value={pending ? "مسودة" : "منشورة"} detail={`حُدثت المسودة ${formatDate(state.updatedAt)}`} icon={pending ? Clock3 : Check} />
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
            <section className="rounded-2xl border border-[#e8dfd0] bg-[#fffdf9] p-6">
              <div className="flex items-center justify-between gap-3">
                <div><h2 className="font-heritage text-xl font-bold">إدارة سجلات العائلة</h2><p className="mt-1 text-sm text-stone-500">ابحث بين الأفراد وعدّل بياناتهم وروابطهم.</p></div>
                <Users className="shrink-0 text-[#8a6129]" size={22} />
              </div>
              <Link href="/members"><Button variant="outline" className="mt-5 border-[#d9cfbd]">فتح سجل الأفراد<ArrowUpLeft className="mr-2 h-4 w-4" /></Button></Link>
            </section>
            <section className="rounded-2xl border border-[#e8dfd0] bg-[#fffdf9] p-6">
              <p className="text-xs font-bold tracking-wide text-stone-400">واجهة الموقع العام</p>
              <h2 className="mt-2 font-heritage text-lg font-bold">قراءة النسخة المنشورة</h2>
              <p className="mt-2 text-sm leading-6 text-stone-600">المسار المخصص للموقع العام: <code dir="ltr" className="rounded bg-[#f3eee5] px-1.5 py-0.5 text-xs">/api/public/family-tree</code></p>
              <p className="mt-2 text-xs leading-5 text-stone-500">لا تُتاح المسودة أو عمليات الإدارة عبر هذا المسار. تُعاد كل حقول النسخة المنشورة، ومنها الأسماء والعلاقات والتواريخ والمدن والنبذات.</p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
