"use client";
import { useEffect, useState } from "react";

interface KeyInfo {
  id: string;
  name: string;
  key_prefix: string;
  role: string;
  is_active: number;
  created_at: string;
  last_used_at: string | null;
  raw_key?: string;
}

const ROLE_LABELS: Record<string, string> = {
  developer: "开发者",
  viewer: "查看者",
  member: "成员",
  admin: "管理员",
  owner: "拥有者",
};

export default function KeysPage() {
  const [keys, setKeys] = useState<KeyInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("developer");
  const [newKeyRaw, setNewKeyRaw] = useState("");
  const [copied, setCopied] = useState("");
  const [token, setToken] = useState("");

  async function fetchKeys(t: string) {
    try {
      const ws = await fetch("http://localhost:3001/admin/workspaces", {
        headers: { Authorization: `Bearer ${t}` },
      }).then(r => r.json());
      if (!ws?.[0]?.id) return;
      const projs = await fetch(`http://localhost:3001/admin/workspaces/${ws[0].id}/projects`, {
        headers: { Authorization: `Bearer ${t}` },
      }).then(r => r.json());
      if (!projs?.[0]?.id) return;
      const k = await fetch(`http://localhost:3001/admin/projects/${projs[0].id}/keys`, {
        headers: { Authorization: `Bearer ${t}` },
      }).then(r => r.json());
      setKeys(k || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetch("http://localhost:3001/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@polyquery.local", password: "admin123" }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.token) {
          setToken(data.token);
          fetchKeys(data.token);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  async function createKey() {
    if (!newName || !token) return;
    try {
      const ws = await fetch("http://localhost:3001/admin/workspaces", {
        headers: { Authorization: `Bearer ${token}` },
      }).then(r => r.json());
      const projs = await fetch(`http://localhost:3001/admin/workspaces/${ws[0].id}/projects`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then(r => r.json());
      const result = await fetch(`http://localhost:3001/admin/projects/${projs[0].id}/keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: newName, role: newRole }),
      }).then(r => r.json());
      setNewKeyRaw(result.raw_key || "");
      setShowCreate(false);
      setNewName("");
      await fetchKeys(token);
    } catch (e) {
      console.error(e);
    }
  }

  async function revokeKey(id: string) {
    if (!token || !confirm("确认撤销此密钥？撤销后无法恢复。")) return;
    await fetch(`http://localhost:3001/admin/api-keys/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    await fetchKeys(token);
  }

  function copyKey(raw: string) {
    navigator.clipboard.writeText(raw);
    setCopied(raw);
    setTimeout(() => setCopied(""), 2000);
  }

  return (
    <div>
      <div className="section-header" style={{display:"flex", justifyContent:"space-between", alignItems:"flex-start"}}>
        <div>
          <h1>API 密钥管理</h1>
          <p>管理用于访问 PolyQuery 网关的 API 密钥。密钥按项目进行权限控制。</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn btn-primary">+ 新建密钥</button>
      </div>

      {/* 新建密钥对话框 */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>创建 API 密钥</h2>
            <div style={{display:"flex", flexDirection:"column", gap:12}}>
              <div>
                <label style={{fontSize:12, fontWeight:500, display:"block", marginBottom:4}}>名称</label>
                <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="我的 API 密钥" />
              </div>
              <div>
                <label style={{fontSize:12, fontWeight:500, display:"block", marginBottom:4}}>角色</label>
                <select value={newRole} onChange={e => setNewRole(e.target.value)}>
                  <option value="developer">开发者</option>
                  <option value="viewer">查看者</option>
                  <option value="member">成员</option>
                </select>
              </div>
              <div style={{display:"flex", gap:8, justifyContent:"flex-end", marginTop:8}}>
                <button onClick={() => setShowCreate(false)} className="btn btn-secondary">取消</button>
                <button onClick={createKey} className="btn btn-primary">创建</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 新密钥展示 */}
      {newKeyRaw && (
        <div className="card p-4 mb-6 animate-fade-in" style={{borderLeft:"4px solid var(--green-500)", background:"var(--green-50)"}}>
          <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
            <div>
              <p style={{fontSize:12, fontWeight:600, color:"var(--green-600)", marginBottom:4}}>密钥已创建 —— 请立即保存，此密钥仅显示一次！</p>
              <code style={{fontSize:13, fontFamily:"monospace", userSelect:"all"}}>{newKeyRaw}</code>
            </div>
            <button onClick={() => copyKey(newKeyRaw)} className={`copy-btn ${copied === newKeyRaw ? "copied" : ""}`}>
              {copied === newKeyRaw ? "已复制！" : "复制"}
            </button>
          </div>
        </div>
      )}

      {/* 密钥列表 */}
      {loading ? (
        <div className="card p-6 text-center">
          <span className="animate-pulse" style={{color:"var(--gray-400)"}}>加载密钥列表……</span>
        </div>
      ) : keys.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">&#x1F511;</div>
          <h3>暂无 API 密钥</h3>
          <p>创建你的第一个 API 密钥，即可向 PolyQuery 网关发送请求。</p>
          <button onClick={() => setShowCreate(true)} className="btn btn-primary">创建密钥</button>
        </div>
      ) : (
        <div className="card" style={{overflow:"hidden"}}>
          <table>
            <thead>
              <tr>
                <th>名称</th>
                <th>密钥前缀</th>
                <th>角色</th>
                <th>状态</th>
                <th>创建时间</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key: KeyInfo) => (
                <tr key={key.id}>
                  <td><span style={{fontWeight:500}}>{key.name}</span></td>
                  <td><code style={{fontSize:12, color:"var(--gray-500)"}}>{key.key_prefix}...</code></td>
                  <td><span className="badge badge-brand">{ROLE_LABELS[key.role] || key.role}</span></td>
                  <td><span className={`badge ${key.is_active ? "badge-green" : "badge-red"}`}>{key.is_active ? "活跃" : "已撤销"}</span></td>
                  <td><span style={{fontSize:12, color:"var(--gray-400)"}}>{key.created_at?.split(" ")[0]}</span></td>
                  <td>
                    {key.is_active ? (
                      <button onClick={() => revokeKey(key.id)} className="btn btn-ghost btn-sm" style={{color:"var(--red-400)"}}>撤销</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
