import * as cheerio from 'cheerio';
import type { ProviderSearchResult, TabResult } from './types.js';

const BASE_URL = 'https://guitarprotabs.org';
const USER_AGENT = 'TabFinder/1.0 (+local-tool)';
const MAX_RESULTS = 25;

/**
 * Searches GuitarProTabs.org and extracts instruments, format badge, and bass track presence.
 */
export async function searchGuitarProTabs(query: string): Promise<ProviderSearchResult> {
  const searchUrl = `${BASE_URL}/search?q=${encodeURIComponent(query)}`;

  try {
    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      return {
        source: 'guitarprotabs',
        results: [],
        status: 'error',
        message: `GuitarProTabs retornou HTTP ${res.status}.`,
      };
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const deduped = new Map<string, TabResult>();

    $('ul[role="list"] li a[href*="/tabs/"]').each((_, el) => {
      if (deduped.size >= MAX_RESULTS) return;

      const href = $(el).attr('href')?.trim();
      if (!href) return;

      const pageUrl = new URL(href, BASE_URL).toString();
      if (deduped.has(pageUrl)) return;

      const infoContainer = $(el).find('span.min-w-0.flex-1').first();
      const textSpans = infoContainer
        .children('span')
        .map((__, spanEl) => $(spanEl).text().replace(/\s+/g, ' ').trim())
        .get()
        .filter(Boolean);

      const title = textSpans[0] ?? '';
      const artist = textSpans[1] ?? '';
      if (!title || !artist) return;

      const instrumentsRaw = textSpans[2] ?? '';
      const instruments = instrumentsRaw
        ? instrumentsRaw
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : [];

      const hasBass = instruments.some((inst) => /\bbass\b/i.test(inst));

      const badges = $(el)
        .find('[data-flux-badge]')
        .map((__, badgeEl) => $(badgeEl).text().trim().toLowerCase())
        .get();

      const fileFormat = badges.find((badge) => /^\.gp[345x]?$/i.test(badge));
      const cleanPageUrl = pageUrl.replace(/\/+$/, '');
      const slugId = cleanPageUrl.replace(`${BASE_URL}/tabs/`, '').replace(/[^a-zA-Z0-9_-]+/g, '_');

      deduped.set(pageUrl, {
        id: `guitarprotabs:${slugId}`,
        title,
        artist,
        source: 'guitarprotabs',
        pageUrl: cleanPageUrl,
        downloadUrl: `${cleanPageUrl}/download`,
        hasBass,
        instruments: instruments.length > 0 ? instruments : undefined,
        fileFormat,
      });
    });

    return {
      source: 'guitarprotabs',
      results: Array.from(deduped.values()),
      status: 'ok',
    };
  } catch (err) {
    return {
      source: 'guitarprotabs',
      results: [],
      status: 'error',
      message: err instanceof Error ? err.message : 'Erro ao consultar GuitarProTabs.',
    };
  }
}

/**
 * Resolves the direct download endpoint for a GuitarProTabs.org tab page.
 */
export async function resolveGuitarProTabsDownloadUrl(pageUrl: string): Promise<string> {
  return `${pageUrl.replace(/\/+$/, '')}/download`;
}
