import { classifyInstruments } from '../utils/instruments.js';
import type { BassStatus, ProviderSearchResult, SearchInput, TabResult } from './types.js';

const USER_AGENT = 'TabFinder/1.0 (+local-tool)';

interface SongsterrTrack {
  instrumentId?: number;
  instrument?: string;
  name?: string;
}

interface SongsterrSong {
  songId?: number;
  id?: number;
  title?: string;
  artist?: string;
  tracks?: SongsterrTrack[];
}

function slugifySongsterr(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Queries Songsterr's search API.
 * Respects HTTP 403 ERR_ACCESS_POLICY without bypassing or retrying, returning a direct browser search link.
 */
export async function searchSongsterr(input: SearchInput): Promise<ProviderSearchResult> {
  const query = input.query;
  const manualSearchUrl = `https://www.songsterr.com/?pattern=${encodeURIComponent(query)}`;
  const endpoint = `https://www.songsterr.com/api/songs?pattern=${encodeURIComponent(query)}`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 403) {
      await res.text().catch(() => '');
      return {
        source: 'songsterr',
        results: [],
        status: 'blocked_by_policy',
        message:
          'Songsterr bloqueia consultas automatizadas pela política de acesso (HTTP 403 ERR_ACCESS_POLICY). Abra a busca diretamente no site.',
        manualSearchUrl,
      };
    }

    if (!res.ok) {
      return {
        source: 'songsterr',
        results: [],
        status: 'error',
        message: `Songsterr retornou HTTP ${res.status}.`,
        manualSearchUrl,
      };
    }

    const data = (await res.json()) as SongsterrSong[];
    if (!Array.isArray(data)) {
      return {
        source: 'songsterr',
        results: [],
        status: 'error',
        message: 'Resposta inesperada do Songsterr.',
        manualSearchUrl,
      };
    }

    const results: TabResult[] = data
      .filter((song) => song.title && song.artist && (song.songId ?? song.id))
      .slice(0, 25)
      .map((song) => {
        const songId = song.songId ?? song.id!;
        const tracks = Array.isArray(song.tracks) ? song.tracks : [];
        const instruments = Array.from(
          new Set(
            tracks
              .map((t) => (t.instrument || t.name || '').trim())
              .filter(Boolean)
          )
        );
        const hasMidiBass = tracks.some(
          (t) => typeof t.instrumentId === 'number' && t.instrumentId >= 32 && t.instrumentId <= 39
        );
        const instrumentCategories = classifyInstruments(instruments, song.title);
        if (hasMidiBass && !instrumentCategories.includes('bass')) {
          instrumentCategories.unshift('bass');
        }

        const instrumentsKnown = tracks.length > 0;
        const hasBass = instrumentCategories.includes('bass');
        const bassStatus: BassStatus = hasBass
          ? 'confirmed'
          : instrumentsKnown
          ? 'none'
          : 'unknown';

        const slug = `${slugifySongsterr(song.artist!)}-${slugifySongsterr(song.title!)}-tab-s${songId}`;

        return {
          id: `songsterr:${songId}`,
          title: song.title!.trim(),
          artist: song.artist!.trim(),
          source: 'songsterr',
          pageUrl: `https://www.songsterr.com/a/wsa/${slug}`,
          downloadable: false,
          hasBass,
          bassStatus,
          instrumentCategories,
          instrumentsKnown,
          instruments,
        };
      });

    return {
      source: 'songsterr',
      results,
      status: 'ok',
      manualSearchUrl,
    };
  } catch (err) {
    return {
      source: 'songsterr',
      results: [],
      status: 'error',
      message: err instanceof Error ? err.message : 'Erro ao consultar Songsterr.',
      manualSearchUrl,
    };
  }
}
