import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveGProTabDownloadUrl, searchGProTab } from './providers/gprotab.js';
import { resolveGtpTabsDownloadUrl, searchGtpTabs } from './providers/gtptabs.js';
import {
  resolveGuitarProTabsDownloadUrl,
  searchGuitarProTabs,
} from './providers/guitarprotabs.js';
import { searchSongsterr } from './providers/songsterr.js';
import type {
  BassStatus,
  LibraryFile,
  ProviderSearchResult,
  ProviderStatus,
  SearchInput,
  TabResult,
  TabSource,
} from './providers/types.js';
import {
  ALLOWED_EXTENSIONS,
  DEFAULT_MAX_REDIRECT_HOPS,
  detectExtensionFromBuffer,
  extractFilenameFromDisposition,
  extractValidExtension,
  fetchSafeDownload,
  isProbablyHtml,
  resolveSafeTabPath,
  sanitizeFilename,
  UnsafeDownloadUrlError,
  validateDownloadUrl,
} from './utils/files.js';
import {
  type InstrumentCategory,
  parseInstrumentCategory,
} from './utils/instruments.js';
import { openFolderInOS, openInTuxGuitar } from './utils/open-tuxguitar.js';
import {
  deletePlanFile,
  loadAllPlans,
  PLAN_SLUG_REGEX,
  savePlanFile,
} from './utils/plans-store.js';
import {
  loadTrackerState,
  saveTrackerState,
  unlinkFilenameFromTracker,
} from './utils/tracker-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.resolve(PROJECT_ROOT, 'public');
const TABS_DIR = path.resolve(PROJECT_ROOT, 'tabs');
const DATA_DIR = path.resolve(PROJECT_ROOT, 'data');
const TRACKER_FILE = path.join(DATA_DIR, 'tracker.json');
const PLANS_DIR = path.resolve(PROJECT_ROOT, 'plans');
const PLAN_SCHEMA_FILE = path.join(PLANS_DIR, 'plan.schema.json');

const USER_AGENT = 'TabFinder/1.0 (+local-tool)';

export const DEFAULT_HOST = '127.0.0.1';
export const MIN_TAB_BYTES = 100;
export const MAX_TAB_BYTES = 25 * 1024 * 1024; // 25 MiB
export const GLOBAL_BODY_LIMIT = 1 * 1024 * 1024; // 1 MiB
export const UPLOAD_BODY_LIMIT = Math.ceil((MAX_TAB_BYTES * 4) / 3) + 64 * 1024; // ~33.4 MiB for 25 MiB Base64 + JSON envelope
export const MAX_REDIRECT_HOPS = DEFAULT_MAX_REDIRECT_HOPS;

export interface ServerOptions {
  logger?: boolean;
  tabsDir?: string;
  dataDir?: string;
  plansDir?: string;
}

function matchesProviderHost(hostname: string, rootDomain: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === rootDomain || lower === `www.${rootDomain}`;
}

interface DownloadBody {
  pageUrl?: string;
  downloadUrl?: string;
  title?: string;
  artist?: string;
  source?: TabSource;
  fileFormat?: string;
}

interface OpenBody {
  filename?: string;
}

interface UploadBody {
  filename?: string;
  contentBase64?: string;
  linkSongId?: string;
}

const BASS_PRIORITY: Record<BassStatus, number> = {
  confirmed: 2,
  unknown: 1,
  none: 0,
};

function instrumentMatchPriority(
  item: TabResult,
  targetInstrument?: InstrumentCategory
): number {
  if (!targetInstrument) {
    return BASS_PRIORITY[item.bassStatus];
  }
  if (item.instrumentCategories.includes(targetInstrument)) return 2;
  if (!item.instrumentsKnown) return 1;
  return 0;
}

export async function buildServer(options: ServerOptions = {}) {
  const tabsDir = path.resolve(options.tabsDir ?? TABS_DIR);
  const dataDir = path.resolve(options.dataDir ?? DATA_DIR);
  const trackerFile = path.join(dataDir, 'tracker.json');
  const plansDir = path.resolve(options.plansDir ?? PLANS_DIR);
  const planSchemaFile = options.plansDir
    ? path.join(plansDir, 'plan.schema.json')
    : PLAN_SCHEMA_FILE;

  const ensureLocalTabsDir = async (): Promise<void> => {
    await fs.mkdir(tabsDir, { recursive: true });
  };

  await ensureLocalTabsDir();

  const app = Fastify({
    logger: options.logger ?? true,
    bodyLimit: GLOBAL_BODY_LIMIT,
  });

  await app.register(fastifyStatic, {
    root: PUBLIC_DIR,
    prefix: '/',
  });

  app.get('/api/health', async () => {
    return { ok: true, tabsDir };
  });

  app.get<{ Querystring: { q?: string; artist?: string; song?: string; instrument?: string } }>(
    '/api/search',
    async (request, reply) => {
      const query = (request.query.q ?? '').trim();
      const artist = (request.query.artist ?? '').trim() || undefined;
      const song = (request.query.song ?? '').trim() || undefined;
      const instrument = parseInstrumentCategory(request.query.instrument);

      if (query.length < 2) {
        return reply.code(400).send({
          error: 'Informe ao menos 2 caracteres no parâmetro q.',
        });
      }

      const searchInput: SearchInput = { query, artist, song, instrument };
      const providerOrder: TabSource[] = ['guitarprotabs', 'gtptabs', 'gprotab', 'songsterr'];
      const settled = await Promise.allSettled([
        searchGuitarProTabs(searchInput),
        searchGtpTabs(searchInput),
        searchGProTab(searchInput),
        searchSongsterr(searchInput),
      ]);

      const results: TabResult[] = [];
      const providers: ProviderStatus[] = [];

      settled.forEach((outcome, index) => {
        const source = providerOrder[index];
        if (outcome.status === 'fulfilled') {
          const data: ProviderSearchResult = outcome.value;
          results.push(...data.results);
          providers.push({
            source: data.source,
            ok: data.status === 'ok',
            count: data.results.length,
            status: data.status,
            message: data.message,
            manualSearchUrl: data.manualSearchUrl,
          });
        } else {
          providers.push({
            source,
            ok: false,
            count: 0,
            status: 'error',
            message:
              outcome.reason instanceof Error
                ? outcome.reason.message
                : 'Falha inesperada ao consultar portal.',
          });
        }
      });

      // Ukulele smart fallback when primary search finds no explicit ukulele tabs
      if (
        instrument === 'ukulele' &&
        !results.some((r) => r.instrumentCategories.includes('ukulele')) &&
        !query.toLowerCase().includes('ukulele')
      ) {
        const ukeInput: SearchInput = {
          query: `${query} ukulele`,
          artist,
          song: song ? `${song} ukulele` : undefined,
          instrument,
        };
        const ukeSettled = await Promise.allSettled([
          searchGuitarProTabs(ukeInput),
          searchGProTab(ukeInput),
        ]);
        const seenUrls = new Set(results.map((r) => r.pageUrl));

        for (const outcome of ukeSettled) {
          if (outcome.status !== 'fulfilled') continue;
          const extra = outcome.value;
          for (const item of extra.results) {
            if (seenUrls.has(item.pageUrl)) continue;
            seenUrls.add(item.pageUrl);
            results.push(item);
          }
          const providerEntry = providers.find((p) => p.source === extra.source);
          if (providerEntry) {
            providerEntry.count = results.filter((r) => r.source === extra.source).length;
          }
        }
      }

      // Prioritize downloadable .gp files for TuxGuitar first, then target instrument match
      results.sort((a, b) => {
        const dlDiff = Number(b.downloadable) - Number(a.downloadable);
        if (dlDiff !== 0) return dlDiff;
        return (
          instrumentMatchPriority(b, instrument) - instrumentMatchPriority(a, instrument)
        );
      });

      return {
        query,
        instrument: instrument ?? null,
        total: results.length,
        results,
        providers,
      };
    }
  );

  app.post<{ Body: DownloadBody }>('/api/download', async (request, reply) => {
    const body = request.body ?? {};
    const { pageUrl, downloadUrl, title, artist, source, fileFormat } = body;

    if (!pageUrl && !downloadUrl) {
      return reply.code(400).send({
        error: 'Informe pageUrl ou downloadUrl para realizar o download.',
      });
    }

    if (source === 'songsterr') {
      return reply.code(400).send({
        error:
          'Download direto do Songsterr não é suportado devido à política de acesso (ERR_ACCESS_POLICY). Abra a página original no navegador.',
      });
    }

    let targetUrl: string;
    try {
      if (downloadUrl) {
        targetUrl = validateDownloadUrl(downloadUrl).toString();
      } else {
        const validatedPage = validateDownloadUrl(pageUrl!);
        if (source === 'gprotab' || matchesProviderHost(validatedPage.hostname, 'gprotab.net')) {
          targetUrl = await resolveGProTabDownloadUrl(validatedPage.toString());
        } else if (
          source === 'gtptabs' ||
          matchesProviderHost(validatedPage.hostname, 'gtptabs.com')
        ) {
          targetUrl = await resolveGtpTabsDownloadUrl(validatedPage.toString());
        } else if (
          source === 'guitarprotabs' ||
          matchesProviderHost(validatedPage.hostname, 'guitarprotabs.org')
        ) {
          targetUrl = await resolveGuitarProTabsDownloadUrl(validatedPage.toString());
        } else {
          targetUrl = validatedPage.toString();
        }
      }
      targetUrl = validateDownloadUrl(targetUrl).toString();
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : 'URL de download inválida.',
      });
    }

    try {
      const { response: res, finalUrl } = await fetchSafeDownload(targetUrl, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: '*/*',
        },
        maxRedirects: MAX_REDIRECT_HOPS,
        timeoutMs: 20_000,
      });

      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        return reply.code(502).send({
          error: `Falha ao baixar arquivo do portal (HTTP ${res.status}).`,
        });
      }

      const contentLengthHeader = res.headers.get('content-length');
      if (contentLengthHeader !== null) {
        const declaredLength = Number(contentLengthHeader);
        if (Number.isFinite(declaredLength) && declaredLength > MAX_TAB_BYTES) {
          await res.body?.cancel().catch(() => {});
          return reply.code(502).send({
            error: `Arquivo baixado possui tamanho inválido (${declaredLength} bytes).`,
          });
        }
      }

      const contentType = res.headers.get('content-type');
      const contentDisposition = res.headers.get('content-disposition');
      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (buffer.length < MIN_TAB_BYTES || buffer.length > MAX_TAB_BYTES) {
        return reply.code(502).send({
          error: `Arquivo baixado possui tamanho inválido (${buffer.length} bytes).`,
        });
      }

      if (isProbablyHtml(buffer, contentType)) {
        return reply.code(502).send({
          error: 'O portal retornou uma página HTML em vez do binário da tablatura.',
        });
      }

      const dispositionName = extractFilenameFromDisposition(contentDisposition);
      const resolvedExt =
        extractValidExtension(dispositionName) ??
        detectExtensionFromBuffer(buffer) ??
        extractValidExtension(fileFormat) ??
        extractValidExtension(finalUrl) ??
        extractValidExtension(targetUrl) ??
        '.gp5';

      const baseLabel =
        artist && title
          ? `${artist}-${title}`
          : dispositionName ?? title ?? 'tablatura';

      const safeName = sanitizeFilename(baseLabel, resolvedExt);
      const destPath = resolveSafeTabPath(tabsDir, safeName);

      await ensureLocalTabsDir();
      await fs.writeFile(destPath, buffer);
      const stat = await fs.stat(destPath);

      const file: LibraryFile = {
        name: safeName,
        size: stat.size,
        ext: path.extname(safeName).toLowerCase(),
        modifiedAt: stat.mtime.toISOString(),
        kind: 'tab',
      };

      return { ok: true, file };
    } catch (err) {
      if (err instanceof UnsafeDownloadUrlError) {
        return reply.code(400).send({
          error: err.message,
        });
      }
      request.log.error(err);
      return reply.code(502).send({
        error: err instanceof Error ? err.message : 'Erro ao baixar tablatura.',
      });
    }
  });

  app.get('/api/library', async () => {
    await ensureLocalTabsDir();
    const entries = await fs.readdir(tabsDir, { withFileTypes: true });
    const files: LibraryFile[] = [];

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) continue;

      const fullPath = path.join(tabsDir, entry.name);
      const stat = await fs.stat(fullPath);
      files.push({
        name: entry.name,
        size: stat.size,
        ext,
        modifiedAt: stat.mtime.toISOString(),
        kind: 'tab',
      });
    }

    files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));

    return {
      tabsDir,
      files,
    };
  });

  app.post<{ Body: OpenBody }>('/api/open', async (request, reply) => {
    const filename = request.body?.filename ?? '';
    let safePath: string;

    try {
      safePath = resolveSafeTabPath(tabsDir, filename);
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : 'Nome de arquivo inválido.',
      });
    }

    try {
      await fs.access(safePath);
    } catch {
      return reply.code(404).send({
        error: `Arquivo não encontrado na biblioteca local: ${filename}`,
      });
    }

    try {
      const { openedWith } = await openInTuxGuitar(safePath);
      return {
        ok: true,
        file: filename,
        openedWith,
      };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({
        error: err instanceof Error ? err.message : 'Erro ao abrir arquivo no TuxGuitar.',
      });
    }
  });

  app.delete<{ Params: { filename: string } }>(
    '/api/library/:filename',
    async (request, reply) => {
      const filename = request.params?.filename ?? '';
      let safePath: string;

      try {
        safePath = resolveSafeTabPath(tabsDir, filename);
      } catch (err) {
        return reply.code(400).send({
          error: err instanceof Error ? err.message : 'Nome de arquivo inválido.',
        });
      }

      try {
        await fs.access(safePath);
      } catch {
        return reply.code(404).send({
          error: `Arquivo não encontrado na biblioteca local: ${filename}`,
        });
      }

      try {
        await fs.unlink(safePath);
        await unlinkFilenameFromTracker(trackerFile, filename);
        return {
          ok: true,
          deleted: filename,
        };
      } catch (err) {
        request.log.error(err);
        return reply.code(500).send({
          error: err instanceof Error ? err.message : 'Erro ao excluir tablatura.',
        });
      }
    }
  );

  app.post('/api/library/open-folder', async (request, reply) => {
    try {
      await ensureLocalTabsDir();
      await openFolderInOS(tabsDir);
      return {
        ok: true,
        tabsDir,
      };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({
        error: err instanceof Error ? err.message : 'Erro ao abrir a pasta de tabs.',
      });
    }
  });

  app.post<{ Body: UploadBody }>(
    '/api/library/upload',
    { bodyLimit: UPLOAD_BODY_LIMIT },
    async (request, reply) => {
      const filename = (request.body?.filename ?? '').trim();
      const contentBase64 = (request.body?.contentBase64 ?? '').trim();
      const linkSongId = (request.body?.linkSongId ?? '').trim();

      if (!filename || !contentBase64) {
        return reply.code(400).send({
          error: 'Informe filename e contentBase64 para importar a tablatura.',
        });
      }

      const buffer = Buffer.from(contentBase64, 'base64');
      if (buffer.length < MIN_TAB_BYTES || buffer.length > MAX_TAB_BYTES) {
        return reply.code(400).send({
          error: `Tamanho de arquivo inválido (${buffer.length} bytes).`,
        });
      }

      if (isProbablyHtml(buffer, null)) {
        return reply.code(400).send({
          error: 'O arquivo enviado parece ser HTML em vez de um binário Guitar Pro.',
        });
      }

      const resolvedExt =
        extractValidExtension(filename) ?? detectExtensionFromBuffer(buffer);
      if (!resolvedExt) {
        return reply.code(400).send({
          error:
            'Arquivo não parece ser uma tablatura Guitar Pro válida (.gp, .gp3, .gp4, .gp5, .gpx).',
        });
      }

      const safeName = sanitizeFilename(filename, resolvedExt);
      let destPath: string;
      try {
        destPath = resolveSafeTabPath(tabsDir, safeName);
      } catch (err) {
        return reply.code(400).send({
          error: err instanceof Error ? err.message : 'Nome de arquivo inválido.',
        });
      }

      try {
        await ensureLocalTabsDir();
        await fs.writeFile(destPath, buffer);
        const stat = await fs.stat(destPath);

        let linkedId: string | null = null;
        if (linkSongId && PLAN_SLUG_REGEX.test(linkSongId)) {
          const tracker = await loadTrackerState(trackerFile);
          tracker.linkedTabs[linkSongId] = safeName;
          await saveTrackerState(trackerFile, tracker);
          linkedId = linkSongId;
        }

        const file: LibraryFile = {
          name: safeName,
          size: stat.size,
          ext: path.extname(safeName).toLowerCase(),
          modifiedAt: stat.mtime.toISOString(),
          kind: 'tab',
        };

        return {
          ok: true,
          file,
          linkedSongId: linkedId,
        };
      } catch (err) {
        request.log.error(err);
        return reply.code(500).send({
          error: err instanceof Error ? err.message : 'Erro ao salvar tablatura importada.',
        });
      }
    }
  );

  app.get('/api/tracker', async (request, reply) => {
    try {
      return await loadTrackerState(trackerFile);
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({
        error: err instanceof Error ? err.message : 'Erro ao carregar trilha de estudos.',
      });
    }
  });

  app.put('/api/tracker', async (request, reply) => {
    try {
      const state = await saveTrackerState(trackerFile, request.body);
      return {
        ok: true,
        state,
      };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({
        error: err instanceof Error ? err.message : 'Erro ao salvar trilha de estudos.',
      });
    }
  });

  app.get('/api/plans', async (request, reply) => {
    try {
      const { plans, errors } = await loadAllPlans(plansDir);
      return {
        plansDir,
        plans,
        errors,
      };
    } catch (err) {
      request.log.error(err);
      return reply.code(500).send({
        error: err instanceof Error ? err.message : 'Erro ao carregar planos de estudo.',
      });
    }
  });

  app.get('/api/plans/schema', async (request, reply) => {
    try {
      const schemaText = await fs.readFile(planSchemaFile, 'utf8');
      return reply.type('application/schema+json; charset=utf-8').send(schemaText);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        return reply.code(404).send({ error: 'Schema de planos não encontrado.' });
      }
      request.log.error(err);
      return reply.code(500).send({ error: 'Erro ao ler schema de planos.' });
    }
  });

  app.post('/api/plans', async (request, reply) => {
    try {
      const plan = await savePlanFile(plansDir, request.body);
      return {
        ok: true,
        plan,
      };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : 'JSON de plano inválido.',
      });
    }
  });

  app.delete<{ Params: { id: string } }>('/api/plans/:id', async (request, reply) => {
    const planId = request.params?.id ?? '';
    try {
      const removed = await deletePlanFile(plansDir, planId);
      if (!removed) {
        return reply.code(404).send({
          error: `Plano "${planId}" não encontrado em ./plans/.`,
        });
      }
      return {
        ok: true,
        id: planId,
        deletedFile: removed.deletedFile,
      };
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : 'Erro ao remover plano.',
      });
    }
  });

  return app;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const port = Number(process.env.PORT ?? 3000);
  const host = DEFAULT_HOST;

  const app = await buildServer();

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await app.listen({ port, host });
    console.log(`Tab Finder rodando em http://${host}:${port}`);
    console.log(`Pasta de tabs local: ${TABS_DIR}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}
