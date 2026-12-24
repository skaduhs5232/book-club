# Clube do Livro Social

Aplicação web responsiva (mobile-first), acolhedora e acessível (**WCAG 2.1 AA**) para clubes do livro entre amigos, desenvolvida com **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Radix UI**, **Firebase Auth (Google)** e **Cloud Firestore** em tempo real.

## Principais Funcionalidades

- **Clubes & Convites Rápidos:** Criação de clubes, troca rápida entre múltiplos clubes e convite por link (`/convite/CODIGO`) ou código curto de 6 caracteres.
- **Busca Open-Source de Livros (`/api/books/search`):** Autocomplete federado combinando **Open Library API** (busca por título, autor e geral + mediana de páginas + capas), **BrasilAPI ISBN v1 (CBL / Mercado Editorial)** para edições brasileiras e **Inventaire / Wikidata**, além de cadastro manual em 1 clique com upload otimizado em WebP ou capa tipográfica editorial automática.
- **Trilha Coletiva de Leitura & Check-in em 1 Toque:** Barra horizontal coletiva com avatares posicionados proporcionalmente ao percentual lido, agrupamento inteligente anti-sobreposição (`Popover` interativo), atualização rápida (`+10`, `+25`, `+50 págs`, `Concluí!` ou `%`) e *vibes*/reações sem spoilers.
- **Prazos, Encontro & Alertas Inteligentes de Ritmo:** Contagem regressiva natural até o encontro, cálculo automático de páginas/dia e pedidos colaborativos de prorrogação de prazo (aprovação por maioria simples do grupo ou 1 clique de quem criou o clube).
- **Lista de Desejos, Roleta Intercalada ao Vivo & Estante do Clube:** Algoritmo round-robin embaralhado com prevenção linear e circular de adjacência do mesmo participante, giro sincronizado em tempo real via Firestore e arquivamento automático dos livros anteriores na *Estante do Clube*.
- **5 Temas Editoriais Completos:** *Biblioteca Clássica*, *Café Literário*, *Jardim Botânico*, *Noite de Leitura (Dark)* e *Caderno Minimal* com troca instantânea sem reload e pares tipográficos dedicados do Google Fonts.

## Executando Localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000`.

## Testes Automatizados e Build

```bash
npm run typecheck
npm run test
npm run build
```

## Configuração no Firebase (`bookclub-15938`) e Deploy na Vercel

1. **Firebase Authentication:** No Console do Firebase → *Authentication → Sign-in method*, ative o provedor **Google**.
2. **Cloud Firestore & Regras:** Crie o banco Cloud Firestore e publique o conteúdo de [`firestore.rules`](./firestore.rules) na aba *Rules* (ou execute `npx firebase-tools deploy --only firestore:rules --project bookclub-15938`).
3. **Vercel:** Configure as variáveis de ambiente listadas em [`.env.example`](./.env.example) no painel da Vercel e adicione o domínio gerado (`seu-app.vercel.app`) em *Firebase Console → Authentication → Settings → Authorized domains*.
