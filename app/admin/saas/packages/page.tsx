"use client";

import { useEffect, useState } from "react";

type Service = { id: number; name: string; serviceKey: string };
type Package = { id: number; serviceId: number; serviceName: string; name: string; price: number; durationDays: number; quotaLimit: number; enabled: boolean };

export default function AdminSaasPackagesPage() {
  const [services,setServices]=useState<Service[]>([]);
  const [packages,setPackages]=useState<Package[]>([]);
  const [serviceId,setServiceId]=useState("");
  const [name,setName]=useState("");
  const [price,setPrice]=useState("");
  const [days,setDays]=useState("30");
  const [quota,setQuota]=useState("100");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  async function load(){const r=await fetch("/api/admin/saas/packages",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"লোড করা যায়নি");setServices(d.services||[]);setPackages(d.packages||[]);if(!serviceId&&d.services?.length)setServiceId(String(d.services[0].id));}
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  async function submit(e:React.FormEvent){e.preventDefault();setError("");setNotice("");setBusy(true);try{const r=await fetch("/api/admin/saas/packages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({serviceId:Number(serviceId),name,price:Number(price),durationDays:Number(days),quotaLimit:Number(quota)})});const d=await r.json();if(!r.ok)throw new Error(d.error||"তৈরি হয়নি");setNotice("প্যাকেজ তৈরি হয়েছে।");setName("");setPrice("");await load();}catch(e){setError(e instanceof Error?e.message:"ত্রুটি");}finally{setBusy(false);}}
  return <main className="admin-content"><div className="admin-page-heading"><div><p className="eyebrow">SAAS PACKAGE CONTROL</p><h1>সার্ভিস প্যাকেজ</h1><p>V59, Make ও WhatsApp Bot-এর আলাদা মূল্য, মেয়াদ ও ব্যবহারসীমা নির্ধারণ করুন।</p></div></div>
    {error&&<p className="message message-error" role="alert">{error}</p>}{notice&&<p className="message message-success" role="status">{notice}</p>}
    <section className="admin-credit-panel panel"><div className="panel-heading"><div><h2>নতুন প্যাকেজ তৈরি</h2><p>মূল্য বাংলাদেশি টাকা (BDT) হিসেবে লিখুন।</p></div></div>
      <form className="admin-credit-form" onSubmit={submit}>
        <label>সার্ভিস<select required value={serviceId} onChange={e=>setServiceId(e.target.value)}>{services.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>প্যাকেজের নাম<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="যেমন: Monthly 500" /></label>
        <label>মূল্য (৳)<input required type="number" min="1" max="10000000" value={price} onChange={e=>setPrice(e.target.value)} /></label>
        <label>মেয়াদ (দিন)<input required type="number" min="1" max="3650" value={days} onChange={e=>setDays(e.target.value)} /></label>
        <label>ব্যবহারসীমা<input required type="number" min="1" max="10000000" value={quota} onChange={e=>setQuota(e.target.value)} /></label>
        <button className="button button-primary" disabled={busy||!services.length}>{busy?"তৈরি হচ্ছে…":"প্যাকেজ তৈরি করুন"}</button>
      </form>
    </section>
    <section className="admin-credit-panel panel"><div className="panel-heading"><div><h2>বর্তমান প্যাকেজ</h2></div></div>
      {packages.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>সার্ভিস</th><th>প্যাকেজ</th><th>মূল্য</th><th>মেয়াদ</th><th>ব্যবহারসীমা</th><th>অবস্থা</th></tr></thead><tbody>{packages.map(p=><tr key={p.id}><td>{p.serviceName}</td><td>{p.name}</td><td>৳{p.price.toLocaleString("bn-BD")}</td><td>{p.durationDays} দিন</td><td>{p.quotaLimit.toLocaleString("bn-BD")}</td><td>{p.enabled?"চালু":"বন্ধ"}</td></tr>)}</tbody></table></div>:<div className="state">এখনো প্যাকেজ তৈরি হয়নি।</div>}
    </section>
  </main>;
}
