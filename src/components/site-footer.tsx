import { brand } from "@/lib/brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <img src="/brand-reference.jpeg" alt="Farmaa" />
        <div>
          <strong>{brand.name}</strong>
          <span>{brand.tagline}</span>
        </div>
      </div>
    </footer>
  );
}
