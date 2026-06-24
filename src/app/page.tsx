import { brand } from "@/lib/brand";

const nearbyPharmacies = [
  {
    name: "Farmácia Central",
    eta: "25-35 min",
    distance: "1,4 km",
    status: "Aberta"
  },
  {
    name: "Drogaria Avenida",
    eta: "30-45 min",
    distance: "2,1 km",
    status: "Aberta"
  }
];

export default function HomePage() {
  return (
    <main className="app-shell">
      <header className="topbar" aria-label="Farmaa">
        <a className="brand-mark" href="/">
          <img src="/icons/icon.svg" alt="" width="42" height="42" />
          <span>{brand.name}</span>
        </a>
        <nav className="topbar-actions" aria-label="Acesso">
          <a href="/entrar">Entrar</a>
          <a className="primary-link" href="/farmacias/cadastro">
            Sou farmácia
          </a>
        </nav>
      </header>

      <section className="search-band" aria-labelledby="search-title">
        <div className="search-copy">
          <p>{brand.tagline}</p>
          <h1 id="search-title">Encontre produtos de farmácias perto de você</h1>
        </div>

        <form className="search-panel" action="/buscar">
          <label htmlFor="q">Produto</label>
          <div className="search-row">
            <input
              id="q"
              name="q"
              type="search"
              placeholder="Digite o nome do produto"
              autoComplete="off"
            />
            <button type="submit">Buscar</button>
          </div>
          <label htmlFor="location">Entrega</label>
          <input
            id="location"
            name="location"
            type="text"
            placeholder="Informe bairro, rua ou CEP"
            autoComplete="street-address"
          />
        </form>
      </section>

      <section className="content-grid" aria-label="Resumo">
        <div className="status-panel">
          <h2>Farmácias próximas</h2>
          <div className="pharmacy-list">
            {nearbyPharmacies.map((pharmacy) => (
              <article className="pharmacy-item" key={pharmacy.name}>
                <div>
                  <h3>{pharmacy.name}</h3>
                  <p>
                    {pharmacy.distance} • {pharmacy.eta}
                  </p>
                </div>
                <span>{pharmacy.status}</span>
              </article>
            ))}
          </div>
        </div>

        <aside className="assurance-panel" aria-label="Compromissos Farmaa">
          <div>
            <strong>Qualidade</strong>
            <span>Farmácias aprovadas antes de vender.</span>
          </div>
          <div>
            <strong>Entrega rápida</strong>
            <span>Estimativa baseada na distância até você.</span>
          </div>
          <div>
            <strong>Pedido seguro</strong>
            <span>Estoque reservado antes da confirmação.</span>
          </div>
        </aside>
      </section>
    </main>
  );
}
