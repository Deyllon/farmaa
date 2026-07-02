import { PublicHeader } from "@/components/public-header";
import { PharmacyDashboard } from "@/components/pharmacy-dashboard";

export default function PharmacyCatalogPage() {
  return (
    <main className="app-shell">
      <PublicHeader active="dashboard" />
      <PharmacyDashboard section="catalog" />
    </main>
  );
}
