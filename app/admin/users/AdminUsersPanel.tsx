"use client";

import { useEffect, useState } from "react";

type User = { id: number; username: string; role: string; status: string; createdAt: string; lastLoginAt: string | null };

export default function AdminUsersPanel() {
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    const response = await fetch("/api/admin/users", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "ইউজার তালিকা লোড করা যায়নি।");
    setUsers(data.users);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "ইউজার তালিকা লোড করা যায়নি।"))
      .finally(() => setLoading(false));
  }, []);

  async function updateStatus(user: User, status: "approved" | "rejected" | "suspended") {
    setError("");
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "অ্যাকাউন্ট আপডেট করা যায়নি।");
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "অ্যাকাউন্ট আপডেট করা যায়নি।");
    }
  }

  return <main className="admin-content">
    <div className="admin-page-heading"><div><p className="eyebrow">ACCOUNT ACCESS</p><h1>ইউজার ব্যবস্থাপনা</h1><p>অনুমোদন, প্রত্যাখ্যান, স্থগিত বা পুনরায় সক্রিয় করুন।</p></div></div>
    {error && <p className="message message-error" role="alert">{error}</p>}
    {loading ? <div className="state"><span className="spinner" aria-hidden="true" /> লোড হচ্ছে…</div>
      : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>ইউজার</th><th>অবস্থা</th><th>তৈরি</th><th>শেষ লগইন</th><th>অ্যাকশন</th></tr></thead><tbody>
        {users.map((user) => <tr key={user.id}><td>{user.username}</td><td><span className={`status-pill status-${user.status}`}>{user.status}</span></td><td>{new Date(user.createdAt).toLocaleDateString("bn-BD")}</td><td>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("bn-BD") : "—"}</td><td className="admin-actions">
          {user.status === "pending" && <button className="button button-small button-primary" onClick={() => void updateStatus(user, "approved")}>অনুমোদন</button>}
          {user.status === "pending" && <button className="button button-small button-danger" onClick={() => void updateStatus(user, "rejected")}>প্রত্যাখ্যান</button>}
          {user.status === "approved" && <button className="button button-small button-danger" onClick={() => void updateStatus(user, "suspended")}>স্থগিত</button>}
          {(user.status === "rejected" || user.status === "suspended") && <button className="button button-small button-secondary" onClick={() => void updateStatus(user, "approved")}>পুনরায় চালু</button>}
          <a className="button button-small button-quiet" href={`/admin/wallets?userId=${user.id}`}>ওয়ালেট</a>
        </td></tr>)}
      </tbody></table>{!users.length && <div className="state">এখনো কোনো ইউজার নেই।</div>}</div>}
  </main>;
}
