import { expect, test, type Page } from "@playwright/test";

function randomDigits(length: number): string {
  return Array.from({ length }, () => Math.floor(Math.random() * 10)).join("");
}

function generateValidCnpj(): string {
  const base = randomDigits(12);

  const checkDigit = (digits: string, factors: number[]) => {
    const total = factors.reduce((sum, factor, index) => sum + Number(digits[index]) * factor, 0);
    const remainder = total % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const first = checkDigit(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = checkDigit(`${base}${first}`, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

  return `${base}${first}${second}`;
}

async function expectSharedChrome(page: Page) {
  await expect(page.getByRole("link", { name: "Farmaa" })).toBeVisible();
  await expect(page.locator("footer.site-footer")).toBeVisible();
}

async function horizontalBounds(page: Page, selector: string) {
  return page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect();

    return { left: rect.left, right: rect.right };
  });
}

async function registerCustomerViaApi(page: Page) {
  const suffix = Date.now().toString().slice(-8);
  await page.goto("/");

  const result = await page.evaluate(async ({ suffix, phone }) => {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `Cliente ${suffix}`,
        email: `cliente.${suffix}@example.com`,
        phone: `5532${phone}`,
        phoneDdd: "32",
        phoneNumber: phone,
        password: "SenhaForte@123",
        accountType: "customer",
        address: {
          label: "Casa",
          postalCode: "36010000",
          street: "Rua Halfeld",
          number: "100",
          complement: "Sala 1",
          district: "Centro",
          city: "Juiz de Fora",
          state: "MG",
          latitude: -21.761,
          longitude: -43.3496
        }
      })
    });

    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: response.ok, error: payload.error ?? null };
  }, { suffix, phone: `9${randomDigits(8)}` });

  expect(result.ok, result.error ?? "customer registration failed").toBe(true);
}

async function registerPharmacyViaApi(page: Page) {
  const suffix = Date.now().toString().slice(-8);
  const whatsapp = `9${randomDigits(8)}`;
  await page.goto("/");

  const result = await page.evaluate(async ({ suffix, whatsapp, cnpj }) => {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `farmacia.${suffix}@example.com`,
        phone: `5532${whatsapp}`,
        phoneDdd: "32",
        phoneNumber: whatsapp,
        password: "SenhaForte@123",
        accountType: "pharmacy",
        pharmacyName: `Farmacia ${suffix}`,
        pharmacyCnpj: cnpj,
        pharmacyWhatsapp: `5532${whatsapp}`,
        address: {
          label: "Loja",
          postalCode: "36010000",
          street: "Rua Halfeld",
          number: "100",
          complement: "Loja 2",
          district: "Centro",
          city: "Juiz de Fora",
          state: "MG",
          latitude: -21.761,
          longitude: -43.3496
        }
      })
    });

    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: response.ok, error: payload.error ?? null };
  }, { suffix, whatsapp, cnpj: generateValidCnpj() });

  expect(result.ok, result.error ?? "pharmacy registration failed").toBe(true);
}

async function registerAdminViaApi(page: Page) {
  const suffix = Date.now().toString().slice(-8);
  const password = "SenhaForte@123";
  await page.goto("/");

  const bootstrapResult = await page.evaluate(async ({ suffix, password, phone }) => {
    const response = await fetch("/api/admin/bootstrap", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-bootstrap-token": "bootstrap-secret-token"
      },
      body: JSON.stringify({
        email: `admin.${suffix}@example.com`,
        name: `Admin ${suffix}`,
        phone: `5532${phone}`,
        password
      })
    });

    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: response.ok, error: payload.error ?? null, email: `admin.${suffix}@example.com` };
  }, { suffix, password, phone: `9${randomDigits(8)}` });

  expect(bootstrapResult.ok, bootstrapResult.error ?? "admin bootstrap failed").toBe(true);

  const loginResult = await page.evaluate(async ({ email, password }) => {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: email, password })
    });

    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: response.ok, error: payload.error ?? null };
  }, { email: bootstrapResult.email, password });

  expect(loginResult.ok, loginResult.error ?? "admin login failed").toBe(true);
}

async function createExtraAddressesViaApi(page: Page, count: number) {
  const result = await page.evaluate(async ({ count }) => {
    const results = [];

    for (let index = 1; index <= count; index += 1) {
      const response = await fetch("/api/addresses/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: `Endereco ${index}`,
          postalCode: "36010000",
          street: `Rua Teste ${index}`,
          number: String(index),
          city: "Juiz de Fora",
          state: "MG",
          latitude: -21.761 - index / 10000,
          longitude: -43.3496 - index / 10000
        })
      });

      results.push(response.ok);
    }

    return results;
  }, { count });

  expect(result.every(Boolean), "extra address creation failed").toBe(true);
}

test("mobile customer order pages render shared chrome and order surfaces", async ({ page }) => {
  await registerCustomerViaApi(page);

  await page.goto("/pedido");
  await page.waitForSelector(".flow-shell");
  await expectSharedChrome(page);
  await expect(page.getByText("Escolha os itens do pedido")).toBeVisible();

  await page.evaluate(async () => {
    const [productsResponse, addressesResponse] = await Promise.all([
      fetch("/api/products?status=ACTIVE&featured=true"),
      fetch("/api/addresses/me", { cache: "no-store" })
    ]);

    const productsPayload = (await productsResponse.json()) as { products: Array<{ id: string; name: string; brand: string | null; category: string }> };
    const addressesPayload = (await addressesResponse.json()) as { addresses: Array<{ id: string }> };
    const product = productsPayload.products[0];
    const address = addressesPayload.addresses[0];

    window.sessionStorage.setItem(
      "farmaa:mobile-order-draft",
      JSON.stringify({
        selectedAddressId: address?.id ?? null,
        items: product
          ? [
              {
                productId: product.id,
                productName: product.name,
                productSubtitle: product.brand || product.category,
                quantity: 1
              }
            ]
          : [],
        resolvedItems: []
      })
    );
  });

  await page.goto("/pedido/farmacias");
  await page.waitForSelector(".flow-shell");
  await expectSharedChrome(page);
  await expect(page.getByText("Escolha quem entrega tudo")).toBeVisible();
});

test("mobile order address picker shows current address and limits drawer choices", async ({ page }) => {
  await registerCustomerViaApi(page);
  await createExtraAddressesViaApi(page, 5);

  await page.goto("/pedido");
  await page.waitForSelector(".flow-shell");

  await expect(page.getByText("Endereco do pedido")).toBeVisible();
  await expect(page.getByRole("button", { name: "Trocar endereco" })).toBeVisible();

  await page.getByRole("button", { name: "Trocar endereco" }).click();
  await expect(page.getByRole("dialog", { name: "Trocar endereco" })).toBeVisible();
  await expect(page.locator(".address-drawer-panel .drawer-item")).toHaveCount(3);
});

test("mobile pharmacy pages render footer and primary surfaces", async ({ page }) => {
  await registerPharmacyViaApi(page);

  const assertions: Array<[string, string]> = [
    ["/farmacia", "Itens publicados"],
    ["/farmacia/novo-produto", "Criar produto e preco inicial"],
    ["/farmacia/pedidos", "Pedidos pendentes"],
    ["/farmacia/promocoes", "Escolha um produto para ajustar o preco"]
  ];

  for (const [path, heading] of assertions) {
    await page.goto(path);
    await page.waitForSelector(".pharmacy-home");
    await expectSharedChrome(page);
    await expect(page.getByText(heading)).toBeVisible();
  }
});

test("mobile pharmacy dashboard keeps drawer navigation, aligned summary cards and footer gutter", async ({ page }) => {
  await registerPharmacyViaApi(page);

  await page.goto("/farmacia");
  await page.waitForSelector(".pharmacy-home");

  await expect(page.getByRole("navigation", { name: "Navegacao da farmacia" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Deslogar" })).toBeVisible();

  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu da farmacia" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Painel" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Novo produto" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pedidos" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Promocoes" })).toBeVisible();

  const cards = await page.locator(".dashboard-stats--pharmacy .stat-card").evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();

      return { x: rect.x, y: rect.y, width: rect.width };
    })
  );

  expect(cards).toHaveLength(3);
  expect(Math.abs(cards[0]!.y - cards[1]!.y)).toBeLessThan(4);
  expect(Math.abs(cards[1]!.y - cards[2]!.y)).toBeLessThan(4);
  expect(Math.abs(cards[0]!.width - cards[1]!.width)).toBeLessThan(2);
  expect(Math.abs(cards[1]!.width - cards[2]!.width)).toBeLessThan(2);

  const shellAlignment = await page.evaluate(() => {
    const shell = document.querySelector("main.app-shell");
    const footer = document.querySelector(".site-footer__inner");

    if (!(shell instanceof HTMLElement) || !(footer instanceof HTMLElement)) {
      return null;
    }

    const shellRect = shell.getBoundingClientRect();
    const footerRect = footer.getBoundingClientRect();

    return {
      leftDelta: Math.abs(shellRect.left - footerRect.left),
      rightDelta: Math.abs(shellRect.right - footerRect.right)
    };
  });

  expect(shellAlignment).not.toBeNull();
  expect(shellAlignment?.leftDelta ?? Number.POSITIVE_INFINITY).toBeLessThan(1);
  expect(shellAlignment?.rightDelta ?? Number.POSITIVE_INFINITY).toBeLessThan(1);
});

test("desktop home, login and register keep the same centered shell gutter", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto("/farmacia");
  await page.waitForSelector("main.app-shell");
  const pharmacyShell = await horizontalBounds(page, "main.app-shell");

  await page.goto("/");
  await page.waitForSelector("main.home-shell");
  const homeShell = await horizontalBounds(page, "main.home-shell");

  await page.goto("/entrar");
  await page.waitForSelector(".auth-hero");
  const loginHero = await horizontalBounds(page, ".auth-hero");
  const loginGrid = await horizontalBounds(page, ".auth-grid");

  await page.goto("/cadastro");
  await page.waitForSelector(".auth-hero");
  const registerHero = await horizontalBounds(page, ".auth-hero");
  const registerGrid = await horizontalBounds(page, ".auth-grid");

  expect(Math.abs(pharmacyShell.left - homeShell.left)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.right - homeShell.right)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.left - loginHero.left)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.right - loginHero.right)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.left - loginGrid.left)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.right - loginGrid.right)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.left - registerHero.left)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.right - registerHero.right)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.left - registerGrid.left)).toBeLessThan(1);
  expect(Math.abs(pharmacyShell.right - registerGrid.right)).toBeLessThan(1);
});

test("register page requires password confirmation on desktop and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/cadastro");
  await page.waitForSelector(".auth-form");

  await expect(page.getByLabel("Senha")).toBeVisible();
  await expect(page.getByLabel("Confirmar senha")).toBeVisible();

  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/cadastro");
  await page.waitForSelector(".auth-form");

  await page.getByLabel("Nome").fill("Cliente Teste");
  await page.getByLabel("Email").fill("cliente.teste@example.com");
  await page.getByPlaceholder("DDD").fill("32");
  await page.getByPlaceholder("Numero").fill("999999999");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByLabel("Senha")).toBeVisible();
  await expect(page.getByLabel("Confirmar senha")).toBeVisible();

  await page.getByLabel("Senha").fill("SenhaForte@123");
  await page.getByLabel("Confirmar senha").fill("SenhaForte@321");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("As senhas nao coincidem.")).toBeVisible();
});

test("mobile register advances to address without submitting early", async ({ page }) => {
  await page.goto("/cadastro");
  await page.waitForSelector(".auth-form");

  await page.getByLabel("Nome").fill("Cliente Teste");
  await page.getByLabel("Email").fill("cliente.endereco@example.com");
  await page.getByPlaceholder("DDD").fill("32");
  await page.getByPlaceholder("Numero").fill("999999999");
  await page.getByRole("button", { name: "Continuar" }).click();

  await page.getByLabel("Senha").fill("SenhaForte@123");
  await page.getByLabel("Confirmar senha").fill("SenhaForte@123");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("Onde voce recebe o pedido")).toBeVisible();
  await expect(page.getByText("Informe o seu endereco.")).toHaveCount(0);
});

test("admin logout returns to the public home instead of keeping the admin dashboard", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await registerAdminViaApi(page);

  await page.goto("/admin");
  await page.waitForSelector(".admin-shell");
  await expect(page.getByText("Painel administrativo da Farmaa")).toBeVisible();

  await page.getByRole("button", { name: "Deslogar" }).click();

  await page.waitForURL("/");
  await page.waitForSelector("main.home-shell");
  await expect(page.getByText("Pedido por entrega")).toBeVisible();
  await expect(page.getByText("Painel administrativo da Farmaa")).toHaveCount(0);
});
