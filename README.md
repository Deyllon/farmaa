# Farmaa

PWA monolitico para entrega de farmacia, com SSR, PostgreSQL, Prisma e base offline-first.

## Stack

- Next.js + TypeScript
- PostgreSQL + Prisma
- Docker Compose para app e banco
- PWA com manifesto, icones e service worker inicial

## Rodando localmente

```bash
npm install
cp .env.example .env
docker compose up -d db
npm run db:migrate
npm run dev
```

Abra `http://localhost:3000`.

## Scripts

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Segurança

Dados pessoais sensiveis serao tratados em colunas criptografadas nas proximas etapas. Senhas devem ser armazenadas apenas como hash Argon2id, nunca como texto puro ou criptografia reversivel.
