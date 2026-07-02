"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { brand } from "@/lib/brand";
import { readJsonResponse } from "@/lib/http";
import type { AuthUserDto, PublicProductDto } from "@/shared/api.types";

function homeCtaHref(user: AuthUserDto | null): string {
  return user?.role === "CUSTOMER" ? "/pedido" : "/entrar";
}

export function PublicHomeExperience() {
  const [authUser, setAuthUser] = useState<AuthUserDto | null>(null);
  const [products, setProducts] = useState<PublicProductDto[]>([]);
  const marqueeProducts = products.length > 0 ? [...products, ...products] : [];

  useEffect(() => {
    const load = async () => {
      const [authResponse, productsResponse] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/products?featured=true", { cache: "no-store" })
      ]);

      const authPayload = (await readJsonResponse<{ user: AuthUserDto | null }>(authResponse)) ?? { user: null };
      const productsPayload =
        (await readJsonResponse<{ products: PublicProductDto[] }>(productsResponse)) ?? { products: [] };

      setAuthUser(authPayload.user);
      setProducts(productsPayload.products);
    };

    void load();
  }, []);

  return (
    <section className="public-home" aria-label={brand.name}>
      <div className="home-hero">
        <div className="home-copy">
          <p className="eyebrow">Pedido por entrega</p>
          <h1>{brand.name} perto de voce, com pedido rapido e sem rolagem confusa.</h1>
          <p>
            Busque produtos, compare farmacias e finalize a entrega com um fluxo separado. O endereco
            fica fora do carrinho para o pedido nao descer na tela.
          </p>

          <div className="home-actions">
            <Link className="topbar-button primary-link" href={homeCtaHref(authUser)}>
              Fazer pedido
            </Link>
          </div>
        </div>
      </div>

      <section className="panel home-products">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Catalogo</p>
            <h2>Produtos em destaque</h2>
          </div>
          <span className="panel-chip">{products.length} itens</span>
        </div>

        <div className="home-products-marquee">
          <div className="home-products-track">
            {marqueeProducts.map((product, index) => (
              <Link
                key={`${product.id}-${index}`}
                className="product-card home-product-card"
                href={authUser?.role === "CUSTOMER" ? `/pedido?product=${product.id}` : "/entrar"}
              >
                <strong>{product.name}</strong>
                <span>{product.brand || product.category}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </section>
  );
}
