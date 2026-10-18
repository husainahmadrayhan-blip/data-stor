"use client";

import { useEffect, useState } from "react";

type Transaction = { id: number; type: string; amount: number; balanceBefore: number; balanceAfter: number; reason: string; createdAt: string; username: string; createdByAdminId: number | null };

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const userId = new URLSearchParams(window.location.search).get("userId");
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : "";
    fetch(`/api/admin/transactions${query}`, { cache: "no-store" }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "লেনদেন লোড করা যায়নি।");
      setTransactions(data.transactions);
    }).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "লেনদেন লোড করা যায়নি।"));
  }, []);

  return <main className="admin-content"><div className="admin-page-heading"><div><p className="eyebrow">AUDIT LEDGER</p><h1>লেনদেনের ইতিহাস</h1><p>ভার্চুয়াল credit এবং record unlock debit — সর্বশেষ ২০০টি।</p></div></div>
    {error && <p className="message message-error" role="alert">{error}</p>}
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>সময়</th><th>ইউজার</th><th>ধরন</th><th>পরিমাণ</th><th>আগে</th><th>পরে</th><th>কারণ</th><th>Admin ID</th></tr></thead><tbody>{transactions.map((row) => <tr key={row.id}><td>{new Date(row.createdAt).toLocaleString("bn-BD")}</td><td>{row.username}</td><td>{row.type}</td><td>৳{row.amount.toLocaleString("bn-BD")}</td><td>৳{row.balanceBefore.toLocaleString("bn-BD")}</td><td>৳{row.balanceAfter.toLocaleString("bn-BD")}</td><td>{row.reason}</td><td>{row.createdByAdminId ?? "—"}</td></tr>)}</tbody></table>{!transactions.length && !error && <div className="state">এখনো কোনো লেনদেন নেই।</div>}</div>
  </main>;
}
