"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function StatsPage() {
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    api.get("/admin/dashboard/overview").then(setStats).catch(console.error);
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Usage Statistics</h1>
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Total Requests</p>
          <p className="text-2xl font-bold">{stats?.totalRequests?.toLocaleString() || "0"}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Monthly Cost</p>
          <p className="text-2xl font-bold">${(stats?.totalCost || 0).toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Error Rate</p>
          <p className="text-2xl font-bold">{stats?.errorRate || 0}%</p>
        </div>
      </div>
    </div>
  );
}
