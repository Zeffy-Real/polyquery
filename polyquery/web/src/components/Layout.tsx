"use client";
import { AdminSidebar } from "./Sidebar";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, login, loading } = useAuth();
  const router = useRouter();
  const tried = useRef(false);

  // 演示模式：无会话时自动使用演示账号登录
  useEffect(() => {
    if (!loading && !user && !tried.current) {
      tried.current = true;
      login("admin@polyquery.local", "admin123").catch(() => {
        router.push("/admin/login");
      });
    }
  }, [user, loading, login, router]);

  if (loading || !user) {
    return (
      <div style={{display:"flex", alignItems:"center", justifyContent:"center", minHeight:"100vh", background:"#f9fafb"}}>
        <div style={{textAlign:"center"}}>
          <div style={{width:32, height:32, borderRadius:"50%", border:"3px solid #e5e7eb", borderTopColor:"#6366f1", animation:"spin 0.8s linear infinite", margin:"0 auto 12px"}} />
          <p style={{fontSize:14, color:"#9ca3af"}}>正在加载 PolyQuery 管理后台……</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex">
      <AdminSidebar />
      <main className="flex-1 bg-gray-50 min-h-screen">{children}</main>
    </div>
  );
}
