import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saasPackages, saasServices } from "@/database/schema";

export const dynamic = "force-dynamic";

const serviceDescriptions: Record<string, string> = {
  v59: "V59 React Parser ব্যবহার ও নির্ধারিত কাজ পরিচালনা।",
  make: "Make Server-এর অনুমোদিত ফিচার ব্যবহার।",
  whatsapp_bot: "WhatsApp Bot অ্যাকাউন্ট ও সার্ভিস ব্যবহার।",
};

export default async function ServicesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const services = await db.select().from(saasServices)
    .where(eq(saasServices.enabled, true))
    .orderBy(asc(saasServices.id));
  const packages = await db.select().from(saasPackages)
    .where(eq(saasPackages.enabled, true))
    .orderBy(asc(saasPackages.price));

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="brand" href="/search"><span className="brand-mark">✓</span><span>Data Stor<small>একটি অ্যাকাউন্ট, একাধিক সার্ভিস</small></span></a>
        <nav className="app-nav" aria-label="প্রধান নেভিগেশন">
          <a href="/search">BRN Search</a>
          <a className="active" href="/services">আমার সার্ভিস</a>
          <a href="/wallet">Wallet</a>
        </nav>
        <span className="account-name">{user.username}</span>
      </header>

      <section className="page-heading">
        <div><p className="eyebrow">এক অ্যাকাউন্টে সব সার্ভিস</p><h1>সার্ভিস ড্যাশবোর্ড</h1><p>প্রতিটি সার্ভিসের প্যাকেজ, মেয়াদ ও ব্যবহারসীমা আলাদাভাবে পরিচালিত হবে।</p></div>
      </section>

      <section className="service-grid" aria-label="সার্ভিস তালিকা">
        {services.map((service) => {
          const servicePackages = packages.filter((item) => item.serviceId === service.id);
          return (
            <article className="service-card" key={service.id}>
              <div className="service-card-heading">
                <span className="service-icon">{service.serviceKey === "v59" ? "V59" : service.serviceKey === "make" ? "MK" : "WA"}</span>
                <span className="service-state">সার্ভিস চালু</span>
              </div>
              <h2>{service.name}</h2>
              <p>{service.description || serviceDescriptions[service.serviceKey] || "সার্ভিসের বিবরণ"}</p>
              {servicePackages.length ? (
                <div className="service-package-list">
                  {servicePackages.map((item) => <div className="service-package" key={item.id}>
                    <strong>{item.name}</strong>
                    <span>৳{item.price.toLocaleString("bn-BD")} · {item.durationDays} দিন · {item.quotaLimit.toLocaleString("bn-BD")} ব্যবহার</span>
                  </div>)}
                </div>
              ) : <div className="service-empty">এই সার্ভিসের প্যাকেজ এখনো Admin যোগ করেননি।</div>}
              <p className="service-note">প্যাকেজ ও পেমেন্ট অনুমোদনের পর সার্ভিস অ্যাক্টিভ হবে।</p>
            </article>
          );
        })}
      </section>

      <footer className="app-footer">একই লগইন ব্যবহার করে সব সার্ভিসে প্রবেশ করা যাবে। প্রতিটি সার্ভিসের অনুমতি ও Usage আলাদা থাকবে।</footer>
    </main>
  );
}
