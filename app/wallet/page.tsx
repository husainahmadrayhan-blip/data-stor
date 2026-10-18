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

export default function WalletPage() {
  const router = useRouter();
  const [balance, setBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/wallet", { cache: "no-store" }),
      fetch("/api/wallet/transactions", { cache: "no-store" }),
    ]).then(async ([walletResponse, transactionResponse]) => {
      if (walletResponse.status === 401 || transactionResponse.status === 401) {
        router.replace("/login");
        return;
      }
      const walletData = await walletResponse.json();
      const transactionData = await transactionResponse.json();
      if (!walletResponse.ok || !transactionResponse.ok) throw new Error(walletData.error || transactionData.error || "ওয়ালেট লোড করা যায়নি।");
      setBalance(walletData.balance);
      setTransactions(transactionData.transactions);
    }).catch((loadError) => setError(loadError instanceof Error ? loadError.message : "ওয়ালেট লোড করা যায়নি।"))
      .finally(() => setLoading(false));
  }, [router]);

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="brand" href="/search"><span className="brand-mark">✓</span><span>BRN Verified<small>ভার্চুয়াল ওয়ালেট</small></span></a>
        <nav className="app-nav" aria-label="প্রধান নেভিগেশন"><a href="/search">রেকর্ড খুঁজুন</a><a className="active" href="/wallet">ওয়ালেট</a></nav>
        <a className="button button-secondary" href="/search">অনুসন্ধানে ফিরুন</a>
      </header>
      <section className="page-heading"><div><p className="eyebrow">ভার্চুয়াল ব্যালেন্স</p><h1>ওয়ালেট</h1><p>এই ব্যালেন্স শুধু অ্যাপের মধ্যে রেকর্ড আনলক করতে ব্যবহৃত হবে।</p></div></section>
      {error && <p className="message message-error" role="alert">{error}</p>}
      <section className="wallet-summary panel">
        <div><p>উপলভ্য ভার্চুয়াল ব্যালেন্স</p><strong>{balance === null ? "—" : `৳${balance.toLocaleString("bn-BD")}`}</strong><small>প্রতি রেকর্ড আনলক: ৳৩০</small></div>
        <div className="wallet-info"><strong>ব্যালেন্স যোগ করবেন?</strong><span>কোনো স্বয়ংক্রিয় বা অনলাইন পেমেন্ট নেই। অনুমোদিত ভার্চুয়াল ক্রেডিটের জন্য অ্যাডমিনের সঙ্গে যোগাযোগ করুন।</span></div>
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
          : <div className="state"><strong>এখনো কোনো লেনদেন নেই</strong><span>অ্যাডমিন ভার্চুয়াল ক্রেডিট যোগ করলে এখানে দেখা যাবে।</span></div>}
      </section>
      <footer className="app-footer">ভার্চুয়াল ব্যালেন্স নগদ টাকা নয়; উত্তোলন বা অন্য ব্যবহারকারীর কাছে স্থানান্তর করা যায় না।</footer>
    </main>
  );
}
