# Tab Finder

> **Idioma:** **Português (BR)** | [English](./README.en.md)

Ferramenta web 100% local para gerenciar suas **Trilhas de Estudos Musicais** (em JSON desacoplado), buscar e baixar tablaturas de Guitar Pro (`.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx`) e abrir tudo diretamente no **TuxGuitar**.

---

## Visões e Recursos

1. **Início (Home):**
   - Progresso geral e resumo dinâmico de todos os planos carregados de `./plans/*.json`.
   - Painel **Estudando Agora** com atalhos diretos para abrir as tabs no TuxGuitar ou buscar online.
   - Painel **Tabs Recentes** listando os últimos arquivos baixados em `./tabs/`.
   - Busca rápida de tablaturas.
2. **Trilha de Estudos:**
   - Planos carregados dinamicamente de `./plans/*.json` + suporte a músicas personalizadas.
   - Controle de status (`A estudar`, `Praticando`, `Dominada`), velocidade de treino (`60%`, `75%`, `85%`, `100%`), notas pessoais e dicas por plano.
   - Integração direta com `./tabs/`: detecta automaticamente tablaturas já baixadas ou permite vincular qualquer arquivo local para abrir direto no **TuxGuitar**, ou disparar **Buscar & Baixar .gp** já vinculando o download à música.
   - Persistência automática do progresso e vínculos em `./data/tracker.json` (ignorado no Git) + Exportar/Importar JSON compatível com backups anteriores.
3. **Buscar Tabs:**
   - Busca paralela (`Promise.allSettled`) em **GuitarProTabs (`guitarprotabs.org`)**, **GtpTabs (`gtptabs.com`)**, **GProTab (`gprotab.net`)** e **Songsterr (`songsterr.com`)**.
   - Prioriza sempre arquivos `.gp*` baixáveis para o TuxGuitar no topo dos resultados e pelo instrumento desejado.
   - **Filtro por Instrumento (chips com contador):** *Todos*, *Baixo*, *Guitarra*, *Violão*, *Ukulele*, *Bateria*, *Teclado* e *Vocal*, pré-selecionado automaticamente de acordo com o plano da Trilha (com toggles para *"Somente baixáveis"* e *"Incluir faixas não listadas"*).
   - Após baixar um `.gp*` (ou importar um arquivo do computador via **Importar .gp**), o próprio card já exibe o botão direto **Abrir no TuxGuitar**.
4. **Minha Biblioteca (`./tabs/`):**
   - Contador dinâmico na aba, filtro instantâneo e ordenação (*Mais recentes* / *Nome A–Z*).
   - Exibe qual música da Trilha está vinculada a cada arquivo.
   - Botões para **Abrir no TuxGuitar**, **Excluir** e **Abrir pasta `./tabs`**.

---

## Como Criar Novos Planos com Outros Agentes

Os planos ficam 100% desacoplados em `./plans/*.json` seguindo o esquema oficial [`plans/plan.schema.json`](plans/plan.schema.json):

- **Via diretório:** peça para outro agente gerar um JSON seguindo `plans/plan.schema.json`, salve como `./plans/meu-plano.json` e clique em **↻ Recarregar planos** na interface.
- **Via interface web:** clique em **+ Importar Plano**, copie o JSON Schema com **Copiar JSON Schema para agente**, cole o JSON gerado e salve — o servidor valida e grava automaticamente em `./plans/`.

Campos principais de um plano:

```json
{
  "$schema": "./plan.schema.json",
  "id": "rhcp-slap-baixo",
  "name": "Red Hot Chili Peppers",
  "instrument": "Baixo",
  "accent": "emerald",
  "searchArtist": "Red Hot Chili Peppers",
  "externalLinks": ["songsterr", "ultimate-guitar"],
  "levels": {
    "1": "Nível 1: Groove e Ghost Notes"
  },
  "songs": [
    {
      "id": "rhcp-1",
      "level": 1,
      "title": "Californication",
      "metaLabel": "Álbum",
      "meta": "Californication",
      "training": "Fraseado melódico e controle de dinâmica."
    }
  ]
}
```

---

## Estrutura do Projeto

```text
tab-finder/
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json
├── .gitignore
├── README.md
├── plans/                     # Planos de estudo desacoplados (*.json)
│   ├── plan.schema.json       # JSON Schema oficial para agentes e validação
│   ├── beatles-baixo.json
│   ├── top-baixo.json
│   └── ukulele-classicos.json
├── data/                      # Progresso e vínculos da trilha (tracker.json, ignorado no Git)
├── tabs/                      # Arquivos .gp* baixados localmente (ignorado no Git)
├── public/
│   ├── index.html             # Interface unificada (Tailwind dark mode)
│   └── js/
│       └── app.js             # Lógica da interface, auto-match e persistência
└── src/
    ├── server.ts              # Servidor Fastify (API REST + arquivos estáticos)
    ├── providers/
    │   ├── types.ts
    │   ├── guitarprotabs.ts
    │   ├── gtptabs.ts
    │   ├── gprotab.ts
    │   └── songsterr.ts
    └── utils/
        ├── files.ts           # Sanitização, detecção de extensão e proteção contra path traversal
        ├── instruments.ts     # Classificação normalizada de faixas por instrumento
        ├── open-tuxguitar.ts  # Abertura no TuxGuitar e no gerenciador de arquivos do SO
        ├── plans-store.ts     # Leitura/validação/gravação de ./plans/*.json
        └── tracker-store.ts   # Leitura/escrita segura de ./data/tracker.json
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

1. Ao clicar em **Abrir no TuxGuitar**, o servidor procura o executável nesta ordem:
   - Variável de ambiente `TUXGUITAR_PATH` (caso esteja instalado em um caminho personalizado);
   - Caminhos padrão de instalação do sistema (Windows, macOS e Linux) ou comando `tuxguitar` no `PATH`;
   - Fallback para o manipulador padrão do sistema operacional (`Start-Process` no Windows, `open` no macOS, `xdg-open` no Linux).
2. Exemplo definindo caminho manual no PowerShell (Windows):

```powershell
$env:TUXGUITAR_PATH = "C:\Program Files\tuxguitar\tuxguitar.exe"
pnpm dev
```

---

## API REST

- `GET /api/plans` — Lista e valida todos os planos em `./plans/*.json`.
- `GET /api/plans/schema` — Retorna o JSON Schema oficial (`plans/plan.schema.json`).
- `POST /api/plans` — Valida e salva um novo plano JSON em `./plans/`.
- `DELETE /api/plans/:id` — Remove um plano de `./plans/` pelo `id`.
- `GET /api/tracker` e `PUT /api/tracker` — Carrega e persiste o progresso da trilha em `./data/tracker.json`.
- `GET /api/search?q=<termo>&artist=<opcional>&song=<opcional>&instrument=<opcional>` — Busca nos portais configurados e retorna resultados unificados priorizando arquivos `.gp*` baixáveis para o TuxGuitar e correspondência com o instrumento selecionado (`bass`, `guitar`, `acoustic`, `ukulele`, `drums`, `keys`, `vocals`, `strings`).
- `POST /api/download` — Baixa o binário `.gp*` para `./tabs/`.
- `GET /api/library` — Lista os arquivos salvos em `./tabs/`.
- `POST /api/library/upload` — Importa um arquivo `.gp*` local (base64) para `./tabs/` com vínculo opcional na trilha.
- `POST /api/open` — Valida o nome do arquivo contra *path traversal* e abre no TuxGuitar.
- `DELETE /api/library/:filename` — Remove um arquivo de `./tabs/` e limpa vínculos órfãos na trilha.
- `POST /api/library/open-folder` — Abre a pasta `./tabs/` no gerenciador de arquivos do sistema.

---

## Roadmap — Fase 2

- **Preview no navegador com alphaTab:** renderizar partitura/tablatura e playback MIDI diretamente na interface web antes mesmo de baixar.
- **Adapter do Ultimate Guitar com Playwright:** suporte automatizado opcional para consultar e baixar tablaturas do Ultimate Guitar em navegador headless.
