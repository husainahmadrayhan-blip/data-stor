"use client";

import { useEffect, useState } from "react";

type Service={id:number;serviceKey:string;name:string;description:string;enabled:boolean};
type Package={id:number;serviceId:number;name:string;price:number;durationDays:number;quotaLimit:number};
type Payment={id:number;trxId:string;amount:number;status:string;adminNote:string|null;createdAt:string;serviceName:string;packageName:string};
export default function ServicesPage(){
 const [services,setServices]=useState<Service[]>([]),[packages,setPackages]=useState<Package[]>([]);
 const [payments,setPayments]=useState<Payment[]>([]),[paymentNumber,setPaymentNumber]=useState("01747697869");
 const [packageId,setPackageId]=useState(""),[senderNumber,setSenderNumber]=useState(""),[trxId,setTrxId]=useState("");
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 async function load(){const [s,p]=await Promise.all([fetch("/api/saas/services",{cache:"no-store"}),fetch("/api/saas/payments",{cache:"no-store"})]);const sd=await s.json(),pd=await p.json();if(!s.ok)throw new Error(sd.error||"সার্ভিস লোড হয়নি");if(!p.ok)throw new Error(pd.error||"পেমেন্ট লোড হয়নি");setServices(sd.services||[]);setPackages(sd.packages||[]);setPayments(pd.requests||[]);setPaymentNumber(pd.paymentNumber||"01747697869");if(!packageId&&sd.packages?.length)setPackageId(String(sd.packages[0].id));}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function submit(e:React.FormEvent){e.preventDefault();setError("");setNotice("");setBusy(true);try{const r=await fetch("/api/saas/payments",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageId:Number(packageId),senderNumber,trxId})});const d=await r.json();if(!r.ok)throw new Error(d.error||"পেমেন্ট জমা হয়নি");setNotice(d.message);setSenderNumber("");setTrxId("");await load();}catch(e){setError(e instanceof Error?e.message:"পেমেন্ট জমা হয়নি");}finally{setBusy(false);}}
 const selected=packages.find(p=>String(p.id)===packageId);
 return <main className="app-shell"><header className="app-header"><a className="brand" href="/search"><span className="brand-mark">✓</span><span>Data Stor<small>একটি অ্যাকাউন্ট, একাধিক সার্ভিস</small></span></a><nav className="app-nav" aria-label="প্রধান নেভিগেশন"><a href="/search">BRN Search</a><a className="active" href="/services">আমার সার্ভিস</a><a href="/wallet">Wallet</a></nav></header>
 <section className="page-heading"><div><p className="eyebrow">ONE ACCOUNT · THREE SERVICES</p><h1>সার্ভিস ড্যাশবোর্ড</h1><p>একই অ্যাকাউন্টে V59, Make Server ও WhatsApp Bot-এর প্যাকেজ কিনুন। প্রতিটি সার্ভিসের অনুমতি ও ব্যবহারসীমা আলাদা।</p></div></section>
 {error&&<p className="message message-error" role="alert">{error}</p>}{notice&&<p className="message message-success" role="status">{notice}</p>}
 <section className="service-grid">{services.map(s=><article className="service-card" key={s.id}><div className="service-card-heading"><span className="service-icon">{s.serviceKey==="v59"?"V59":s.serviceKey==="make"?"MK":"WA"}</span><span className="service-state">প্যাকেজ উপলভ্য</span></div><h2>{s.name}</h2><p>{s.description}</p><div className="service-package-list">{packages.filter(p=>p.serviceId===s.id).map(p=><div className="service-package" key={p.id}><strong>{p.name} · ৳{p.price.toLocaleString("bn-BD")}</strong><span>{p.durationDays} দিন · {p.quotaLimit.toLocaleString("bn-BD")} ব্যবহার</span></div>)}</div>{!packages.some(p=>p.serviceId===s.id)&&<div className="service-empty">Admin এখনো প্যাকেজ যোগ করেননি।</div>}</article>)}</section>
 <section className="panel transaction-panel"><div className="panel-heading"><div><h2>প্যাকেজ কিনুন</h2><p>পেমেন্ট জমা দেওয়ার পর Admin ম্যানুয়ালি যাচাই করবেন।</p></div></div>
 {packages.length?<form className="admin-credit-form" onSubmit={submit}><label>প্যাকেজ<select required value={packageId} onChange={e=>setPackageId(e.target.value)}>{packages.map(p=><option key={p.id} value={p.id}>{services.find(s=>s.id===p.serviceId)?.name} — {p.name} · ৳{p.price}</option>)}</select></label>
 {selected&&<p className="service-note">পরিশোধযোগ্য: ৳{selected.price.toLocaleString("bn-BD")} · মেয়াদ {selected.durationDays} দিন · {selected.quotaLimit} ব্যবহার</p>}
 <div className="wallet-info"><strong>পেমেন্ট নম্বর: {paymentNumber}</strong><span>এই নম্বরে নির্ধারিত পরিমাণ পাঠিয়ে Sender Number ও TrxID দিন। QR ছবি যুক্ত করতে Vercel-এ NEXT_PUBLIC_SAAS_PAYMENT_QR_URL সেট করুন।</span></div>
 <label>প্রেরক মোবাইল নম্বর<input required value={senderNumber} onChange={e=>setSenderNumber(e.target.value)} placeholder="01XXXXXXXXX"/></label><label>Transaction ID<input required value={trxId} onChange={e=>setTrxId(e.target.value)} placeholder="TrxID"/></label>
 <button className="button button-primary" disabled={busy||!packageId}>{busy?"জমা হচ্ছে…":"পেমেন্ট যাচাইয়ের জন্য জমা দিন"}</button><p className="service-note">Admin অনুমোদন না করা পর্যন্ত সার্ভিস চালু হবে না। একই Transaction ID দ্বিতীয়বার গ্রহণ করা হবে না।</p></form>:<div className="state">প্যাকেজ কেনার জন্য Admin-এর প্যাকেজ যোগ করা প্রয়োজন।</div>}
 </section>
 <section className="panel transaction-panel"><div className="panel-heading"><div><h2>আমার SaaS পেমেন্ট</h2></div></div>{payments.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>সময়</th><th>সার্ভিস</th><th>প্যাকেজ</th><th>TrxID</th><th>পরিমাণ</th><th>অবস্থা</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td>{new Date(p.createdAt).toLocaleString("bn-BD")}</td><td>{p.serviceName}</td><td>{p.packageName}</td><td>{p.trxId}</td><td>৳{p.amount.toLocaleString("bn-BD")}</td><td>{p.status==="verified"?"অনুমোদিত":p.status==="rejected"?"বাতিল":"অপেক্ষমাণ"}</td></tr>)}</tbody></table></div>:<div className="state">এখনো কোনো SaaS পেমেন্ট জমা হয়নি।</div>}</section>
 <footer className="app-footer">BRN Search ও বিদ্যমান Wallet থেকে SaaS Subscription আলাদা রাখা হয়েছে।</footer></main>;
}
