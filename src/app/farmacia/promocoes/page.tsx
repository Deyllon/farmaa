import { PublicHeader } from "@/components/public-header";
import { PharmacyDashboard } from "@/components/pharmacy-dashboard";

export default function PharmacyPromotionsPage() {
  return (
    <main className="app-shell">
      <PublicHeader active="dashboard" />
      <PharmacyDashboard section="promotions" />
    </main>
  );
}
