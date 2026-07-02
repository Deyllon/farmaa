import { PublicOrderFlow } from "@/components/public-order-flow";
import { PublicHeader } from "@/components/public-header";

export default function PedidoPage() {
  return (
    <main className="app-shell">
      <PublicHeader active="order" />
      <PublicOrderFlow step="browse" />
    </main>
  );
}
