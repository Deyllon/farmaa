import { AdminDashboard } from "@/components/admin-dashboard";
import { PublicHeader } from "@/components/public-header";

export default function AdminPage() {
  return (
    <main className="app-shell">
      <PublicHeader active="admin" />
      <AdminDashboard />
    </main>
  );
}
