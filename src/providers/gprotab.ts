import * as cheerio from 'cheerio';
import type { ProviderSearchResult, TabResult } from './types.js';

const BASE_URL = 'https://gprotab.net';
const USER_AGENT = 'TabFinder/1.0 (+local-tool)';
const MAX_RESULTS = 25;

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`GProTab retornou HTTP ${res.status} para ${url}`);
  }

  return res.text();
}

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildResultFromPaths(artist: string, title: string, href: string): TabResult {
  const pageUrl = new URL(href, BASE_URL).toString();
  const slugId = href.replace(/^\/en\/tabs\//, '').replace(/[^a-zA-Z0-9_-]+/g, '_');

  return {
    id: `gprotab:${slugId}`,
    title: title.trim(),
    artist: artist.trim(),
    source: 'gprotab',
    pageUrl,
    downloadUrl: `${pageUrl}?download`,
    hasBass: false,
  };
}

function parseSongSearchHtml(html: string): TabResult[] {
  const $ = cheerio.load(html);
  const results: TabResult[] = [];

  $('.tab.search-tab').each((_, el) => {
    const artist = $(el).find('a.tab-band').first().text().trim();
    const songLink = $(el).find('a.tab-name').first();
    const title = songLink.text().trim();
    const href = songLink.attr('href')?.trim();

    if (artist && title && href) {
      results.push(buildResultFromPaths(artist, title, href));
    }
  });

  return results;
}

async function searchViaArtistCatalog(tokens: string[]): Promise<TabResult[]> {
  const collected: TabResult[] = [];

  for (const prefixLen of [1, 2]) {
    if (prefixLen >= tokens.length) break;

    const artistQuery = tokens.slice(0, prefixLen).join(' ');
    const songTokens = tokens
      .slice(prefixLen)
      .map((t) => normalizeForMatch(t))
      .filter(Boolean);

    if (songTokens.length === 0) continue;

    const artistSearchUrl = `${BASE_URL}/en/search?type=artist&q=${encodeURIComponent(artistQuery)}`;
    const artistSearchHtml = await fetchHtml(artistSearchUrl);
    const $search = cheerio.load(artistSearchHtml);

    const artistLinks: Array<{ name: string; href: string }> = [];
    $search('ol.artists li a').each((_, el) => {
      const name = $search(el).text().trim();
      const href = $search(el).attr('href')?.trim();
      if (name && href && href.startsWith('/en/tabs/')) {
        artistLinks.push({ name, href });
      }
    });

    for (const artist of artistLinks.slice(0, 2)) {
      const artistPageHtml = await fetchHtml(new URL(artist.href, BASE_URL).toString());
      const $artist = cheerio.load(artistPageHtml);
      const prefix = artist.href.endsWith('/') ? artist.href : `${artist.href}/`;

      $artist(`a[href^="${prefix}"]`).each((_, el) => {
        const href = $artist(el).attr('href')?.trim();
        const title = $artist(el).text().trim();
        if (!href || !title) return;

        const normTitle = normalizeForMatch(title);
        const matchesAllTokens = songTokens.every((token) => normTitle.includes(token));
        if (matchesAllTokens) {
          collected.push(buildResultFromPaths(artist.name, title, href));
        }
      });
    }

    if (collected.length > 0) {
      break;
    }
  }

  return collected;
}

/**
 * Searches GProTab.net for Guitar Pro tabs.
 * Falls back to artist catalog matching when a multi-word query includes both artist and song title.
 */
export async function searchGProTab(query: string): Promise<ProviderSearchResult> {
  try {
    const songSearchUrl = `${BASE_URL}/en/search?type=song&q=${encodeURIComponent(query)}`;
    const html = await fetchHtml(songSearchUrl);
    let rawResults = parseSongSearchHtml(html);

    const tokens = query.trim().split(/\s+/).filter(Boolean);
    if (rawResults.length === 0 && tokens.length >= 2) {
      rawResults = await searchViaArtistCatalog(tokens);

      if (rawResults.length === 0) {
        const songOnlyQuery = tokens.slice(1).join(' ');
        const fallbackUrl = `${BASE_URL}/en/search?type=song&q=${encodeURIComponent(songOnlyQuery)}`;
        const fallbackHtml = await fetchHtml(fallbackUrl);
        const artistToken = normalizeForMatch(tokens[0]);
        rawResults = parseSongSearchHtml(fallbackHtml).filter((item) =>
          normalizeForMatch(item.artist).includes(artistToken)
        );
      }
    }

    const deduped = new Map<string, TabResult>();
    for (const item of rawResults) {
      if (!deduped.has(item.pageUrl)) {
        deduped.set(item.pageUrl, item);
      }
      if (deduped.size >= MAX_RESULTS) break;
    }

    return {
      source: 'gprotab',
      results: Array.from(deduped.values()),
      status: 'ok',
    };
  } catch (err) {
    return {
      source: 'gprotab',
      results: [],
      status: 'error',
      message: err instanceof Error ? err.message : 'Erro ao consultar GProTab.',
    };
  }
}

/**
 * Resolves the direct download link from a GProTab song page.
 */
export async function resolveGProTabDownloadUrl(pageUrl: string): Promise<string> {
  try {
    const html = await fetchHtml(pageUrl);
    const $ = cheerio.load(html);
    const href = $('a.button[href*="?download"]').first().attr('href')?.trim();
    if (href) {
      return new URL(href, BASE_URL).toString();
    }
  } catch {
    // Fallback to standard ?download query param below
  }

  const parsed = new URL(pageUrl);
  parsed.search = 'download';
  return parsed.toString();
}
