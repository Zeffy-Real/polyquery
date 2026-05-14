"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";

const adminLinks = [
  { href: "/admin/dashboard", label: "仪表盘", icon: "⊞" },
  { href: "/admin/workspaces", label: "工作空间", icon: "⊡" },
];

function NavIcon({ name }: { name: string }) {
  return <span className="nav-icon">{name}</span>;
}

export function AdminSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h1>PolyQuery</h1>
        <span>管理控制台</span>
      </div>
      <nav className="sidebar-nav">
        {adminLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={pathname === link.href || pathname.startsWith(link.href + "/") ? "active" : ""}
          >
            <NavIcon name={link.icon} />
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="avatar">{user?.name?.charAt(0)?.toUpperCase() || "A"}</div>
        <div className="user-info">
          <p className="user-email">{user?.email || ""}</p>
        </div>
        <button
          onClick={logout}
          className="btn btn-ghost"
          style={{ color: "var(--gray-400)", fontSize: 12, padding: "4px 8px" }}
        >
          退出
        </button>
      </div>
    </aside>
  );
}
