import { AuthForm } from "@/components/auth-form";
import { PublicHeader } from "@/components/public-header";
import { brand } from "@/lib/brand";

export default function LoginPage() {
  return (
    <main className="auth-shell">
      <PublicHeader active="login" />

      <section className="auth-hero">
        <div className="auth-copy">
          <p>{brand.tagline}</p>
          <h1>Entrar na Farmaa</h1>
          <span>Use sua conta para acompanhar pedidos e salvar seus enderecos.</span>
        </div>
      </section>

      <div className="auth-grid">
        <AuthForm mode="login" />
      </div>
    </main>
  );
}
