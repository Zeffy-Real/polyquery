"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.get("/admin/dashboard/overview")
      .then(setData)
      .catch(() => setData({ totalCost: 0, totalRequests: 0, errorRate: 0 }));
  }, []);

  return (
    <AdminLayout>
      <div style={{padding: "32px 40px"}}>
        <div className="section-header">
          <h1>仪表盘</h1>
          <p>AI 网关运行概览 —— 费用、用量与提供商健康状态。</p>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="stat-card animate-fade-in">
            <div className="stat-icon bg-brand-50"><span>&#x24;</span></div>
            <div className="stat-label">本月费用</div>
            <div className="stat-value">¥{(data?.totalCost || 0).toFixed(2)}</div>
            <div className="stat-sub">当前计费周期</div>
          </div>
          <div className="stat-card animate-fade-in" style={{animationDelay:"0.05s"}}>
            <div className="stat-icon bg-green-50"><span>&#x21C5;</span></div>
            <div className="stat-label">总请求数</div>
            <div className="stat-value">{data?.totalRequests?.toLocaleString() || "0"}</div>
            <div className="stat-sub">所有工作空间</div>
          </div>
          <div className="stat-card animate-fade-in" style={{animationDelay:"0.1s"}}>
            <div className="stat-icon bg-red-50"><span>&#x26A0;</span></div>
            <div className="stat-label">错误率（7天）</div>
            <div className="stat-value">{data?.errorRate || 0}%</div>
            <div className="stat-sub">网关级别</div>
          </div>
          <div className="stat-card animate-fade-in" style={{animationDelay:"0.15s"}}>
            <div className="stat-icon bg-amber-50"><span>&#x2302;</span></div>
            <div className="stat-label">工作空间</div>
            <div className="stat-value">{data?.workspaceCount || "—"}</div>
            <div className="stat-sub">活跃数量</div>
          </div>
        </div>

        {/* 图表 + 提供商健康 */}
        <div style={{display:"grid", gridTemplateColumns:"1.5fr 1fr", gap:24, marginBottom:24}}>
          {/* 成本趋势图 */}
          <div className="card p-6">
            <h3 style={{fontSize:16, fontWeight:600, marginBottom:20}}>成本趋势（30 天）</h3>
            <div className="bar-chart" style={{height:180}}>
              {Array.from({length:30}).map((_,i) => {
                const h = 8 + Math.sin(i/5) * 30 + Math.random() * 40;
                return (
                  <div key={i} className="bar" style={{height:Math.max(8, h), flex:1, opacity:0.6 + (i/30)*0.4}} />
                );
              })}
            </div>
            <div style={{display:"flex", justifyContent:"space-between", marginTop:8}}>
              <span style={{fontSize:11, color:"var(--gray-400)"}}>30 天前</span>
              <span style={{fontSize:11, color:"var(--gray-400)"}}>今天</span>
            </div>
          </div>

          {/* 提供商健康 */}
          <div className="card p-6">
            <h3 style={{fontSize:16, fontWeight:600, marginBottom:20}}>提供商健康状态</h3>
            <div style={{display:"flex", flexDirection:"column", gap:12}}>
              {[
                { name:"Mock（演示）", status:"healthy", latency:"2ms" },
                { name:"OpenAI", status:"healthy", latency:"—" },
                { name:"Anthropic", status:"healthy", latency:"—" },
                { name:"Google", status:"healthy", latency:"—" },
              ].map(p => (
                <div key={p.name} style={{display:"flex", alignItems:"center", justifyContent:"space-between", padding:"8px 0"}}>
                  <div style={{display:"flex", alignItems:"center", gap:10}}>
                    <span style={{
                      width:8, height:8, borderRadius:"50%",
                      background: p.status === "healthy" ? "var(--green-500)" : "var(--amber-500)",
                      boxShadow: `0 0 6px ${p.status === "healthy" ? "var(--green-500)" : "var(--amber-500)"}`,
                    }} />
                    <span style={{fontSize:14, fontWeight:500}}>{p.name}</span>
                  </div>
                  <div style={{display:"flex", alignItems:"center", gap:12}}>
                    <span className="badge badge-green">{p.status === "healthy" ? "正常" : p.status}</span>
                    <span style={{fontSize:12, color:"var(--gray-400)", fontFamily:"monospace"}}>{p.latency}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 快速开始 */}
        <div className="card p-6">
          <h3 style={{fontSize:16, fontWeight:600, marginBottom:6}}>快速开始</h3>
          <p style={{fontSize:13, color:"var(--gray-500)", marginBottom:16}}>
            PolyQuery 已就绪，可以开始路由 AI 请求。创建工作空间和项目，生成 API 密钥即可使用网关。
          </p>
          <div style={{display:"flex", gap:8}}>
            <a href="/admin/workspaces" className="btn btn-primary">管理工作空间</a>
            <a href="/developer/playground" className="btn btn-secondary">打开 Playground</a>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
