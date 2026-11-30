import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveGProTabDownloadUrl, searchGProTab } from './providers/gprotab.js';
import {
  resolveGuitarProTabsDownloadUrl,
  searchGuitarProTabs,
} from './providers/guitarprotabs.js';
import { searchSongsterr } from './providers/songsterr.js';
import type {
  LibraryFile,
  ProviderSearchResult,
  ProviderStatus,
  TabResult,
  TabSource,
} from './providers/types.js';
import {
  ALLOWED_EXTENSIONS,
  detectExtensionFromBuffer,
  extractFilenameFromDisposition,
  extractValidExtension,
  isProbablyHtml,
  resolveSafeTabPath,
  sanitizeFilename,
  validateDownloadUrl,
} from './utils/files.js';
import { openInTuxGuitar } from './utils/open-tuxguitar.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.resolve(PROJECT_ROOT, 'public');
const TABS_DIR = path.resolve(PROJECT_ROOT, 'tabs');

const USER_AGENT = 'TabFinder/1.0 (+local-tool)';
const MIN_TAB_BYTES = 100;
const MAX_TAB_BYTES = 25 * 1024 * 1024; // 25 MB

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

async function ensureTabsDir(): Promise<void> {
  await fs.mkdir(TABS_DIR, { recursive: true });
}

async function buildServer() {
  await ensureTabsDir();

  const app = Fastify({ logger: true });

  await app.register(fastifyStatic, {
    root: PUBLIC_DIR,
    prefix: '/',
  });

  app.get('/api/health', async () => {
    return { ok: true, tabsDir: TABS_DIR };
  });

  app.get<{ Querystring: { q?: string } }>('/api/search', async (request, reply) => {
    const query = (request.query.q ?? '').trim();
    if (query.length < 2) {
      return reply.code(400).send({
        error: 'Informe ao menos 2 caracteres no parâmetro q.',
      });
    }

    const providerOrder: TabSource[] = ['guitarprotabs', 'gprotab', 'songsterr'];
    const settled = await Promise.allSettled([
      searchGuitarProTabs(query),
      searchGProTab(query),
      searchSongsterr(query),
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

    // Prioritize results with confirmed bass track
    results.sort((a, b) => Number(b.hasBass) - Number(a.hasBass));

    return {
      query,
      total: results.length,
      results,
      providers,
    };
  });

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
        if (source === 'gprotab' || validatedPage.hostname.includes('gprotab.net')) {
          targetUrl = await resolveGProTabDownloadUrl(validatedPage.toString());
        } else if (
          source === 'guitarprotabs' ||
          validatedPage.hostname.includes('guitarprotabs.org')
        ) {
          targetUrl = await resolveGuitarProTabsDownloadUrl(validatedPage.toString());
        } else {
          targetUrl = validatedPage.toString();
        }
        validateDownloadUrl(targetUrl);
      }
    } catch (err) {
      return reply.code(400).send({
        error: err instanceof Error ? err.message : 'URL de download inválida.',
      });
    }

    try {
      const res = await fetch(targetUrl, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: '*/*',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });

      if (res.url) {
        validateDownloadUrl(res.url);
      }

      if (!res.ok) {
        return reply.code(502).send({
          error: `Falha ao baixar arquivo do portal (HTTP ${res.status}).`,
        });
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
        extractValidExtension(targetUrl) ??
        '.gp5';

      const baseLabel =
        artist && title
          ? `${artist}-${title}`
          : dispositionName ?? title ?? 'tablatura';

      const safeName = sanitizeFilename(baseLabel, resolvedExt);
      const destPath = resolveSafeTabPath(TABS_DIR, safeName);

      await ensureTabsDir();
      await fs.writeFile(destPath, buffer);
      const stat = await fs.stat(destPath);

      const file: LibraryFile = {
        name: safeName,
        size: stat.size,
        ext: path.extname(safeName).toLowerCase(),
        modifiedAt: stat.mtime.toISOString(),
      };

      return { ok: true, file };
    } catch (err) {
      request.log.error(err);
      return reply.code(502).send({
        error: err instanceof Error ? err.message : 'Erro ao baixar tablatura.',
      });
    }
  });

  app.get('/api/library', async () => {
    await ensureTabsDir();
    const entries = await fs.readdir(TABS_DIR, { withFileTypes: true });
    const files: LibraryFile[] = [];

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) continue;

      const fullPath = path.join(TABS_DIR, entry.name);
      const stat = await fs.stat(fullPath);
      files.push({
        name: entry.name,
        size: stat.size,
        ext,
        modifiedAt: stat.mtime.toISOString(),
      });
    }

    files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));

    return {
      tabsDir: TABS_DIR,
      files,
    };
  });

  app.post<{ Body: OpenBody }>('/api/open', async (request, reply) => {
    const filename = request.body?.filename ?? '';
    let safePath: string;

    try {
      safePath = resolveSafeTabPath(TABS_DIR, filename);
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

  return app;
}

const port = Number(process.env.PORT ?? 3000);
const host = '127.0.0.1';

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
