# Tab Finder

Ferramenta web 100% local para buscar, baixar e organizar tablaturas de Guitar Pro (`.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx`) com foco no estudo de baixo no **TuxGuitar**.

---

## Recursos da V1

- **Busca paralela agregada (`Promise.allSettled`):** consulta múltiplos portais simultaneamente sem que a falha de um interrompa os outros:
  - **GuitarProTabs (`guitarprotabs.org`):** extrai título, artista, formato do arquivo e lista de instrumentos, identificando automaticamente faixas de baixo (`Tem Baixo`).
  - **GProTab (`gprotab.net`):** busca por música e fallback inteligente no catálogo do artista para consultas combinadas (ex.: `Beatles Come Together`).
  - **Songsterr (`songsterr.com`):** consulta a API de busca e identifica faixas de baixo; caso retorne bloqueio de política (`HTTP 403 ERR_ACCESS_POLICY`), exibe link direto para abrir a busca no navegador.
- **Download direto para `./tabs/`:** resolve o link final, valida o binário (magic bytes e proteção contra respostas HTML/SSRF), sanitiza o nome do arquivo e salva localmente preservando a extensão correta.
- **Biblioteca local e abertura no TuxGuitar:** lista as tablaturas já baixadas em `./tabs/` e abre diretamente no TuxGuitar (ou no aplicativo padrão do sistema operacional).

---

## Estrutura do Projeto

```text
tab-finder/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
├── .gitignore
├── README.md
├── tabs/                  # Arquivos .gp* baixados localmente (ignorado no Git)
├── public/
│   └── index.html         # Interface web minimalista (dark mode)
└── src/
    ├── server.ts          # Servidor Fastify (API REST + arquivos estáticos)
    ├── providers/
    │   ├── types.ts       # Interfaces compartilhadas
    │   ├── guitarprotabs.ts
    │   ├── gprotab.ts
    │   └── songsterr.ts
    └── utils/
        ├── files.ts       # Sanitização, detecção de extensão e proteção contra path traversal
        └── open-tuxguitar.ts
```

---

## Como Rodar Localmente

### Pré-requisitos

- **Node.js** `>= 20`
- **pnpm** `>= 10`
- **TuxGuitar** instalado para abrir as tablaturas localmente

### Instalação e Execução

```bash
pnpm install
pnpm dev
```

Acesse no navegador: **http://127.0.0.1:3000**

Para build de produção e checagem de tipos:

```bash
pnpm typecheck
pnpm build
pnpm start
```

---

## Configuração com o TuxGuitar

1. Ao clicar em **Abrir no TuxGuitar** na seção *Minha Biblioteca Local*, o servidor procura o executável do TuxGuitar nesta ordem:
   - Variável de ambiente `TUXGUITAR_PATH` (caso esteja instalado em um caminho personalizado);
   - Caminhos padrão de instalação do sistema (Windows, macOS e Linux) ou comando `tuxguitar` no `PATH`;
   - Fallback para o manipulador padrão do sistema operacional (`Start-Process` no Windows, `open` no macOS, `xdg-open` no Linux) — basta associar as extensões `.gp`, `.gp3`, `.gp4`, `.gp5` e `.gpx` ao TuxGuitar.
2. Exemplo definindo caminho manual no PowerShell (Windows):

```powershell
$env:TUXGUITAR_PATH = "C:\Program Files\tuxguitar\tuxguitar.exe"
pnpm dev
```

---

## API REST

- `GET /api/search?q=<termo>` — Busca nos portais configurados e retorna resultados unificados priorizando tablaturas com faixa de baixo.
- `POST /api/download` — Baixa o binário `.gp*` para `./tabs/`.
- `GET /api/library` — Lista os arquivos salvos em `./tabs/`.
- `POST /api/open` — Valida o nome do arquivo contra path traversal e abre no TuxGuitar.

---

## Roadmap — Fase 2

- **Preview no navegador com alphaTab:** renderizar partitura/tablatura e playback MIDI diretamente na interface web antes mesmo de baixar.
- **Adapter do Ultimate Guitar com Playwright:** suporte automatizado opcional para consultar e baixar tablaturas do Ultimate Guitar em navegador headless.
