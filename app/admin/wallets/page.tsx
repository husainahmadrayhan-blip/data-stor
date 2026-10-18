"use client";

import { useEffect, useState } from "react";

type Wallet = { userId: number; username: string; status: string; balance: number; updatedAt: string | null };

export default function AdminWalletsPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [selectedUser, setSelectedUser] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const response = await fetch("/api/admin/wallets", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "ওয়ালেট তালিকা লোড করা যায়নি।");
    setWallets(data.wallets);
  }

  useEffect(() => {
    load().catch((loadError) => setError(loadError instanceof Error ? loadError.message : "ওয়ালেট লোড করা যায়নি।"))
      .finally(() => setLoading(false));
    const userId = new URLSearchParams(window.location.search).get("userId");
    if (userId) setSelectedUser(userId);
  }, []);

  async function credit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const selected = wallets.find((wallet) => wallet.userId === Number(selectedUser));
    if (!selected || selected.status !== "approved") {
      setError("ক্রেডিট দেওয়ার আগে অনুমোদিত ইউজার নির্বাচন করুন।");
      return;
    }
    const value = Number(amount);
    if (!Number.isInteger(value) || value < 1 || value > 100_000 || reason.trim().length < 3) {
      setError("১–১০০০০০ টাকা এবং কমপক্ষে ৩ অক্ষরের কারণ দিন।");
      return;
    }
    if (!window.confirm(`${selected.username}-এর ভার্চুয়াল ওয়ালেটে ৳${value} যোগ করবেন? এই কাজটি audit ledger-এ সংরক্ষিত হবে।`)) return;
    setSubmitting(true);
    const requestKey = idempotencyKey || crypto.randomUUID();
    setIdempotencyKey(requestKey);
    try {
      const response = await fetch("/api/admin/wallets/credit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selected.userId, amount: value, reason: reason.trim(), idempotencyKey: requestKey }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ক্রেডিট দেওয়া যায়নি।");
      setNotice(data.message);
      setAmount("");
      setReason("");
      setIdempotencyKey("");
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "ক্রেডিট দেওয়া যায়নি।");
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="admin-content">
    <div className="admin-page-heading"><div><p className="eyebrow">VIRTUAL WALLET</p><h1>ওয়ালেট ব্যবস্থাপনা</h1><p>শুধু অনুমোদিত ইউজারের virtual balance-এ audit-সহ credit যোগ করুন।</p></div></div>
    <section className="admin-credit-panel panel">
      <h2>ভার্চুয়াল ক্রেডিট যোগ</h2>
      <p>সর্বোচ্চ ৳১,০০,০০০ প্রতি অনুরোধ। এটি বাস্তব টাকা নয় এবং ফেরত বা উত্তোলনযোগ্য নয়।</p>
      <form onSubmit={credit} className="admin-credit-form">
        <label>ইউজার<select required value={selectedUser} onChange={(event) => { setSelectedUser(event.target.value); setIdempotencyKey(""); }}><option value="">নির্বাচন করুন</option>{wallets.filter((wallet) => wallet.status === "approved").map((wallet) => <option key={wallet.userId} value={wallet.userId}>{wallet.username} · ৳{wallet.balance.toLocaleString("bn-BD")}</option>)}</select></label>
        <label>পরিমাণ (৳)<input type="number" min="1" max="100000" step="1" required value={amount} onChange={(event) => { setAmount(event.target.value); setIdempotencyKey(""); }} /></label>
        <label>কারণ / নোট<input minLength={3} maxLength={300} required value={reason} onChange={(event) => { setReason(event.target.value); setIdempotencyKey(""); }} placeholder="ক্রেডিটের কারণ লিখুন" /></label>
        <button className="button button-primary" disabled={submitting}>{submitting ? "প্রক্রিয়াধীন…" : "নিশ্চিত করে ক্রেডিট যোগ করুন"}</button>
      </form>
      {error && <p className="message message-error" role="alert">{error}</p>}
      {notice && <p className="message message-success" role="status">{notice}</p>}
    </section>
    <section className="admin-credit-panel panel"><div className="panel-heading"><div><h2>ইউজার ব্যালেন্স</h2><p>সর্বোচ্চ ৫০০টি অ্যাকাউন্ট</p></div></div>
      {loading ? <div className="state"><span className="spinner" aria-hidden="true" /> লোড হচ্ছে…</div>
        : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>ইউজার</th><th>অবস্থা</th><th>ব্যালেন্স</th><th>আপডেট</th><th>ইতিহাস</th></tr></thead><tbody>{wallets.map((wallet) => <tr key={wallet.userId}><td>{wallet.username}</td><td>{wallet.status}</td><td>৳{wallet.balance.toLocaleString("bn-BD")}</td><td>{wallet.updatedAt ? new Date(wallet.updatedAt).toLocaleString("bn-BD") : "—"}</td><td><a href={`/admin/transactions?userId=${wallet.userId}`}>লেনদেন</a></td></tr>)}</tbody></table></div>}
    </section>
  </main>;
}
