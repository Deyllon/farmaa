import { PublicHeader } from "@/components/public-header";
import { PharmacyDashboard } from "@/components/pharmacy-dashboard";

export default function PharmacyNewProductPage() {
  return (
    <main className="app-shell">
      <PublicHeader active="dashboard" />
      <PharmacyDashboard section="new-product" />
    </main>
  );
}
