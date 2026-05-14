"use client";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/Layout";
import { api } from "@/lib/api";

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.get("/admin/dashboard/overview").then(setData).catch(console.error);
  }, []);

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <StatCard label="Monthly Cost" value={`$${(data?.totalCost || 0).toFixed(2)}`} color="blue" />
        <StatCard label="Total Requests" value={data?.totalRequests?.toLocaleString() || "0"} color="green" />
        <StatCard label="Error Rate (7d)" value={`${data?.errorRate || 0}%`} color="red" />
      </div>
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Quick Overview</h2>
        <p className="text-gray-500 text-sm">API usage and cost analytics are tracking. Create workspaces and projects to get started.</p>
      </div>
    </AdminLayout>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  const colors: Record<string, string> = {
    blue: "border-l-blue-500 bg-blue-50",
    green: "border-l-green-500 bg-green-50",
    red: "border-l-red-500 bg-red-50",
  };
  return (
    <div className={`border-l-4 p-4 rounded-r-lg ${colors[color]}`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}
