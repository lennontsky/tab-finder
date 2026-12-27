import * as cheerio from 'cheerio';
import { fetchSafeDownload, UnsafeDownloadUrlError } from '../utils/files.js';
import { classifyInstruments } from '../utils/instruments.js';
import type { ProviderSearchResult, SearchInput, TabResult } from './types.js';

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
  const instrumentCategories = classifyInstruments(undefined, title);
  const hasBass = instrumentCategories.includes('bass');

  return {
    id: `gprotab:${slugId}`,
    title: title.trim(),
    artist: artist.trim(),
    source: 'gprotab',
    pageUrl,
    downloadUrl: `${pageUrl}?download`,
    downloadable: true,
    hasBass,
    bassStatus: hasBass ? 'confirmed' : 'unknown',
    instrumentCategories,
    instrumentsKnown: false,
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

async function searchArtistCatalogPair(
  artistQuery: string,
  songText: string
): Promise<TabResult[]> {
  const songTokens = normalizeForMatch(songText)
    .split(' ')
    .filter(Boolean);
  if (songTokens.length === 0) return [];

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

  const collected: TabResult[] = [];
  for (const artist of artistLinks.slice(0, 2)) {
    const artistPageHtml = await fetchHtml(new URL(artist.href, BASE_URL).toString());
    const $artist = cheerio.load(artistPageHtml);
    const prefix = artist.href.endsWith('/') ? artist.href : `${artist.href}/`;

    $artist(`a[href^="${prefix}"]`).each((_, el) => {
      const href = $artist(el).attr('href')?.trim();
      const title = $artist(el).text().trim();
      if (!href || !title) return;

      const normTitle = normalizeForMatch(title);
      if (songTokens.every((token) => normTitle.includes(token))) {
        collected.push(buildResultFromPaths(artist.name, title, href));
      }
    });
  }

  return collected;
}

async function searchViaArtistCatalog(tokens: string[]): Promise<TabResult[]> {
  const maxPrefix = Math.min(4, tokens.length - 1);
  for (let prefixLen = maxPrefix; prefixLen >= 1; prefixLen--) {
    const artistQuery = tokens.slice(0, prefixLen).join(' ');
    const songText = tokens.slice(prefixLen).join(' ');
    const found = await searchArtistCatalogPair(artistQuery, songText);
    if (found.length > 0) {
      return found;
    }
  }

  return [];
}

function filterByArtistToken(items: TabResult[], artistHint: string): TabResult[] {
  const artistTokens = normalizeForMatch(artistHint)
    .split(' ')
    .filter((t) => t.length >= 3);
  if (artistTokens.length === 0) return items;

  const matched = items.filter((item) => {
    const normArtist = normalizeForMatch(item.artist);
    return artistTokens.some((tok) => normArtist.includes(tok));
  });

  return matched;
}

/**
 * Searches GProTab.net for Guitar Pro tabs.
 * Supports explicit artist/song hints as well as multi-word query fallbacks.
 */
export async function searchGProTab(input: SearchInput): Promise<ProviderSearchResult> {
  try {
    let rawResults: TabResult[] = [];

    if (input.song?.trim()) {
      const cleanSong = input.song.replace(/\([^)]*\)/g, '').trim() || input.song.trim();
      const songHtml = await fetchHtml(
        `${BASE_URL}/en/search?type=song&q=${encodeURIComponent(cleanSong)}`
      );
      const songResults = parseSongSearchHtml(songHtml);
      rawResults = input.artist?.trim()
        ? filterByArtistToken(songResults, input.artist)
        : songResults;

      if (rawResults.length === 0 && input.artist?.trim()) {
        rawResults = await searchArtistCatalogPair(input.artist.trim(), cleanSong);
      }

      if (rawResults.length === 0 && songResults.length > 0 && songResults.length <= 8) {
        rawResults = songResults;
      }
    } else {
      const songSearchUrl = `${BASE_URL}/en/search?type=song&q=${encodeURIComponent(input.query)}`;
      const html = await fetchHtml(songSearchUrl);
      rawResults = parseSongSearchHtml(html);

      const tokens = input.query.trim().split(/\s+/).filter(Boolean);
      if (rawResults.length === 0 && tokens.length >= 2) {
        rawResults = await searchViaArtistCatalog(tokens);

        if (rawResults.length === 0) {
          for (const sliceStart of [1, Math.max(1, tokens.length - 2)]) {
            if (sliceStart >= tokens.length) continue;
            const songOnlyQuery = tokens.slice(sliceStart).join(' ');
            const fallbackUrl = `${BASE_URL}/en/search?type=song&q=${encodeURIComponent(songOnlyQuery)}`;
            const fallbackHtml = await fetchHtml(fallbackUrl);
            const filtered = filterByArtistToken(parseSongSearchHtml(fallbackHtml), tokens[0]);
            if (filtered.length > 0) {
              rawResults = filtered;
              break;
            }
          }
        }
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
    const { response: res } = await fetchSafeDownload(pageUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeoutMs: 10_000,
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`GProTab retornou HTTP ${res.status} para ${pageUrl}`);
    }
    const html = await res.text();
    const $ = cheerio.load(html);
    const href = $('a.button[href*="?download"]').first().attr('href')?.trim();
    if (href) {
      return new URL(href, BASE_URL).toString();
    }
  } catch (err) {
    if (err instanceof UnsafeDownloadUrlError) {
      throw err;
    }
    // Fallback to standard ?download query param below
  }

  const parsed = new URL(pageUrl);
  parsed.search = 'download';
  return parsed.toString();
}
