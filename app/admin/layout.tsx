import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AdminLogoutButton from "./AdminLogoutButton";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/admin/login");
  return <div className="admin-app">
    <header className="admin-bar"><a href="/admin">BRN Verified <small>Admin</small></a><nav aria-label="Admin navigation">
      <a href="/admin">ড্যাশবোর্ড</a><a href="/admin/users">ইউজার</a><a href="/admin/wallets">ওয়ালেট</a><a href="/admin/payments">পেমেন্ট</a><a href="/admin/saas/packages">SaaS প্যাকেজ</a><a href="/admin/saas/payments">SaaS পেমেন্ট</a><a href="/admin/transactions">লেনদেন</a><a href="/admin/unlocks">আনলক</a><a href="/admin/audit">অডিট</a>
    </nav><span>{user.username}</span><AdminLogoutButton /></header>
    {children}
  </div>;
}
