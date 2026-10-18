"use client";

import { useEffect, useState } from "react";

type DashboardStats = {
  users: { total: number; pending: number; approved: number; rejected: number; suspended: number };
  totalUnlocks: number;
  totalCredits: number;
  totalDebits: number;
  recentTransactions: { id: number; type: string; amount: number; reason: string; createdAt: string; username: string }[];
};

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/dashboard", { cache: "no-store" }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ড্যাশবোর্ড লোড করা যায়নি।");
      setStats(data);
    }).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "ড্যাশবোর্ড লোড করা যায়নি।"));
  }, []);

  return <main className="admin-content">
    <div className="admin-page-heading"><div><p className="eyebrow">CONTROL CENTER</p><h1>অ্যাডমিন ড্যাশবোর্ড</h1><p>ইউজার অ্যাক্সেস ও ভার্চুয়াল ওয়ালেট কার্যক্রম।</p></div></div>
    {error && <p className="message message-error" role="alert">{error}</p>}
    {!stats && !error ? <div className="state"><span className="spinner" aria-hidden="true" /> তথ্য লোড হচ্ছে…</div> : stats && <>
      <section className="admin-stat-grid">
        <article><span>মোট ইউজার</span><strong>{stats.users.total.toLocaleString("bn-BD")}</strong></article>
        <article><span>অনুমোদনের অপেক্ষায়</span><strong>{stats.users.pending.toLocaleString("bn-BD")}</strong></article>
        <article><span>অনুমোদিত</span><strong>{stats.users.approved.toLocaleString("bn-BD")}</strong></article>
        <article><span>প্রত্যাখ্যাত / স্থগিত</span><strong>{(stats.users.rejected + stats.users.suspended).toLocaleString("bn-BD")}</strong></article>
        <article><span>মোট রেকর্ড আনলক</span><strong>{stats.totalUnlocks.toLocaleString("bn-BD")}</strong></article>
        <article><span>ভার্চুয়াল ক্রেডিট</span><strong>৳{stats.totalCredits.toLocaleString("bn-BD")}</strong></article>
        <article><span>ভার্চুয়াল ডেবিট</span><strong>৳{stats.totalDebits.toLocaleString("bn-BD")}</strong></article>
      </section>
      <section className="admin-shortcuts"><a href="/admin/users">ইউজার অনুমোদন ও ব্যবস্থাপনা</a><a href="/admin/wallets">ওয়ালেটে ভার্চুয়াল ক্রেডিট যোগ</a><a href="/admin/transactions">লেনদেনের ইতিহাস দেখুন</a><a href="/admin/unlocks">আনলক অডিট দেখুন</a></section>
      <section className="admin-credit-panel panel"><div className="panel-heading"><div><h2>সাম্প্রতিক কার্যক্রম</h2><p>সর্বশেষ ৮টি ভার্চুয়াল ওয়ালেট লেনদেন</p></div></div>
        {stats.recentTransactions.length ? <div className="transaction-list">{stats.recentTransactions.map((item) => <article className="transaction-row" key={item.id}><div className={`transaction-kind ${item.type.toLowerCase()}`} aria-hidden="true">{item.type === "CREDIT" ? "+" : "−"}</div><div className="transaction-text"><strong>{item.username} · {item.type === "CREDIT" ? "ক্রেডিট" : "আনলক"}</strong><span>{item.reason}</span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("bn-BD")}</time></div><strong>{item.type === "CREDIT" ? "+" : "−"}৳{item.amount.toLocaleString("bn-BD")}</strong></article>)}</div> : <div className="state">এখনো কোনো লেনদেন নেই।</div>}
      </section>
    </>}
    <p className="admin-disclaimer">ক্রেডিটগুলো কেবল অ্যাপের ভার্চুয়াল ব্যালেন্স; এগুলো নগদ টাকা নয় এবং উত্তোলনযোগ্য নয়।</p>
  </main>;
}
