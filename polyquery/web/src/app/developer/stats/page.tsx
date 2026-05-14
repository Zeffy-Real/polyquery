"use client";
import { useEffect, useState } from "react";

export default function StatsPage() {
  const [stats, setStats] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    fetch("http://localhost:3001/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@polyquery.local", password: "admin123" }),
    })
      .then(r => r.json())
      .then(async data => {
        if (data.token) {
          const dash = await fetch("http://localhost:3001/admin/dashboard/overview", {
            headers: { Authorization: `Bearer ${data.token}` },
          }).then(r => r.json());
          setStats(dash);
          const l = await fetch("http://localhost:3001/admin/logs?limit=10", {
            headers: { Authorization: `Bearer ${data.token}` },
          }).then(r => r.json());
          setLogs(Array.isArray(l) ? l : l.logs || []);
        }
      })
      .catch(console.error);
  }, []);

  return (
    <div>
      <div className="section-header">
        <h1>用量统计</h1>
        <p>监控所有项目和工作空间的 API 使用量、费用和性能指标。</p>
      </div>

      {/* 概览卡片 */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="stat-card">
          <div className="stat-icon bg-brand-50"><span>&#x21C5;</span></div>
          <div className="stat-label">总请求数</div>
          <div className="stat-value">{stats?.totalRequests?.toLocaleString() || "0"}</div>
          <div className="stat-sub">历史累计</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-green-50"><span>&#x24;</span></div>
          <div className="stat-label">总费用</div>
          <div className="stat-value">¥{(stats?.totalCost || 0).toFixed(2)}</div>
          <div className="stat-sub">人民币 · 所有项目</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-red-50"><span>&#x26A0;</span></div>
          <div className="stat-label">错误率</div>
          <div className="stat-value">{stats?.errorRate || 0}%</div>
          <div className="stat-sub">最近 7 天</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon bg-amber-50"><span>&#x26A1;</span></div>
          <div className="stat-label">平均延迟</div>
          <div className="stat-value">{stats?.avgLatencyMs || "—"}</div>
          <div className="stat-sub">毫秒</div>
        </div>
      </div>

      {/* 使用量柱状图（模拟） */}
      <div className="card p-6 mb-6">
        <h3 style={{fontSize:16, fontWeight:600, marginBottom:20}}>请求量（最近 7 天）</h3>
        <div className="bar-chart">
          {["周一","周二","周三","周四","周五","周六","周日"].map((day, i) => {
            const h = 20 + Math.random() * 80;
            return (
              <div key={day} style={{display:"flex", flexDirection:"column", alignItems:"center", flex:1}}>
                <div className="bar" style={{height: h, width:"100%", maxWidth:48}} />
                <span className="bar-label">{day}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 最近请求日志 */}
      <div className="card" style={{overflow:"hidden"}}>
        <div style={{padding:"16px 20px", borderBottom:"1px solid var(--gray-100)"}}>
          <h3 style={{fontSize:16, fontWeight:600}}>最近请求</h3>
        </div>
        {logs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">&#x1F4CB;</div>
            <h3>暂无使用数据</h3>
            <p>开始使用网关后，API 请求记录将显示在这里。</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>时间</th>
                <th>模型</th>
                <th>Token 数</th>
                <th>费用</th>
                <th>延迟</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log: any, i: number) => (
                <tr key={i}>
                  <td style={{fontSize:12, color:"var(--gray-400)"}}>{log.created_at || "—"}</td>
                  <td><code style={{fontSize:12}}>{log.model || "—"}</code></td>
                  <td>{log.prompt_tokens != null ? log.prompt_tokens + (log.completion_tokens || 0) : "—"}</td>
                  <td>{log.cost != null ? `¥${Number(log.cost).toFixed(6)}` : "—"}</td>
                  <td>{log.latency_ms != null ? `${log.latency_ms}ms` : "—"}</td>
                  <td><span className={`badge ${log.status === "success" ? "badge-green" : "badge-red"}`}>{log.status === "success" ? "成功" : log.status || "—"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
