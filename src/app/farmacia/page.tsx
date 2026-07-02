import { PublicHeader } from "@/components/public-header";
import { PharmacyDashboard } from "@/components/pharmacy-dashboard";

export default function PharmacyPage() {
  return (
    <main className="app-shell">
      <PublicHeader active="dashboard" />
      <PharmacyDashboard section="overview" />
    </main>
  );
}
