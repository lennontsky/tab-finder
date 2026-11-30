import * as cheerio from 'cheerio';
import { classifyInstruments } from '../utils/instruments.js';
import type { BassStatus, ProviderSearchResult, SearchInput, TabResult } from './types.js';

const BASE_URL = 'https://guitarprotabs.org';
const USER_AGENT = 'TabFinder/1.0 (+local-tool)';
const MAX_RESULTS = 25;

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function fetchAndParseSearch(query: string): Promise<TabResult[]> {
  const searchUrl = `${BASE_URL}/search?q=${encodeURIComponent(query)}`;
  const res = await fetch(searchUrl, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`GuitarProTabs retornou HTTP ${res.status}.`);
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

    const instrumentsKnown = instruments.length > 0;
    const instrumentCategories = classifyInstruments(instruments, title);
    const hasBass = instrumentCategories.includes('bass');
    const bassStatus: BassStatus = hasBass
      ? 'confirmed'
      : instrumentsKnown
      ? 'none'
      : 'unknown';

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
      downloadable: true,
      hasBass,
      bassStatus,
      instrumentCategories,
      instrumentsKnown,
      instruments: instruments.length > 0 ? instruments : undefined,
      fileFormat,
    });
  });

  return Array.from(deduped.values());
}

/**
 * Searches GuitarProTabs.org and extracts instruments, format badge, and bass track presence.
 */
export async function searchGuitarProTabs(input: SearchInput): Promise<ProviderSearchResult> {
  try {
    let results = await fetchAndParseSearch(input.query);

    if (results.length === 0 && input.song?.trim()) {
      const cleanSong = input.song.replace(/\([^)]*\)/g, '').trim() || input.song.trim();
      const songResults = await fetchAndParseSearch(cleanSong);

      if (input.artist?.trim()) {
        const artistTokens = normalizeForMatch(input.artist)
          .split(' ')
          .filter((t) => t.length >= 3);
        const byArtist = songResults.filter((item) => {
          const normArt = normalizeForMatch(item.artist);
          return artistTokens.some((tok) => normArt.includes(tok));
        });
        results = byArtist.length > 0 ? byArtist : songResults;
      } else {
        results = songResults;
      }
    }

    return {
      source: 'guitarprotabs',
      results,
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
