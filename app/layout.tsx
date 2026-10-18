import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "BRN Verified Data Search", description: "Search records imported into your authorized database." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="bn"><body>{children}</body></html>;
}
