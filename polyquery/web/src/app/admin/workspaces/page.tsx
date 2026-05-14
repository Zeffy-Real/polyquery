"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";

export default function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");

  async function load() {
    try {
      const ws = await api.get<any[]>("/admin/workspaces");
      setWorkspaces(ws || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function create() {
    if (!name.trim()) return;
    try {
      await api.post("/admin/workspaces", { name: name.trim() });
      setName("");
      setShowNew(false);
      await load();
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <AdminLayout>
      <div style={{padding: "32px 40px"}}>
        <div className="section-header" style={{display:"flex", justifyContent:"space-between", alignItems:"flex-start"}}>
          <div>
            <h1>工作空间</h1>
            <p>将 AI 项目按工作空间组织。每个工作空间拥有独立的项目、API 密钥和预算。</p>
          </div>
          <button onClick={() => setShowNew(true)} className="btn btn-primary btn-lg">+ 新建工作空间</button>
        </div>

        {/* 新建工作空间对话框 */}
        {showNew && (
          <div className="modal-overlay" onClick={() => setShowNew(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h2>创建工作空间</h2>
              <div style={{marginBottom:16}}>
                <label style={{fontSize:12, fontWeight:500, display:"block", marginBottom:4}}>名称</label>
                <input
                  type="text" value={name} onChange={e => setName(e.target.value)}
                  placeholder="我的工作空间"
                  onKeyDown={e => e.key === "Enter" && create()}
                />
              </div>
              <div style={{display:"flex", gap:8, justifyContent:"flex-end"}}>
                <button onClick={() => setShowNew(false)} className="btn btn-secondary">取消</button>
                <button onClick={create} className="btn btn-primary">创建</button>
              </div>
            </div>
          </div>
        )}

        {/* 工作空间列表 */}
        {loading ? (
          <div style={{display:"flex", justifyContent:"center", padding:"60px 0"}}>
            <span className="animate-pulse" style={{color:"var(--gray-400)"}}>加载工作空间……</span>
          </div>
        ) : workspaces.length === 0 ? (
          <div className="card empty-state">
            <div className="empty-icon">&#x1F3E2;</div>
            <h3>暂无工作空间</h3>
            <p>创建第一个工作空间，开始管理 AI 项目、设置预算并生成 API 密钥。</p>
            <button onClick={() => setShowNew(true)} className="btn btn-primary">创建工作空间</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4" style={{maxWidth:800}}>
            {workspaces.map((ws: any) => (
              <div key={ws.id} className="card hover-lift" style={{padding:0, overflow:"hidden"}}>
                <div style={{display:"flex", alignItems:"center", padding:"20px 24px"}}>
                  <div style={{
                    width:48, height:48, borderRadius:12,
                    background:"var(--brand-50)", color:"var(--brand-600)",
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontSize:20, fontWeight:700, marginRight:16, flexShrink:0,
                  }}>
                    {ws.name?.charAt(0)?.toUpperCase() || "W"}
                  </div>
                  <div style={{flex:1}}>
                    <h3 style={{fontSize:16, fontWeight:600, marginBottom:2}}>{ws.name}</h3>
                    <div style={{display:"flex", gap:12, alignItems:"center"}}>
                      <span style={{fontSize:12, color:"var(--gray-400)"}}>
                        创建于 {ws.created_at?.split(" ")[0] || "—"}
                      </span>
                      <span className="badge badge-gray">速率：{ws.rate_limit}/分钟</span>
                    </div>
                  </div>
                  <div style={{display:"flex", gap:8}}>
                    <button
                      onClick={async () => {
                        const name = prompt("新项目名称：");
                        if (name) {
                          await api.post(`/admin/workspaces/${ws.id}/projects`, { name });
                          alert("项目已创建！");
                        }
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      + 新建项目
                    </button>
                    <span className="badge badge-brand">活跃</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
