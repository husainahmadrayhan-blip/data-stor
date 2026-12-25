"use client";

import { useEffect, useState } from "react";
type Payment={id:number;username:string;serviceName:string;packageName:string;senderNumber:string;trxId:string;amount:number;status:string;adminNote:string|null;createdAt:string};
export default function AdminSaasPaymentsPage(){
 const [payments,setPayments]=useState<Payment[]>([]),[notes,setNotes]=useState<Record<number,string>>({});
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState<number|null>(null);
 async function load(){const r=await fetch("/api/admin/saas/payments",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"পেমেন্ট লোড হয়নি");setPayments(d.payments||[]);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 async function decide(paymentId:number,decision:"approve"|"reject"){setBusy(paymentId);setError("");setNotice("");try{const r=await fetch("/api/admin/saas/payments/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({paymentId,decision,adminNote:notes[paymentId]||""})});const d=await r.json();if(!r.ok)throw new Error(d.error||"যাচাই হয়নি");setNotice(d.message);await load();}catch(e){setError(e instanceof Error?e.message:"ত্রুটি");}finally{setBusy(null);}}
 return <main className="admin-content"><div className="admin-page-heading"><div><p className="eyebrow">SAAS MANUAL PAYMENT</p><h1>সার্ভিস পেমেন্ট যাচাই</h1><p>TrxID ও পেমেন্ট তথ্য মিলিয়ে Approve বা Reject করুন।</p></div></div>
 {error&&<p className="message message-error" role="alert">{error}</p>}{notice&&<p className="message message-success" role="status">{notice}</p>}
 <section className="admin-credit-panel panel"><div className="panel-heading"><div><h2>পেমেন্ট অনুরোধ</h2><p>Approve করলে সংশ্লিষ্ট সার্ভিসের Subscription চালু হবে।</p></div></div>
 {payments.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>তারিখ</th><th>ইউজার</th><th>সার্ভিস / প্যাকেজ</th><th>প্রেরক</th><th>TrxID</th><th>টাকা</th><th>অবস্থা</th><th>Admin নোট</th><th>সিদ্ধান্ত</th></tr></thead><tbody>{payments.map(p=><tr key={p.id}><td>{new Date(p.createdAt).toLocaleString("bn-BD")}</td><td>{p.username}</td><td>{p.serviceName} / {p.packageName}</td><td>{p.senderNumber}</td><td>{p.trxId}</td><td>৳{p.amount.toLocaleString("bn-BD")}</td><td>{p.status==="verified"?"অনুমোদিত":p.status==="rejected"?"বাতিল":"অপেক্ষমাণ"}</td><td>{p.status==="pending"?<input value={notes[p.id]||""} onChange={e=>setNotes(v=>({...v,[p.id]:e.target.value}))} placeholder="ঐচ্ছিক নোট"/>:p.adminNote||"—"}</td><td>{p.status==="pending"?<div style={{display:"flex",gap:6}}><button className="button button-primary" disabled={busy===p.id} onClick={()=>decide(p.id,"approve")}>Approve</button><button className="button button-secondary" disabled={busy===p.id} onClick={()=>decide(p.id,"reject")}>Reject</button></div>:"সম্পন্ন"}</td></tr>)}</tbody></table></div>:<div className="state">কোনো সার্ভিস পেমেন্ট নেই।</div>}
 </section></main>;
}
