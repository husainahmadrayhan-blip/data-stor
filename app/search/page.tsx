"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type RecordRow = {
  id: number;
  brn?: string;
  maskedBrn: string;
  unlocked: boolean;
  price: number;
  dob: string;
  bn: string;
  en: string;
  gender: string;
};

function formatDob(value: string) {
  const match = value.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function formatRecord(record: RecordRow) {
  return `Ubrn: ${record.brn}\nDob: ${formatDob(record.dob)}\n\n${record.bn || ""}\n${record.en || ""}\n\nGender: ${(record.gender || "").toUpperCase()}`;
}

export default function SearchPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("user");
  const [balance, setBalance] = useState<number | null>(null);
  const [dob, setDob] = useState("");
  const [bn, setBn] = useState("");
  const [en, setEn] = useState("");
  const [gender, setGender] = useState("all");
  const [results, setResults] = useState<RecordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [unlockingId, setUnlockingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshBalance = useCallback(async () => {
    const response = await fetch("/api/wallet", { cache: "no-store" });
    if (response.status === 401) {
      router.replace("/login");
      return;
    }
    const data = await response.json();
    if (response.ok) setBalance(data.balance);
  }, [router]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          router.replace("/login");
          return;
        }
        const data = await response.json();
        if (active) {
          setUsername(data.user.username);
          setRole(data.user.role);
          await refreshBalance();
        }
      })
      .catch(() => router.replace("/login"));
    return () => { active = false; };
  }, [refreshBalance, router]);

  async function search(nextPage = 1) {
    if (![dob, bn, en].some((value) => value.trim())) {
      setError("জন্মতারিখ অথবা নাম লিখুন।");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const query = new URLSearchParams({ dob, bn, en, gender, page: String(nextPage), limit: "30" });
      const response = await fetch(`/api/search?${query}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "অনুসন্ধান করা যায়নি।");
      setResults(data.results);
      setTotal(data.total);
      setPage(data.page);
      setPages(data.pages);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "অনুসন্ধান করা যায়নি।");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  async function unlock(record: RecordRow) {
    setUnlockingId(record.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/records/${record.id}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "রেকর্ড আনলক করা যায়নি।");
      // The unlock API already completed the Central Wallet settlement. Avoid a second
      // serial wallet request here; update the displayed balance from the searched price.
      if (!data.alreadyUnlocked) setBalance((current) => current === null ? current : Math.max(0, current - record.price));
      setResults((current) => current.map((item) => item.id === record.id
        ? { ...item, brn: data.record.brn, maskedBrn: `•••••••••••••${data.record.brn.slice(-4)}`, unlocked: true }
        : item));
      setNotice(data.alreadyUnlocked ? "রেকর্ডটি আগে থেকেই আপনার জন্য আনলক করা ছিল।" : "রেকর্ড আনলক হয়েছে।");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "রেকর্ড আনলক করা যায়নি।");
      await refreshBalance();
    } finally {
      setUnlockingId(null);
    }
  }

  async function copyRecord(record: RecordRow) {
    if (!record.unlocked || !record.brn) return;
    try {
      await navigator.clipboard.writeText(formatRecord(record));
      setNotice("ডেটা কপি করা হয়েছে।");
    } catch {
      setError("কপি করা যায়নি। ব্রাউজারের clipboard permission পরীক্ষা করুন।");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  function clear() {
    setDob("");
    setBn("");
    setEn("");
    setGender("all");
    setResults([]);
    setTotal(0);
    setPages(0);
    setPage(1);
    setError("");
    setNotice("");
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="brand" href="/search"><span className="brand-mark">✓</span><span>BRN Verified<small>নিরাপদ রেকর্ড অনুসন্ধান</small></span></a>
        <nav className="app-nav" aria-label="প্রধান নেভিগেশন">
          <a className="active" href="/search">রেকর্ড খুঁজুন</a>
          <a href="/wallet">ওয়ালেট</a>
          {role === "admin" && <a href="/admin">অ্যাডমিন</a>}
        </nav>
        <div className="account-tools">
          <span className="balance-chip"><small>ভার্চুয়াল ব্যালেন্স</small><strong>{balance === null ? "—" : `৳${balance.toLocaleString("bn-BD")}`}</strong></span>
          <span className="account-name">{username}</span>
          <button className="button button-quiet" onClick={logout}>লগআউট</button>
        </div>
      </header>

      <section className="page-heading">
        <div><p className="eyebrow">অনুমোদিত অ্যাকাউন্ট</p><h1>রেকর্ড খুঁজুন</h1><p>রেকর্ডের BRN আনলক না করা পর্যন্ত গোপন থাকবে।</p></div>
        <a className="button button-secondary" href="/wallet">ওয়ালেটের ইতিহাস</a>
      </section>

      <section className="panel search-panel" aria-labelledby="search-title">
        <div className="panel-heading"><div><h2 id="search-title">অনুসন্ধানের তথ্য</h2><p>অন্তত একটি তথ্য দিন।</p></div></div>
        <form onSubmit={(event) => { event.preventDefault(); void search(1); }}>
          <div className="search-grid">
            <label>জন্মতারিখ<input value={dob} onChange={(event) => setDob(event.target.value)} placeholder="YYYY-MM-DD / DD/MM/YYYY" /></label>
            <label>বাংলা নাম<input value={bn} onChange={(event) => setBn(event.target.value)} placeholder="বাংলা নাম লিখুন" /></label>
            <label>English Name<input value={en} onChange={(event) => setEn(event.target.value)} placeholder="Name in English" /></label>
            <label>লিঙ্গ<select value={gender} onChange={(event) => setGender(event.target.value)}><option value="all">সব</option><option value="male">পুরুষ</option><option value="female">নারী</option><option value="other">অন্যান্য</option></select></label>
          </div>
          <div className="form-actions">
            <button className="button button-primary" type="submit" disabled={loading}>{loading ? <><span className="spinner" aria-hidden="true" /> খোঁজা হচ্ছে…</> : "রেকর্ড খুঁজুন"}</button>
            <button className="button button-quiet" type="button" onClick={clear}>মুছুন</button>
          </div>
        </form>
        {error && <p className="message message-error" role="alert">{error}</p>}
        {notice && <p className="message message-success" role="status">{notice}</p>}
      </section>

      <section className="results-section" aria-labelledby="results-title">
        <div className="results-heading"><div><h2 id="results-title">অনুসন্ধানের ফলাফল</h2><p>{total ? `${total.toLocaleString("bn-BD")}টি রেকর্ড` : "অনুসন্ধান করলে ফলাফল এখানে আসবে"}</p></div>
          {pages > 1 && <div className="pagination"><button className="button button-quiet" disabled={page <= 1 || loading} onClick={() => void search(page - 1)}>আগে</button><span>{page} / {pages}</span><button className="button button-quiet" disabled={page >= pages || loading} onClick={() => void search(page + 1)}>পরে</button></div>}
        </div>
        {loading ? <div className="state"><span className="spinner" aria-hidden="true" /> রেকর্ড খোঁজা হচ্ছে…</div>
          : results.length ? <div className="record-grid">{results.map((record) => (
            <article className="record-card" key={record.id}>
              <div className="record-card-top"><span className="record-status">{record.unlocked ? "আনলক হয়েছে" : "🔒 BRN সুরক্ষিত"}</span><span className="record-price">{record.unlocked ? "পরিশোধিত" : `৳${record.price}`}</span></div>
              <h3>{record.bn || record.en || "নাম দেওয়া নেই"}</h3>
              {record.bn && record.en && <p className="record-english">{record.en}</p>}
              <dl className="record-details"><div><dt>জন্মতারিখ</dt><dd>{formatDob(record.dob)}</dd></div><div><dt>লিঙ্গ</dt><dd>{record.gender || "উল্লেখ নেই"}</dd></div><div><dt>BRN</dt><dd className="record-brn">{record.unlocked ? record.brn : record.maskedBrn}</dd></div></dl>
              {record.unlocked
                ? <button className="button button-secondary record-action" onClick={() => void copyRecord(record)}>ডেটা কপি করুন</button>
                : <button className="button button-primary record-action" disabled={unlockingId === record.id} onClick={() => void unlock(record)}>{unlockingId === record.id ? <><span className="spinner" aria-hidden="true" /> আনলক হচ্ছে…</> : `রেকর্ড আনলক করুন — ৳${record.price}`}</button>}
            </article>
          ))}</div>
          : <div className="state"><span className="state-icon">⌕</span><strong>{total === 0 && (dob || bn || en) ? "কোনো রেকর্ড পাওয়া যায়নি" : "অনুসন্ধান শুরু করুন"}</strong><span>অনুসন্ধানের তথ্য দিয়ে ফলাফল দেখুন।</span></div>}
      </section>
      <footer className="app-footer">ভার্চুয়াল ব্যালেন্স শুধু অ্যাপের ভেতরের রেকর্ড আনলক করতে ব্যবহৃত হয়; নগদে উত্তোলন বা বিনিময়যোগ্য নয়।</footer>
    </main>
  );
}
