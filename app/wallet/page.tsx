"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Transaction = {
  id: number;
  type: "CREDIT" | "DEBIT";
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
};

type PaymentRequestItem = {
  id: number;
  paymentNumber: string;
  senderNumber: string;
  trxId: string;
  amount: number;
  status: "pending" | "verified" | "rejected";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export default function WalletPage() {
  const router = useRouter();
  const [balance, setBalance] = useState<number | null>(null);
  const [paymentNumber, setPaymentNumber] = useState("01747697869");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequestItem[]>([]);
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  async function refreshWalletData() {
    const [walletResponse, transactionResponse, paymentResponse] = await Promise.all([
      fetch("/api/wallet", { cache: "no-store" }),
      fetch("/api/wallet/transactions", { cache: "no-store" }),
      fetch("/api/wallet/payments", { cache: "no-store" }),
    ]);
    if (walletResponse.status === 401 || transactionResponse.status === 401 || paymentResponse.status === 401) {
      router.replace("/login");
      return;
    }
    const walletData = await walletResponse.json();
    const transactionData = await transactionResponse.json();
    const paymentData = await paymentResponse.json();
    if (!walletResponse.ok || !transactionResponse.ok || !paymentResponse.ok) {
      throw new Error(walletData.error || transactionData.error || paymentData.error || "ওয়ালেট লোড করা যায়নি।");
    }
    setBalance(walletData.balance);
    setTransactions(transactionData.transactions);
    setPaymentNumber(paymentData.paymentNumber || "01747697869");
    setPaymentRequests(paymentData.requests || []);
  }

  useEffect(() => {
    refreshWalletData()
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "ওয়ালেট লোড করা যায়নি।"))
      .finally(() => setLoading(false));
  }, [router]);

  async function submitPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/wallet/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderNumber, trxId, amount: Number(amount) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Transaction জমা দেওয়া যায়নি।");
      setNotice(data.message);
      setSenderNumber("");
      setTrxId("");
      setAmount("");
      await refreshWalletData();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Transaction জমা দেওয়া যায়নি।");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="brand" href="/search"><span className="brand-mark">✓</span><span>BRN Verified<small>ভার্চুয়াল ওয়ালেট</small></span></a>
        <nav className="app-nav" aria-label="প্রধান নেভিগেশন"><a href="/search">রেকর্ড খুঁজুন</a><a className="active" href="/wallet">ওয়ালেট</a></nav>
        <a className="button button-secondary" href="/search">অনুসন্ধানে ফিরুন</a>
      </header>
      <section className="page-heading"><div><p className="eyebrow">পেমেন্ট ও ভার্চুয়াল ব্যালেন্স</p><h1>ওয়ালেট</h1><p>নির্ধারিত নম্বরে পেমেন্ট করে Transaction নম্বর জমা দিন; অ্যাডমিন ভেরিফাই করলে ব্যালেন্স যুক্ত হবে।</p></div></section>
      {error && <p className="message message-error" role="alert">{error}</p>}
      {notice && <p className="message message-success" role="status">{notice}</p>}
      <section className="wallet-summary panel">
        <div><p>উপলভ্য ভার্চুয়াল ব্যালেন্স</p><strong>{balance === null ? "—" : `৳${balance.toLocaleString("bn-BD")}`}</strong><small>প্রতি রেকর্ড আনলক: ৳৩০</small></div>
        <div className="wallet-info"><strong>পেমেন্ট নম্বর: {paymentNumber}</strong><span>এই নম্বরে পেমেন্ট করে নিচের ফর্মে আপনার প্রেরক নম্বর, Transaction নম্বর ও পরিমাণ দিন।</span></div>
      </section>
      <section className="panel transaction-panel">
        <div className="panel-heading"><div><h2>Transaction নম্বর জমা দিন</h2><p>পেমেন্ট নম্বর: <strong>{paymentNumber}</strong></p></div></div>
        <form onSubmit={submitPayment} className="admin-credit-form">
          <label>প্রেরক মোবাইল নম্বর<input type="text" required value={senderNumber} onChange={(e) => setSenderNumber(e.target.value)} placeholder="017XXXXXXXX" /></label>
          <label>Transaction নম্বর (TrxID)<input type="text" required value={trxId} onChange={(e) => setTrxId(e.target.value)} placeholder="যেমন: TRX9A8B7C" /></label>
          <label>পরিমাণ (৳)<input type="number" min="1" max="100000" step="1" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="পরিমাণ লিখুন" /></label>
          <button className="button button-primary" disabled={submitting}>{submitting ? "জমা হচ্ছে…" : "Transaction জমা দিন"}</button>
        </form>
      </section>
      <section className="panel transaction-panel">
        <div className="panel-heading"><div><h2>জমাকৃত Transaction-সমূহ</h2><p>অ্যাডমিন ভেরিফিকেশনের বর্তমান অবস্থা</p></div></div>
        {paymentRequests.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>সময়</th><th>পেমেন্ট নম্বর</th><th>প্রেরক</th><th>TrxID</th><th>পরিমাণ</th><th>অবস্থা</th><th>নোট</th></tr></thead><tbody>{paymentRequests.map((req) => (
          <tr key={req.id}>
            <td>{new Date(req.createdAt).toLocaleString("bn-BD")}</td>
            <td>{req.paymentNumber}</td>
            <td>{req.senderNumber}</td>
            <td>{req.trxId}</td>
            <td>৳{req.amount.toLocaleString("bn-BD")}</td>
            <td>{req.status === "verified" ? "ভেরিফাইড" : req.status === "rejected" ? "বাতিল" : "অপেক্ষমাণ"}</td>
            <td>{req.adminNote || "—"}</td>
          </tr>
        ))}</tbody></table></div> : <div className="state"><strong>এখনো কোনো Transaction জমা দেওয়া হয়নি</strong><span>পেমেন্ট করার পর Transaction নম্বর জমা দিলে এখানে দেখা যাবে।</span></div>}
      </section>
      <section className="panel transaction-panel">
        <div className="panel-heading"><div><h2>লেনদেনের ইতিহাস</h2><p>আপনার অ্যাকাউন্টের সর্বশেষ ১০০টি লেনদেন</p></div></div>
        {loading ? <div className="state"><span className="spinner" aria-hidden="true" /> লোড হচ্ছে…</div>
          : transactions.length ? <div className="transaction-list">{transactions.map((item) => (
            <article className="transaction-row" key={item.id}>
              <div className={`transaction-kind ${item.type.toLowerCase()}`} aria-hidden="true">{item.type === "CREDIT" ? "+" : "−"}</div>
              <div className="transaction-text"><strong>{item.type === "CREDIT" ? "ভার্চুয়াল ক্রেডিট" : "রেকর্ড আনলক"}</strong><span>{item.reason}</span><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("bn-BD")}</time></div>
              <div className="transaction-amount"><strong className={item.type === "CREDIT" ? "amount-credit" : "amount-debit"}>{item.type === "CREDIT" ? "+" : "−"}৳{item.amount.toLocaleString("bn-BD")}</strong><small>ব্যালেন্স: ৳{item.balanceAfter.toLocaleString("bn-BD")}</small></div>
            </article>
          ))}</div>
          : <div className="state"><strong>এখনো কোনো লেনদেন নেই</strong><span>অ্যাডমিন Transaction ভেরিফাই করলে এখানে দেখা যাবে।</span></div>}
      </section>
      <footer className="app-footer">ভার্চুয়াল ব্যালেন্স নগদ টাকা নয়; উত্তোলন বা অন্য ব্যবহারকারীর কাছে স্থানান্তর করা যায় না।</footer>
    </main>
  );
}
