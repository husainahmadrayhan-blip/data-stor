"use client";

import { useEffect, useState } from "react";

type AuditEvent = {
  id: number;
  admin: string;
  targetUserId: number;
  action: string;
  oldStatus: string;
  newStatus: string;
  createdAt: string;
};

export default function AdminAuditPage() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/admin/audit", { cache: "no-store" }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "অডিট ইতিহাস লোড করা যায়নি।");
      setEvents(data.events);
    }).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "অডিট ইতিহাস লোড করা যায়নি।"));
  }, []);

  return <main className="admin-content"><div className="admin-page-heading"><div><p className="eyebrow">ADMIN AUDIT LOG</p><h1>অ্যাডমিন অডিট</h1><p>অ্যাকাউন্ট অনুমোদন, প্রত্যাখ্যান ও স্থগিত করার রেকর্ড।</p></div></div>
    {error && <p className="message message-error" role="alert">{error}</p>}
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>সময়</th><th>অ্যাডমিন</th><th>লক্ষ্য ইউজার ID</th><th>অ্যাকশন</th><th>আগের অবস্থা</th><th>নতুন অবস্থা</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td>{new Date(event.createdAt).toLocaleString("bn-BD")}</td><td>{event.admin}</td><td>{event.targetUserId}</td><td>{event.action}</td><td>{event.oldStatus}</td><td>{event.newStatus}</td></tr>)}</tbody></table>{!events.length && !error && <div className="state">এখনো কোনো status পরিবর্তন হয়নি।</div>}</div>
  </main>;
}
