"use client";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@polyquery.local");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      router.push("/admin/dashboard");
    } catch (err: any) {
      setError(err.message || "登录失败");
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #0f0f23 0%, #1e1b4b 40%, #1e1040 60%, #0f0f23 100%)",
      position: "relative",
      overflow: "hidden",
    }}>
      {/* 背景光晕 */}
      <div style={{
        position: "absolute", top: "-20%", left: "-10%",
        width: 600, height: 600, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", bottom: "-20%", right: "-5%",
        width: 500, height: 500, borderRadius: "50%",
        background: "radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      <div style={{
        background: "rgba(255,255,255,0.03)",
        backdropFilter: "blur(24px)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 16,
        padding: "40px 36px",
        width: "100%",
        maxWidth: 420,
        position: "relative",
        zIndex: 1,
      }}>
        <div style={{textAlign:"center", marginBottom:32}}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: "linear-gradient(135deg, var(--brand-500), #7c3aed)",
            display: "flex", alignItems:"center", justifyContent:"center",
            margin: "0 auto 16px",
          }}>
            <span style={{fontSize:22}}>&#x25A3;</span>
          </div>
          <h1 style={{fontSize:22, fontWeight:700, color:"#fff", letterSpacing:"-0.02em", marginBottom:4}}>PolyQuery 管理后台</h1>
          <p style={{fontSize:13, color:"var(--gray-400)"}}>登录以管理你的 AI 网关</p>
        </div>

        {error && (
          <div style={{
            background:"rgba(239,68,68,0.15)", border:"1px solid rgba(239,68,68,0.3)",
            color:"var(--red-400)", padding:"10px 14px", borderRadius:8, marginBottom:16, fontSize:13,
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{marginBottom:18}}>
            <label style={{fontSize:12, fontWeight:500, color:"var(--gray-300)", display:"block", marginBottom:6}}>邮箱</label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)}
              className="input-dark"
              style={{background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.1)", color:"#fff", borderRadius:8, padding:"10px 14px"}}
              placeholder="admin@polyquery.local"
            />
          </div>
          <div style={{marginBottom:24}}>
            <label style={{fontSize:12, fontWeight:500, color:"var(--gray-300)", display:"block", marginBottom:6}}>密码</label>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)}
              className="input-dark"
              style={{background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.1)", color:"#fff", borderRadius:8, padding:"10px 14px"}}
              placeholder="请输入密码"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{
              width:"100%", padding:"12px 0", borderRadius:8, fontSize:15, fontWeight:600,
              background:"linear-gradient(135deg, var(--brand-500), #7c3aed)",
              border:"none",
            }}
          >
            {loading ? "登录中……" : "登 录"}
          </button>
        </form>

        <p style={{textAlign:"center", fontSize:12, color:"var(--gray-500)", marginTop:20}}>
          演示账号：admin@polyquery.local / admin123
        </p>
      </div>
    </div>
  );
}
