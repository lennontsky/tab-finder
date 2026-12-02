import fs from 'node:fs/promises';
import path from 'node:path';
import { type InstrumentCategory, parseInstrumentCategory } from './instruments.js';
import { PLAN_SLUG_REGEX } from './plans-store.js';

export type PlaylistKey = string;
export type SongStatus = 'todo' | 'practicing' | 'mastered';

export interface SongProgress {
  status: SongStatus;
  speed: number | null;
  notes: string;
}

export interface CustomSong {
  id: string;
  tab: PlaylistKey;
  level: number;
  title: string;
  metaLabel: string;
  meta: string;
  training: string;
  isCustom: true;
}

export interface TrackerState {
  activePlaylist: PlaylistKey;
  progress: Record<string, SongProgress>;
  customSongs: CustomSong[];
  linkedTabs: Record<string, string>;
  favoriteFiles: string[];
  favoriteSongs: string[];
  fileInstruments: Record<string, InstrumentCategory>;
}

const VALID_STATUSES = new Set<SongStatus>(['todo', 'practicing', 'mastered']);

export function createDefaultTrackerState(): TrackerState {
  return {
    activePlaylist: 'beatles',
    progress: {},
    customSongs: [],
    linkedTabs: {},
    favoriteFiles: [],
    favoriteSongs: [],
    fileInstruments: {},
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSafeFilename(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.includes('/') &&
    !trimmed.includes('\\') &&
    !trimmed.includes('..') &&
    !trimmed.includes('\0')
  );
}

function normalizeSlug(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return PLAN_SLUG_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Validates and normalizes untrusted tracker JSON into a safe TrackerState.
 */
export function sanitizeTrackerState(raw: unknown): TrackerState {
  const state = createDefaultTrackerState();
  if (!isPlainObject(raw)) return state;

  const activeSlug = normalizeSlug(raw.activePlaylist) ?? normalizeSlug(raw.activeTab);
  if (activeSlug) {
    state.activePlaylist = activeSlug;
  }

  if (isPlainObject(raw.progress)) {
    for (const [songId, entry] of Object.entries(raw.progress)) {
      if (!songId || !isPlainObject(entry)) continue;
      const status: SongStatus =
        typeof entry.status === 'string' && VALID_STATUSES.has(entry.status as SongStatus)
          ? (entry.status as SongStatus)
          : 'todo';
      const speed =
        typeof entry.speed === 'number' && Number.isFinite(entry.speed) && entry.speed > 0
          ? entry.speed
          : null;
      const notes = typeof entry.notes === 'string' ? entry.notes.slice(0, 4000) : '';

      state.progress[songId] = { status, speed, notes };
    }
  }

  if (Array.isArray(raw.customSongs)) {
    for (const item of raw.customSongs) {
      if (!isPlainObject(item)) continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const tab = normalizeSlug(item.tab);
      const level =
        typeof item.level === 'number' &&
        Number.isInteger(item.level) &&
        item.level >= 1 &&
        item.level <= 10
          ? item.level
          : 1;
      const title = typeof item.title === 'string' ? item.title.trim() : '';
      const meta = typeof item.meta === 'string' ? item.meta.trim() : '';
      const training = typeof item.training === 'string' ? item.training.trim() : '';
      const metaLabel =
        typeof item.metaLabel === 'string' && item.metaLabel.trim()
          ? item.metaLabel.trim()
          : tab === 'ukulele'
          ? 'Artista'
          : 'Álbum';

      if (!id || !tab || !title || !meta || !training) continue;

      state.customSongs.push({
        id,
        tab,
        level,
        title,
        metaLabel,
        meta,
        training,
        isCustom: true,
      });
    }
  }

  if (isPlainObject(raw.linkedTabs)) {
    for (const [songId, filename] of Object.entries(raw.linkedTabs)) {
      if (!songId || !isSafeFilename(filename)) continue;
      state.linkedTabs[songId] = filename.trim();
    }
  }

  if (Array.isArray(raw.favoriteFiles)) {
    const seenFavorites = new Set<string>();
    for (const item of raw.favoriteFiles) {
      if (!isSafeFilename(item)) continue;
      const trimmed = item.trim();
      if (seenFavorites.has(trimmed)) continue;
      seenFavorites.add(trimmed);
      state.favoriteFiles.push(trimmed);
    }
  }

  if (Array.isArray(raw.favoriteSongs)) {
    const seenSongs = new Set<string>();
    for (const item of raw.favoriteSongs) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed || trimmed.length > 128 || seenSongs.has(trimmed)) continue;
      seenSongs.add(trimmed);
      state.favoriteSongs.push(trimmed);
    }
  }

  if (isPlainObject(raw.fileInstruments)) {
    for (const [filename, rawCategory] of Object.entries(raw.fileInstruments)) {
      if (!isSafeFilename(filename)) continue;
      const parsed = parseInstrumentCategory(
        typeof rawCategory === 'string' ? rawCategory : String(rawCategory ?? '')
      );
      if (!parsed) continue;
      state.fileInstruments[filename.trim()] = parsed;
    }
  }

  return state;
}

export async function loadTrackerState(filePath: string): Promise<TrackerState> {
  try {
    const rawText = await fs.readFile(filePath, 'utf8');
    return sanitizeTrackerState(JSON.parse(rawText));
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      return createDefaultTrackerState();
    }
    throw err;
  }
}

export async function saveTrackerState(filePath: string, raw: unknown): Promise<TrackerState> {
  const sanitized = sanitizeTrackerState(raw);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(sanitized, null, 2)}\n`, 'utf8');
  return sanitized;
}

export async function unlinkFilenameFromTracker(
  filePath: string,
  filename: string
): Promise<TrackerState> {
  const state = await loadTrackerState(filePath);
  let changed = false;

  for (const [songId, linkedFile] of Object.entries(state.linkedTabs)) {
    if (linkedFile === filename) {
      delete state.linkedTabs[songId];
      changed = true;
    }
  }

  const nextFavorites = state.favoriteFiles.filter((fav) => fav !== filename);
  if (nextFavorites.length !== state.favoriteFiles.length) {
    state.favoriteFiles = nextFavorites;
    changed = true;
  }

  if (Object.prototype.hasOwnProperty.call(state.fileInstruments, filename)) {
    delete state.fileInstruments[filename];
    changed = true;
  }

  if (changed) {
    await saveTrackerState(filePath, state);
  }

  return state;
}
