"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";

const adminLinks = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/admin/workspaces", label: "Workspaces", icon: "🏢" },
  { href: "/admin/logs", label: "Logs", icon: "📋" },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="w-64 bg-gray-900 text-white min-h-screen flex flex-col">
      <div className="p-4 border-b border-gray-700">
        <h1 className="text-xl font-bold">PolyQuery</h1>
        <span className="text-xs text-gray-400">AI Gateway</span>
      </div>
      <nav className="flex-1 p-2">
        {adminLinks.map((link) => (
          <Link key={link.href} href={link.href}
            className={`flex items-center gap-2 px-3 py-2 rounded mb-1 text-sm transition-colors ${
              pathname.startsWith(link.href) ? "bg-blue-600 text-white" : "text-gray-300 hover:bg-gray-800"
            }`}
          >
            <span>{link.icon}</span>
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-gray-700">
        <p className="text-sm text-gray-400">{user?.email}</p>
        <button onClick={logout} className="text-xs text-red-400 hover:text-red-300 mt-1">Logout</button>
      </div>
    </aside>
  );
}
