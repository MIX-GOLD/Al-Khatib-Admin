import { useState } from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, LogOut, Menu, Network, Users, X } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { loginError, startLogin } from "@/const";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const navigation = [
  { href: "/", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/members", label: "أفراد الشجرة", icon: Users },
];

function LoginGate() {
  const reason = loginError();
  const errorText = reason === "access_denied"
    ? "تم إلغاء تسجيل الدخول. يمكنك المحاولة مرة أخرى."
    : reason === "provider_disabled"
      ? "طريقة تسجيل الدخول هذه غير مفعّلة للمشروع."
      : reason === "open_in_new_tab"
        ? "لا يمكن بدء الدخول داخل المعاينة؛ افتح المعاينة في علامة تبويب جديدة."
        : reason
          ? "تعذر إكمال تسجيل الدخول. حاول مرة أخرى."
          : null;
  return (
    <main dir="rtl" className="flex min-h-screen items-center justify-center bg-[#f7f4ee] px-5 text-stone-900">
      <section className="w-full max-w-md rounded-3xl border border-[#e5dac6] bg-white p-8 text-center shadow-[0_18px_60px_rgba(47,42,31,0.08)]">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1e4d3b] text-[#f4e8ce]">
          <Network size={26} aria-hidden="true" />
        </div>
        <p className="mb-2 text-sm font-semibold tracking-wide text-[#8a6129]">آل الخطيب · إدارة خاصة</p>
        <h1 className="font-heritage text-3xl font-bold">لوحة إدارة الشجرة</h1>
        <p className="mt-3 text-sm leading-7 text-stone-600">سجّل الدخول بحسابك للوصول إلى بيانات الشجرة وإدارة التعديلات ونشرها.</p>
        {errorText && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-800">{errorText}</p>}
        <Button onClick={() => startLogin()} className="mt-7 h-12 w-full bg-[#1e4d3b] text-base hover:bg-[#173d2f]">
          تسجيل الدخول عبر Manus
        </Button>
        <p className="mt-4 text-xs text-stone-500">الدخول متاح للمسؤولين فقط.</p>
      </section>
    </main>
  );
}

function AccessDenied() {
  const { logout } = useAuth();
  return (
    <main dir="rtl" className="flex min-h-screen items-center justify-center bg-[#f7f4ee] px-5 text-stone-900">
      <section className="max-w-md rounded-3xl border border-[#e5dac6] bg-white p-8 text-center shadow-sm">
        <h1 className="font-heritage text-2xl font-bold">هذا الحساب ليس مسؤولًا</h1>
        <p className="mt-3 text-sm leading-7 text-stone-600">تم تسجيل الدخول، لكن الحساب لا يملك صلاحية إدارة بيانات الشجرة. تواصل مع مالك المشروع إذا كنت تعتقد أن ذلك غير مقصود.</p>
        <Button variant="outline" className="mt-6" onClick={() => void logout().catch(() => toast.error("تعذر تسجيل الخروج."))}>
          <LogOut className="ml-2 h-4 w-4" /> تسجيل الخروج
        </Button>
      </section>
    </main>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const { loading, user, logout } = useAuth();
  const [path] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loading) {
    return <main dir="rtl" className="flex min-h-screen items-center justify-center bg-[#f7f4ee] text-stone-600">جارٍ التحقق من صلاحية الدخول…</main>;
  }
  if (!user) return <LoginGate />;
  if (user.role !== "admin") return <AccessDenied />;

  return (
    <div dir="rtl" className="min-h-screen bg-[#f7f4ee] text-stone-900">
      <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-[#e7dece] bg-[#fffdf9]/95 px-4 backdrop-blur md:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1e4d3b] text-[#f4e8ce]"><Network size={21} /></div>
          <div>
            <p className="font-heritage text-lg font-bold leading-tight">شجرة آل الخطيب</p>
            <p className="text-[11px] text-stone-500">مركز إدارة البيانات والنشر</p>
          </div>
        </div>
        <div className="hidden items-center gap-3 md:flex">
          <span className="max-w-52 truncate text-sm text-stone-600">{user.name || user.email || "المسؤول"}</span>
          <Button variant="ghost" size="sm" className="text-stone-600 hover:text-red-700" onClick={() => void logout().catch(() => toast.error("تعذر تسجيل الخروج."))}>
            <LogOut className="ml-2 h-4 w-4" /> خروج
          </Button>
        </div>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label={mobileOpen ? "إغلاق القائمة" : "فتح القائمة"} onClick={() => setMobileOpen((value) => !value)}>
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </Button>
      </header>
      <div className="mx-auto flex min-h-[calc(100vh-72px)] max-w-[1600px]">
        <aside className={`${mobileOpen ? "block" : "hidden"} fixed inset-x-0 top-[72px] z-20 border-b border-[#e7dece] bg-[#fffdf9] p-4 md:static md:block md:w-64 md:shrink-0 md:border-b-0 md:border-l md:p-6`}>
          <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.15em] text-stone-400">إدارة الشجرة</p>
          <nav aria-label="التنقل الرئيسي" className="space-y-1">
            {navigation.map(({ href, label, icon: Icon }) => {
              const active = path === href;
              return (
                <Link key={href} href={href} onClick={() => setMobileOpen(false)} className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${active ? "bg-[#e9efe8] text-[#1e4d3b]" : "text-stone-600 hover:bg-[#f4efe5] hover:text-stone-900"}`} aria-current={active ? "page" : undefined}>
                  <Icon size={18} />{label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 rounded-2xl border border-[#e8ddc8] bg-[#f8f2e6] p-4">
            <p className="text-xs font-bold text-[#76521e]">تنبيه النشر</p>
            <p className="mt-2 text-xs leading-6 text-stone-600">التعديلات المحفوظة كمسودة لا تظهر في الموقع العام حتى تنشرها.</p>
          </div>
          <div className="mt-5 border-t border-[#e8e0d3] pt-4 md:hidden">
            <p className="truncate px-2 text-xs text-stone-500">{user.name || user.email || "المسؤول"}</p>
            <Button variant="ghost" size="sm" className="mt-2 w-full justify-start text-stone-600" onClick={() => void logout().catch(() => toast.error("تعذر تسجيل الخروج."))}>
              <LogOut className="ml-2 h-4 w-4" /> تسجيل الخروج
            </Button>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-9">{children}</main>
      </div>
    </div>
  );
}
