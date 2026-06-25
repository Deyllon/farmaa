import { AuthForm } from "@/components/auth-form";
import { PublicHeader } from "@/components/public-header";
import { brand } from "@/lib/brand";

export default function RegisterPage() {
  return (
    <main className="auth-shell">
      <PublicHeader active="register" />

      <section className="auth-hero">
        <div className="auth-copy">
          <p>{brand.tagline}</p>
          <h1>Criar conta na Farmaa</h1>
          <span>Cadastre-se como cliente ou farmácia para começar a operar na plataforma.</span>
        </div>

        <div className="auth-visual">
          <img src="/brand-reference.jpeg" alt="" />
        </div>
      </section>

      <div className="auth-grid">
        <AuthForm mode="register" />
      </div>
    </main>
  );
}
