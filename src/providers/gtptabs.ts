import * as cheerio from 'cheerio';
import { fetchSafeDownload } from '../utils/files.js';
import { classifyInstruments } from '../utils/instruments.js';
import type { BassStatus, ProviderSearchResult, SearchInput, TabResult } from './types.js';

const BASE_URL = 'https://gtptabs.com';
const USER_AGENT = 'TabFinder/1.0 (+local-tool)';
const MAX_RESULTS = 25;

function slugify(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function letterIndexForSlug(slug: string): number {
  const first = slug[0] ?? '';
  if (first >= 'a' && first <= 'z') {
    return first.charCodeAt(0) - 96;
  }
  return 0;
}

function buildArtistSlugs(artistText: string): string[] {
  const clean = artistText.trim();
  if (!clean) return [];

  const slugs = new Set<string>();
  const primary = slugify(clean);
  if (primary) slugs.add(primary);

  const lower = clean.toLowerCase();
  if (lower.startsWith('the ')) {
    const rest = clean.slice(4).trim();
    const restSlug = slugify(rest);
    if (restSlug) {
      slugs.add(`${restSlug}-the`);
      slugs.add(restSlug);
    }
  }

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 2) {
    const inverted = `${slugify(words[1])}-${slugify(words[0])}`;
    if (inverted !== '-') slugs.add(inverted);
  }

  return Array.from(slugs);
}

interface CandidateArtistPair {
  artistSlug: string;
  songText: string;
  fallbackArtist: string;
}

function buildSearchCandidates(input: SearchInput): CandidateArtistPair[] {
  const seenSlugs = new Set<string>();
  const candidates: CandidateArtistPair[] = [];

  const addForArtist = (artistText: string, songText: string) => {
    for (const slug of buildArtistSlugs(artistText)) {
      if (seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      candidates.push({
        artistSlug: slug,
        songText: songText.trim(),
        fallbackArtist: artistText.trim(),
      });
    }
  };

  if (input.artist?.trim()) {
    addForArtist(input.artist, input.song ?? '');
    return candidates.slice(0, 6);
  }

  const tokens = input.query.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  // Try longest artist prefixes first (4, 3, 2, 1 words), plus full query as artist
  const maxPrefix = Math.min(4, tokens.length);
  for (let len = maxPrefix; len >= 1; len--) {
    const artistPart = tokens.slice(0, len).join(' ');
    const songPart = tokens.slice(len).join(' ');
    addForArtist(artistPart, songPart);
    if (candidates.length >= 6) break;
  }

  return candidates.slice(0, 6);
}

async function fetchArtistPage(
  candidate: CandidateArtistPair
): Promise<{ html: string; candidate: CandidateArtistPair } | null> {
  const letterIdx = letterIndexForSlug(candidate.artistSlug);
  const url = `${BASE_URL}/tabs/${letterIdx}/${candidate.artistSlug}.html`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) return null;
    const html = await res.text();
    if (!html.includes('autorSong')) return null;

    return { html, candidate };
  } catch {
    return null;
  }
}

function parseArtistPageResults(
  html: string,
  candidate: CandidateArtistPair
): TabResult[] {
  const $ = cheerio.load(html);
  const h1Text = $('h1')
    .first()
    .text()
    .replace(/\s*Guitar\s*PRO\s*tabs.*$/i, '')
    .replace(/^Artist:?\s*/i, '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
  const artistName = h1Text || candidate.fallbackArtist;

  const allItems: TabResult[] = [];
  const seenUrls = new Set<string>();

  $('.autorSong').each((_, el) => {
    const titleLink = $(el).find('.title a').first();
    const title = titleLink.text().replace(/\s+/g, ' ').trim();
    const href = titleLink.attr('href')?.trim();
    if (!title || !href) return;

    const pageUrl = new URL(href, BASE_URL).toString();
    if (seenUrls.has(pageUrl)) return;
    seenUrls.add(pageUrl);

    const tabId = $(el).find('.ratingSmall').attr('data-item')?.trim();
    const downloadUrl = tabId ? `${BASE_URL}/tabs/download/${tabId}.html` : undefined;

    const classTokens = ($(el).attr('class') ?? '').toLowerCase().split(/\s+/);
    const fmt = classTokens.find((cls) => /^gp[345x]?$/.test(cls));
    const fileFormat = fmt ? `.${fmt}` : undefined;

    const instruments = $(el)
      .find('.instrumentsSmall [title]')
      .map((__, node) => $(node).attr('title')?.trim() ?? '')
      .get()
      .filter(Boolean);

    const instrumentCategories = classifyInstruments(instruments, title);
    const instrumentsKnown = instruments.length > 0 || instrumentCategories.length > 0;
    const hasBass = instrumentCategories.includes('bass');
    const bassStatus: BassStatus = hasBass
      ? 'confirmed'
      : instrumentsKnown
      ? 'none'
      : 'unknown';

    allItems.push({
      id: `gtptabs:${tabId ?? slugify(href)}`,
      title,
      artist: artistName,
      source: 'gtptabs',
      pageUrl,
      downloadUrl,
      downloadable: true,
      hasBass,
      bassStatus,
      instrumentCategories,
      instrumentsKnown,
      instruments: instruments.length > 0 ? instruments : undefined,
      fileFormat,
    });
  });

  if (!candidate.songText) {
    return allItems.slice(0, MAX_RESULTS);
  }

  const filterByTokens = (songFilter: string): TabResult[] => {
    const tokens = normalizeForMatch(songFilter)
      .split(' ')
      .filter((t) => t.length >= 2);
    if (tokens.length === 0) return allItems;
    return allItems.filter((item) => {
      const normTitle = normalizeForMatch(item.title);
      return tokens.every((tok) => normTitle.includes(tok));
    });
  };

  let matched = filterByTokens(candidate.songText);
  if (matched.length === 0) {
    const withoutParens = candidate.songText.replace(/\([^)]*\)/g, '').trim();
    if (withoutParens && withoutParens !== candidate.songText) {
      matched = filterByTokens(withoutParens);
    }
  }

  matched.sort((a, b) => Number(b.hasBass) - Number(a.hasBass));
  return matched.slice(0, MAX_RESULTS);
}

/**
 * Searches GtpTabs.com using public artist catalog pages (/tabs/<letter>/<slug>.html),
 * respecting robots.txt (never accessing /search/ or /storage/).
 */
export async function searchGtpTabs(input: SearchInput): Promise<ProviderSearchResult> {
  try {
    const candidates = buildSearchCandidates(input);
    if (candidates.length === 0) {
      return { source: 'gtptabs', results: [], status: 'ok' };
    }

    const pages = await Promise.all(candidates.map((c) => fetchArtistPage(c)));
    const firstValid = pages.find((p) => p !== null);

    if (!firstValid) {
      return { source: 'gtptabs', results: [], status: 'ok' };
    }

    const results = parseArtistPageResults(firstValid.html, firstValid.candidate);
    return {
      source: 'gtptabs',
      results,
      status: 'ok',
    };
  } catch (err) {
    return {
      source: 'gtptabs',
      results: [],
      status: 'error',
      message: err instanceof Error ? err.message : 'Erro ao consultar GtpTabs.',
    };
  }
}

/**
 * Resolves the direct download endpoint from a GtpTabs.com tab page.
 */
export async function resolveGtpTabsDownloadUrl(pageUrl: string): Promise<string> {
  const { response: res } = await fetchSafeDownload(pageUrl, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml',
    },
    timeoutMs: 10_000,
  });

  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`GtpTabs retornou HTTP ${res.status} para ${pageUrl}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const href = $('a[href*="/tabs/download/"]').first().attr('href')?.trim();
  if (!href) {
    throw new Error('Link de download não encontrado na página do GtpTabs.');
  }

  return new URL(href, BASE_URL).toString();
}
