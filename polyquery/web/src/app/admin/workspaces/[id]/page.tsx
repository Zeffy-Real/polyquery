"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";
import { useParams } from "next/navigation";

export default function WorkspaceDetailPage() {
  const { id } = useParams();
  const [projects, setProjects] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState("");

  useEffect(() => {
    api.get(`/admin/workspaces/${id}/projects`).then(setProjects).catch(console.error);
  }, [id]);

  async function createProject() {
    await api.post(`/admin/workspaces/${id}/projects`, { name, defaultModel: "openai/gpt-4o-mini" });
    const updated = await api.get(`/admin/workspaces/${id}/projects`);
    setProjects(updated);
    setShowNew(false);
    setName("");
  }

  async function createKey(projectId: string) {
    const data = await api.post(`/admin/projects/${projectId}/keys`, { name: "API Key", role: "developer" });
    setNewKey(data.raw_key);
  }

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold mb-6">Projects</h1>
      {newKey && (
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-4 mb-4">
          <p className="font-semibold text-yellow-800">New API Key Created</p>
          <code className="bg-yellow-100 px-2 py-1 rounded text-sm break-all">{newKey}</code>
          <p className="text-xs text-yellow-600 mt-1">Copy this key now — it won&apos;t be shown again.</p>
          <button onClick={() => setNewKey("")} className="text-sm text-yellow-700 underline mt-2">Dismiss</button>
        </div>
      )}

      <button onClick={() => setShowNew(true)} className="bg-blue-600 text-white px-4 py-2 rounded text-sm mb-4">
        New Project
      </button>

      {showNew && (
        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Project name" className="border rounded px-3 py-2 mr-2" />
          <button onClick={createProject} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Create</button>
          <button onClick={() => setShowNew(false)} className="text-gray-500 ml-2 text-sm">Cancel</button>
        </div>
      )}

      <div className="grid gap-4">
        {projects.map((p: any) => (
          <div key={p.id} className="bg-white rounded-lg shadow p-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-semibold">{p.name}</h3>
                <p className="text-sm text-gray-400">Default: {p.default_model}</p>
              </div>
              <button onClick={() => createKey(p.id)} className="bg-green-600 text-white px-3 py-1 rounded text-sm">
                + API Key
              </button>
            </div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
