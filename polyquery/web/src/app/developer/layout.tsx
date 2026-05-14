"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const devLinks = [
  { href: "/developer", label: "Home", icon: "🏠" },
  { href: "/developer/docs", label: "API Docs", icon: "📖" },
  { href: "/developer/playground", label: "Playground", icon: "🧪" },
  { href: "/developer/keys", label: "API Keys", icon: "🔑" },
  { href: "/developer/stats", label: "Usage", icon: "📈" },
];

export default function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="w-56 bg-white border-r border-gray-200 p-4">
        <div className="mb-6">
          <Link href="/developer" className="text-lg font-bold">PolyQuery</Link>
          <p className="text-xs text-gray-400">Developer Portal</p>
        </div>
        <nav>
          {devLinks.map(link => (
            <Link key={link.href} href={link.href}
              className={`flex items-center gap-2 px-3 py-2 rounded mb-1 text-sm ${
                pathname === link.href ? "bg-gray-100 font-medium" : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <span>{link.icon}</span> {link.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
