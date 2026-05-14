"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";
import Link from "next/link";

export default function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => { api.get("/admin/workspaces").then(setWorkspaces).catch(console.error); }, []);

  async function create() {
    await api.post("/admin/workspaces", { name });
    const updated = await api.get("/admin/workspaces");
    setWorkspaces(updated);
    setShowNew(false);
    setName("");
  }

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Workspaces</h1>
        <button onClick={() => setShowNew(true)} className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700">
          New Workspace
        </button>
      </div>

      {showNew && (
        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Workspace name" className="border rounded px-3 py-2 mr-2" />
          <button onClick={create} className="bg-blue-600 text-white px-4 py-2 rounded text-sm">Create</button>
          <button onClick={() => setShowNew(false)} className="text-gray-500 ml-2 text-sm">Cancel</button>
        </div>
      )}

      <div className="grid gap-4">
        {workspaces.map((ws: any) => (
          <Link key={ws.id} href={`/admin/workspaces/${ws.id}`} className="bg-white rounded-lg shadow p-4 hover:shadow-md transition block">
            <h3 className="font-semibold">{ws.name}</h3>
            <p className="text-sm text-gray-400">Rate limit: {ws.rate_limit} req/min</p>
          </Link>
        ))}
      </div>
    </AdminLayout>
  );
}
