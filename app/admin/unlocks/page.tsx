"use client";

import { useEffect, useState } from "react";

type Unlock = { id: number; username: string; recordId: number; transactionId: number; price: number; createdAt: string };

export default function AdminUnlocksPage() {
  const [unlocks, setUnlocks] = useState<Unlock[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/admin/unlocks", { cache: "no-store" }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "আনলক ইতিহাস লোড করা যায়নি।");
      setUnlocks(data.unlocks);
    }).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "আনলক ইতিহাস লোড করা যায়নি।"));
  }, []);

  return <main className="admin-content"><div className="admin-page-heading"><div><p className="eyebrow">RECORD ACCESS AUDIT</p><h1>আনলক ইতিহাস</h1><p>ব্যক্তিগত BRN/নাম দেখানো হয় না; শুধু audit-এর প্রয়োজনীয় রেফারেন্স।</p></div></div>
    {error && <p className="message message-error" role="alert">{error}</p>}
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>সময়</th><th>ইউজার</th><th>রেকর্ড ID</th><th>লেনদেন ID</th><th>মূল্য</th></tr></thead><tbody>{unlocks.map((row) => <tr key={row.id}><td>{new Date(row.createdAt).toLocaleString("bn-BD")}</td><td>{row.username}</td><td>{row.recordId}</td><td>{row.transactionId}</td><td>৳{row.price.toLocaleString("bn-BD")}</td></tr>)}</tbody></table>{!unlocks.length && !error && <div className="state">এখনো কোনো আনলক নেই।</div>}</div>
  </main>;
}
