import { CustomerAddressManager } from "@/components/customer-address-manager";
import { PublicHeader } from "@/components/public-header";

export default async function EnderecosPage({
  searchParams
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { returnTo } = await searchParams;

  return (
    <main className="app-shell">
      <PublicHeader />
      <CustomerAddressManager returnTo={returnTo || "/pedido"} />
    </main>
  );
}
