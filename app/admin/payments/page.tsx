"use client";

import { useEffect, useState } from "react";

type PaymentRow = {
  id: number;
  userId: number;
  username: string;
  paymentNumber: string;
  senderNumber: string;
  trxId: string;
  amount: number;
  status: "pending" | "verified" | "rejected";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadPayments() {
    const response = await fetch("/api/admin/payments", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "পেমেন্ট তালিকা লোড করা যায়নি।");
    setPayments(data.payments || []);
  }

  useEffect(() => {
    loadPayments()
      .catch((err) => setError(err instanceof Error ? err.message : "পেমেন্ট তালিকা লোড করা যায়নি।"))
      .finally(() => setLoading(false));
  }, []);

  async function handleDecision(paymentId: number, decision: "verify" | "reject") {
    setError("");
    setNotice("");
    setBusyId(paymentId);
    try {
      const response = await fetch("/api/admin/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, decision, adminNote: notes[paymentId] || "" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "যাচাই সম্পন্ন করা যায়নি।");
      setNotice(data.message);
      await loadPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "যাচাই সম্পন্ন করা যায়নি।");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="admin-content">
      <div className="admin-page-heading">
        <div>
          <p className="eyebrow">PAYMENT VERIFICATION</p>
          <h1>Transaction ভেরিফিকেশন</h1>
          <p>ইউজারদের পাঠানো Transaction নম্বর যাচাই করে ব্যালেন্স যুক্ত বা বাতিল করুন।</p>
        </div>
      </div>
      {error && <p className="message message-error" role="alert">{error}</p>}
      {notice && <p className="message message-success" role="status">{notice}</p>}
      <section className="admin-credit-panel panel">
        <div className="panel-heading"><div><h2>পেমেন্ট অনুরোধসমূহ</h2><p>সর্বশেষ ২০০টি অনুরোধ</p></div></div>
        {loading ? <div className="state"><span className="spinner" aria-hidden="true" /> লোড হচ্ছে…</div>
          : payments.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>সময়</th><th>ইউজার</th><th>পেমেন্ট নম্বর</th><th>প্রেরক</th><th>TrxID</th><th>পরিমাণ</th><th>অবস্থা</th><th>নোট</th><th>অ্যাকশন</th></tr></thead><tbody>{payments.map((row) => (
            <tr key={row.id}>
              <td>{new Date(row.createdAt).toLocaleString("bn-BD")}</td>
              <td>{row.username}</td>
              <td>{row.paymentNumber}</td>
              <td>{row.senderNumber}</td>
              <td>{row.trxId}</td>
              <td>৳{row.amount.toLocaleString("bn-BD")}</td>
              <td>{row.status === "verified" ? "ভেরিফাইড" : row.status === "rejected" ? "বাতিল" : "অপেক্ষমাণ"}</td>
              <td>{row.status === "pending" ? <input type="text" value={notes[row.id] ?? ""} onChange={(e) => setNotes((prev) => ({ ...prev, [row.id]: e.target.value }))} placeholder="নোট (ঐচ্ছিক)" /> : (row.adminNote || "—")}</td>
              <td>{row.status === "pending" ? <div style={{ display: "flex", gap: "6px" }}><button className="button button-primary" disabled={busyId === row.id} onClick={() => handleDecision(row.id, "verify")}>ভেরিফাই</button><button className="button button-secondary" disabled={busyId === row.id} onClick={() => handleDecision(row.id, "reject")}>বাতিল</button></div> : "সম্পন্ন"}</td>
            </tr>
          ))}</tbody></table></div> : <div className="state">কোনো পেমেন্ট অনুরোধ নেই।</div>}
      </section>
    </main>
  );
}
