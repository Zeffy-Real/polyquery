"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const devLinks = [
  { href: "/developer", label: "概览", icon: "⊡" },
  { href: "/developer/playground", label: "Playground", icon: "⊚" },
  { href: "/developer/docs", label: "API 文档", icon: "⊟" },
  { href: "/developer/keys", label: "API 密钥", icon: "⊕" },
  { href: "/developer/stats", label: "用量统计", icon: "⊜" },
];

function NavIcon({ name }: { name: string }) {
  return <span className="nav-icon">{name}</span>;
}

export default function DeveloperLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="dev-sidebar">
        <div className="brand">
          <Link href="/developer" style={{textDecoration:"none"}}>
            <h2>PolyQuery</h2>
          </Link>
          <p>开发者门户</p>
        </div>
        <nav>
          {devLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              className={pathname === link.href ? "active" : ""}
            >
              <NavIcon name={link.icon} />
              {link.label}
            </Link>
          ))}
        </nav>
        <div style={{padding:"16px", borderTop:"1px solid var(--gray-100)", fontSize:12, color:"var(--gray-400)"}}>
          <a href="/admin/dashboard" style={{color:"var(--brand-500)"}}>管理控制台</a> &nbsp;·&nbsp; v1.0
        </div>
      </aside>
      <main className="dev-main">{children}</main>
    </div>
  );
}
