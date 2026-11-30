import fs from 'node:fs/promises';
import path from 'node:path';

export type PlanAccent = 'emerald' | 'amber' | 'orange' | 'sky' | 'purple' | 'rose';
export type ExternalLinkProvider = 'songsterr' | 'ultimate-guitar' | 'cifraclub';

export interface PlanSong {
  id: string;
  level: number;
  title: string;
  artist?: string;
  metaLabel: string;
  meta: string;
  training: string;
}

export interface PlanTip {
  title: string;
  body: string;
}

export interface StudyPlan {
  id: string;
  order?: number;
  name: string;
  instrument: string;
  accent: PlanAccent;
  searchArtist: string;
  externalLinks: ExternalLinkProvider[];
  tip?: PlanTip;
  levels: Record<string, string>;
  songs: PlanSong[];
  fileName?: string;
}

export interface PlanLoadError {
  file: string;
  error: string;
}

export interface PlansLoadResult {
  plans: StudyPlan[];
  errors: PlanLoadError[];
}

export const PLAN_SLUG_REGEX = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const VALID_ACCENTS = new Set<PlanAccent>([
  'emerald',
  'amber',
  'orange',
  'sky',
  'purple',
  'rose',
]);
const VALID_EXTERNAL_LINKS = new Set<ExternalLinkProvider>([
  'songsterr',
  'ultimate-guitar',
  'cifraclub',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates and normalizes an untrusted study plan JSON payload.
 */
export function validateAndNormalizePlan(raw: unknown, fileName?: string): StudyPlan {
  if (!isPlainObject(raw)) {
    throw new Error('O plano deve ser um objeto JSON.');
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  if (!PLAN_SLUG_REGEX.test(id)) {
    throw new Error(
      'Campo "id" inválido. Use apenas letras minúsculas, números, "-" ou "_" (ex.: "rhcp-slap").'
    );
  }

  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name) {
    throw new Error('Campo obrigatório "name" não pode estar vazio.');
  }

  const instrument = typeof raw.instrument === 'string' ? raw.instrument.trim() : '';
  if (!instrument) {
    throw new Error('Campo obrigatório "instrument" não pode estar vazio.');
  }

  const order =
    typeof raw.order === 'number' && Number.isInteger(raw.order) && raw.order >= 0
      ? raw.order
      : undefined;

  const accent: PlanAccent =
    typeof raw.accent === 'string' && VALID_ACCENTS.has(raw.accent as PlanAccent)
      ? (raw.accent as PlanAccent)
      : 'emerald';

  const searchArtist = typeof raw.searchArtist === 'string' ? raw.searchArtist.trim() : '';

  let externalLinks: ExternalLinkProvider[] = [];
  if (Array.isArray(raw.externalLinks)) {
    externalLinks = raw.externalLinks.filter(
      (lnk): lnk is ExternalLinkProvider =>
        typeof lnk === 'string' && VALID_EXTERNAL_LINKS.has(lnk as ExternalLinkProvider)
    );
  }
  if (externalLinks.length === 0) {
    externalLinks =
      instrument.toLowerCase().includes('ukulele')
        ? ['ultimate-guitar', 'cifraclub']
        : ['songsterr', 'ultimate-guitar'];
  }

  let tip: PlanTip | undefined;
  if (isPlainObject(raw.tip)) {
    const title = typeof raw.tip.title === 'string' ? raw.tip.title.trim() : '';
    const body = typeof raw.tip.body === 'string' ? raw.tip.body.trim() : '';
    if (title && body) {
      tip = { title, body };
    }
  }

  if (!Array.isArray(raw.songs) || raw.songs.length === 0) {
    throw new Error('Campo obrigatório "songs" deve ser uma lista com ao menos 1 música.');
  }

  const seenSongIds = new Set<string>();
  const songs: PlanSong[] = raw.songs.map((entry, idx) => {
    if (!isPlainObject(entry)) {
      throw new Error(`Música na posição ${idx} deve ser um objeto JSON.`);
    }

    const songId = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!PLAN_SLUG_REGEX.test(songId)) {
      throw new Error(
        `Música #${idx + 1} possui "id" inválido ("${songId}"). Use letras minúsculas, números, "-" ou "_".`
      );
    }
    if (seenSongIds.has(songId)) {
      throw new Error(`ID de música duplicado no plano: "${songId}".`);
    }
    seenSongIds.add(songId);

    const level =
      typeof entry.level === 'number' &&
      Number.isInteger(entry.level) &&
      entry.level >= 1 &&
      entry.level <= 10
        ? entry.level
        : null;
    if (level === null) {
      throw new Error(`Música "${songId}" deve ter "level" inteiro entre 1 e 10.`);
    }

    const title = typeof entry.title === 'string' ? entry.title.trim() : '';
    const meta = typeof entry.meta === 'string' ? entry.meta.trim() : '';
    const training = typeof entry.training === 'string' ? entry.training.trim() : '';
    if (!title || !meta || !training) {
      throw new Error(`Música "${songId}" exige os campos "title", "meta" e "training".`);
    }

    const metaLabel =
      typeof entry.metaLabel === 'string' && entry.metaLabel.trim()
        ? entry.metaLabel.trim()
        : 'Álbum';
    const artist =
      typeof entry.artist === 'string' && entry.artist.trim() ? entry.artist.trim() : undefined;

    return {
      id: songId,
      level,
      title,
      ...(artist ? { artist } : {}),
      metaLabel,
      meta,
      training,
    };
  });

  const levels: Record<string, string> = {};
  if (isPlainObject(raw.levels)) {
    for (const [lvlKey, lvlTitle] of Object.entries(raw.levels)) {
      if (typeof lvlTitle === 'string' && lvlTitle.trim()) {
        levels[lvlKey.trim()] = lvlTitle.trim();
      }
    }
  }
  for (const song of songs) {
    const key = String(song.level);
    if (!levels[key]) {
      levels[key] = `Nível ${key}`;
    }
  }

  return {
    id,
    ...(order !== undefined ? { order } : {}),
    name,
    instrument,
    accent,
    searchArtist,
    externalLinks,
    ...(tip ? { tip } : {}),
    levels,
    songs,
    ...(fileName ? { fileName } : {}),
  };
}

function isPlanDataFilename(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith('.json') &&
    lower !== 'plan.schema.json' &&
    !lower.endsWith('.schema.json')
  );
}

/**
 * Loads and validates all study plan JSON files from plansDir.
 */
export async function loadAllPlans(plansDir: string): Promise<PlansLoadResult> {
  await fs.mkdir(plansDir, { recursive: true });
  const entries = await fs.readdir(plansDir, { withFileTypes: true });
  const plans: StudyPlan[] = [];
  const errors: PlanLoadError[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !isPlanDataFilename(entry.name)) continue;

    const fullPath = path.join(plansDir, entry.name);
    try {
      const text = await fs.readFile(fullPath, 'utf8');
      const parsed = JSON.parse(text);
      const plan = validateAndNormalizePlan(parsed, entry.name);
      plans.push(plan);
    } catch (err) {
      errors.push({
        file: entry.name,
        error: err instanceof Error ? err.message : 'Erro ao ler arquivo de plano.',
      });
    }
  }

  plans.sort((a, b) => {
    const orderDiff = (a.order ?? 999) - (b.order ?? 999);
    if (orderDiff !== 0) return orderDiff;
    return a.name.localeCompare(b.name, 'pt-BR');
  });

  return { plans, errors };
}

/**
 * Validates and persists a study plan JSON file inside plansDir.
 */
export async function savePlanFile(plansDir: string, raw: unknown): Promise<StudyPlan> {
  const plan = validateAndNormalizePlan(raw);
  await fs.mkdir(plansDir, { recursive: true });

  // Reuse existing file matching the same plan.id if present
  let targetFileName = `${plan.id}.json`;
  const entries = await fs.readdir(plansDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !isPlanDataFilename(entry.name)) continue;
    try {
      const existingRaw = JSON.parse(await fs.readFile(path.join(plansDir, entry.name), 'utf8'));
      if (isPlainObject(existingRaw) && existingRaw.id === plan.id) {
        targetFileName = entry.name;
        break;
      }
    } catch {
      // Ignore unreadable files while scanning for matching id
    }
  }

  const serialized = {
    $schema: './plan.schema.json',
    id: plan.id,
    ...(plan.order !== undefined ? { order: plan.order } : {}),
    name: plan.name,
    instrument: plan.instrument,
    accent: plan.accent,
    searchArtist: plan.searchArtist,
    externalLinks: plan.externalLinks,
    ...(plan.tip ? { tip: plan.tip } : {}),
    levels: plan.levels,
    songs: plan.songs,
  };

  const targetPath = path.join(plansDir, targetFileName);
  await fs.writeFile(targetPath, `${JSON.stringify(serialized, null, 2)}\n`, 'utf8');

  return { ...plan, fileName: targetFileName };
}

/**
 * Deletes a study plan JSON file matching the given planId.
 */
export async function deletePlanFile(
  plansDir: string,
  planId: string
): Promise<{ deletedFile: string } | null> {
  if (!PLAN_SLUG_REGEX.test(planId)) {
    throw new Error('Identificador de plano inválido.');
  }

  await fs.mkdir(plansDir, { recursive: true });
  const entries = await fs.readdir(plansDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isFile() || !isPlanDataFilename(entry.name)) continue;
    const fullPath = path.join(plansDir, entry.name);
    try {
      const existingRaw = JSON.parse(await fs.readFile(fullPath, 'utf8'));
      if (isPlainObject(existingRaw) && existingRaw.id === planId) {
        await fs.unlink(fullPath);
        return { deletedFile: entry.name };
      }
    } catch {
      // Continue scanning
    }
  }

  return null;
}
