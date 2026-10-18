"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
type RecordRow = { brn: string; dob: string; bn: string; en: string; gender: string };
type Stats = { total: number; male: number; female: number; other: number };
export default function Home() {
  const router = useRouter();
  const [accessReady, setAccessReady] = useState(false);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("user");
  useEffect(() => { fetch("/api/auth/me", { cache: "no-store" }).then(async r => { if (!r.ok) { router.replace("/login"); return; } const d = await r.json(); setUsername(d.user.username); setRole(d.user.role); setAccessReady(true); }).catch(() => router.replace("/login")); }, [router]);
  async function lockNow() { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); }
  const [brn, setBrn] = useState(""); const [dob, setDob] = useState(""); const [bn, setBn] = useState(""); const [en, setEn] = useState(""); const [gender, setGender] = useState("all");
  const [stats, setStats] = useState<Stats>({ total: 0, male: 0, female: 0, other: 0 });
  const [results, setResults] = useState<RecordRow[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(1); const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(false); const [searched, setSearched] = useState(false); const [error, setError] = useState(""); const [copiedBrn, setCopiedBrn] = useState("");
  function formatRecord(r: RecordRow) {
    const rawDob = String(r.dob ?? "").slice(0, 10);
    const dobMatch = rawDob.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const formattedDob = dobMatch ? `${dobMatch[3]}/${dobMatch[2]}/${dobMatch[1]}` : rawDob;
    return `Ubrn: ${r.brn}\nDob: ${formattedDob}\n\n${r.bn || ""}\n${r.en || ""}\n\nGender: ${(r.gender || "").toUpperCase()}`;
  }
  async function copyRecord(r: RecordRow) {
    try { await navigator.clipboard.writeText(formatRecord(r)); setCopiedBrn(r.brn); window.setTimeout(() => setCopiedBrn(current => current === r.brn ? "" : current), 1800); }
    catch { setError("কপি করা যায়নি। ব্রাউজারের clipboard permission পরীক্ষা করুন।"); }
  }
  useEffect(() => { fetch("/api/stats", { cache: "no-store" }).then(r => r.json()).then(setStats).catch(() => {}); }, []);
  async function search(nextPage = 1) {
    if (![brn, dob, bn, en].some(v => v.trim())) { setError("BRN, জন্মতারিখ অথবা নাম লিখুন।"); return; }
    setLoading(true); setError(""); setSearched(true);
    try {
      const q = new URLSearchParams({ brn, dob, bn, en, gender, page: String(nextPage), limit: "50" });
      const response = await fetch(`/api/search?${q}`, { cache: "no-store" }); const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Search failed");
      setResults(data.results); setTotal(data.total); setPage(data.page); setPages(data.pages);
    } catch (e) { setError(e instanceof Error ? e.message : "Search failed"); setResults([]); }
    finally { setLoading(false); }
  }
  function clear() { setBrn(""); setDob(""); setBn(""); setEn(""); setGender("all"); setResults([]); setTotal(0); setPages(0); setSearched(false); setError(""); setPage(1); }
  if (!accessReady) return <main className="auth-shell"><div className="auth-card"><h1>Checking secure access…</h1><p>অনুমতি যাচাই করা হচ্ছে।</p></div></main>;
  return <main className="shell">
    <header className="topbar"><div className="brandmark">✓</div><div className="brand"><h1>BRN Verified Data Search</h1><p>Birth Registration Records</p></div><span className="status"><i/> DATABASE SEARCH</span><div className="session-tools"><span>{username}</span>{role === "admin" && <button onClick={() => router.push("/admin")}>Admin Panel</button>}<button onClick={lockNow}>Lock</button></div></header>
    <section className="hero"><div><span className="eyebrow">SMART RECORD SEARCH</span><h2>Verified Birth Record Search</h2><p>BRN, DOB, বাংলা নাম, English Name এবং Gender দিয়ে রেকর্ড খুঁজুন</p></div>
      <div className="stats"><div className="stat"><strong>{stats.total.toLocaleString()}</strong><span>Total Records</span></div><div className="stat"><strong>{stats.male.toLocaleString()}</strong><span>Male</span></div><div className="stat"><strong>{stats.female.toLocaleString()}</strong><span>Female</span></div></div></section>
    <section className="search-card"><div className="form-grid">
      <label>17 Digit BRN<input value={brn} onChange={e=>setBrn(e.target.value.replace(/\D/g, "").slice(0,17))} onKeyDown={e=>e.key==="Enter"&&search(1)} placeholder="১৭ ডিজিট BRN লিখুন" inputMode="numeric"/></label>
      <label>Date of Birth<input value={dob} onChange={e=>setDob(e.target.value)} onKeyDown={e=>e.key==="Enter"&&search(1)} placeholder="YYYY-MM-DD অথবা DD/MM/YYYY"/></label>
      <label>বাংলা নাম<input value={bn} onChange={e=>setBn(e.target.value)} onKeyDown={e=>e.key==="Enter"&&search(1)} placeholder="বাংলা নাম লিখুন"/></label>
      <label>English Name<input value={en} onChange={e=>setEn(e.target.value)} onKeyDown={e=>e.key==="Enter"&&search(1)} placeholder="English name লিখুন"/></label>
      <label>Gender<select value={gender} onChange={e=>setGender(e.target.value)}><option value="all">All Gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
    </div><div className="actions"><button className="primary" onClick={()=>search(1)} disabled={loading}>{loading?"Searching…":"⌕  SEARCH RECORDS"}</button><button className="secondary" onClick={clear}>CLEAR</button></div><p className="hint">শুধুমাত্র অনুমোদিত ও বৈধ উদ্দেশ্যে রেকর্ড অনুসন্ধান করুন।</p>{error&&<p className="error">{error}</p>}</section>
    <section className="results-card"><div className="result-head"><div><h3>Search Results</h3><p>{searched?`${total.toLocaleString()}টি ফলাফল পাওয়া গেছে`:"সার্চ করলে ফলাফল এখানে দেখা যাবে"}</p></div>{pages>1&&<div className="pagination"><button disabled={page<=1||loading} onClick={()=>search(page-1)}>‹</button><span>{page} / {pages}</span><button disabled={page>=pages||loading} onClick={()=>search(page+1)}>›</button></div>}</div>
      {loading?<div className="state">রেকর্ড খোঁজা হচ্ছে…</div>:results.length>0?<div className="table-wrap"><table><thead><tr><th>BRN</th><th>Date of Birth</th><th>বাংলা নাম</th><th>English Name</th><th>Gender</th><th>Copy</th></tr></thead><tbody>{results.map(r=><tr key={r.brn}><td className="mono">{r.brn}</td><td>{(() => { const d=String(r.dob ?? "").slice(0,10).match(/^(\d{4})-(\d{2})-(\d{2})$/); return d ? `${d[3]}/${d[2]}/${d[1]}` : r.dob; })()}</td><td>{r.bn||"—"}</td><td>{r.en||"—"}</td><td><span className={`gender ${r.gender.toLowerCase()}`}>{r.gender||"—"}</span></td><td><button className="secondary" onClick={() => copyRecord(r)}>{copiedBrn === r.brn ? "✓ Copied" : "Copy format"}</button></td></tr>)}</tbody></table></div>:<div className="state"><div className="empty-icon">⌕</div><b>{searched?"কোনো রেকর্ড পাওয়া যায়নি":"Search ready"}</b><span>{searched?"অনুসন্ধানের তথ্য পরিবর্তন করে আবার চেষ্টা করুন":"BRN, DOB অথবা নাম লিখে শুরু করুন"}</span></div>}
    </section><footer>BRN Verified Data Search · Next.js · Database-backed search</footer>
  </main>;
}
