# Tab Finder

🇧🇷 Português (BR) | [🇺🇸 English](./README.en.md)

Eu construí o Tab Finder para organizar minhas trilhas de estudo musical em arquivos JSON locais, buscar e baixar tablaturas Guitar Pro (`.gp*`) em vários sites ao mesmo tempo e abrir tudo direto no TuxGuitar. Ele roda 100% local na minha máquina, sem conta, sem nuvem e sem precisar ficar caçando arquivo espalhado no navegador.

### O que tem no app

- **Trilhas de estudo em JSON:** planos desacoplados em `./plans/*.json` validados pelo [`plans/plan.schema.json`](plans/plan.schema.json) — dá para editar na mão ou pedir para um agente gerar e importar pela tela (com botão para copiar o schema).
- **Busca paralela por instrumento:** consulta GuitarProTabs, GtpTabs, GProTab e Songsterr ao mesmo tempo (`Promise.allSettled`), priorizando arquivos `.gp*` baixáveis e filtrando por instrumento (baixo, guitarra, violão, ukulele, bateria, teclado e vocal).
- **Progresso e biblioteca local (`./tabs/`):** acompanha status (`A estudar`, `Praticando`, `Dominada`), velocidade de treino (`60%`–`100%`), notas e favoritos; faz export/import de backup em `./data/tracker.json`, upload local de `.gp*` e abre direto no **TuxGuitar** (Windows, macOS e Linux).

## Como funciona

- **Stack:** Node.js 20+, TypeScript, Fastify 5, Cheerio, suíte unitária em Vitest (4 arquivos, 43 testes) e front-end leve em HTML/JS + Tailwind.
- **Hardening local:** roda apenas em `127.0.0.1`, protege nomes de arquivo contra *path traversal* ([`src/utils/files.ts`](src/utils/files.ts)), restringe downloads e redirects a domínios HTTPS permitidos (anti-SSRF), escapa dados externos na UI contra XSS e abre o TuxGuitar com `spawn` sem shell ([`src/utils/open-tuxguitar.ts`](src/utils/open-tuxguitar.ts)).
- **Endpoints principais:**
  - `/api/plans` e `/api/plans/schema` — lista, valida, importa e remove planos em `./plans/*.json`.
  - `/api/tracker` — lê e salva progresso, notas, favoritos e vínculos em `./data/tracker.json`.
  - `/api/search` e `/api/download` — busca paralela nos portais e download validado de `.gp*` para `./tabs/`.
  - `/api/library` e `/api/open` — gerencia arquivos em `./tabs/` (listagem, upload, exclusão, abrir pasta) e abre no TuxGuitar.

## Como rodar

Pré-requisitos: Node.js >= 20, `pnpm` >= 10 e [TuxGuitar](https://www.tuxguitar.app/).

```bash
git clone https://github.com/lennontsky/tab-finder.git
cd tab-finder
pnpm install
pnpm dev            # abre em http://127.0.0.1:3000
```

Se o executável do TuxGuitar não estiver no caminho padrão do sistema, defina `TUXGUITAR_PATH` antes de iniciar (exemplo no PowerShell):

```powershell
$env:TUXGUITAR_PATH = "C:\Program Files\tuxguitar\tuxguitar.exe"
pnpm dev
```

Atalhos de validação e produção: `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm start`.

## Roadmap

- Preview de partitura/tablatura e playback MIDI direto no navegador com alphaTab antes de baixar.
- Adapter opcional do Ultimate Guitar com Playwright para buscar e baixar tabs via navegador headless.

## Outros projetos

- [`health-tracker`](https://github.com/lennontsky/health-tracker) — app familiar local-first para saúde, rotina e casa no servidor doméstico.
- [`finance-tracker`](https://github.com/lennontsky/finance-tracker) — controle financeiro self-hosted que nasceu como spin-off do `health-tracker`.
- [`homelab-bot`](https://github.com/lennontsky/homelab-bot) — bot do servidor doméstico para monitoramento, alertas e comandos no homelab.
