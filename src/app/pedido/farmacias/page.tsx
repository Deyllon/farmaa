import { PublicHeader } from "@/components/public-header";
import { PublicOrderFlow } from "@/components/public-order-flow";

export default function PedidoFarmaciasPage() {
  return (
    <main className="app-shell">
      <PublicHeader active="order" />
      <PublicOrderFlow step="pharmacies" />
    </main>
  );
}
