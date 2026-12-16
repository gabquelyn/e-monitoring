import Link from "next/link";
import "./globals.css";

export const metadata = {
  title: "E-Monitoring",
  description: "Browser-based session monitoring with on-device face analysis and event analytics.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <header className="h-16 border-b border-slate-600 flex items-center justify-between px-6 bg-[#1E293B]">
          <span className="font-semibold text-cyan-400">E-Monitoring</span>
          <nav className="flex gap-6 text-sm">
            <Link href="/" className="hover:text-cyan-400">Monitor</Link>
            <Link href="/analytics" className="hover:text-cyan-400">Analytics</Link>
          </nav>
        </header>
        <main className="p-6">{children}</main>
      </body>
    </html>
  );
}
