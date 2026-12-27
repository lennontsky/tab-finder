import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  deletePlanFile,
  loadAllPlans,
  savePlanFile,
  validateAndNormalizePlan,
} from '../../src/utils/plans-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_PLANS_DIR = path.resolve(__dirname, '..', '..', 'plans');

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'tab-finder-plans-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('validateAndNormalizePlan', () => {
  it('applies defaults for minimal valid non-ukulele plan', () => {
    const plan = validateAndNormalizePlan(
      {
        id: 'rhcp-bass',
        name: '  RHCP Study  ',
        instrument: '  Baixo ',
        songs: [
          {
            id: 'rhcp-1',
            level: 1,
            title: 'Californication',
            meta: 'Californication',
            training: 'Melodic phrasing and dynamics.',
          },
        ],
      },
      'rhcp-bass.json'
    );

    expect(plan).toEqual({
      id: 'rhcp-bass',
      name: 'RHCP Study',
      instrument: 'Baixo',
      accent: 'emerald',
      searchArtist: '',
      externalLinks: ['songsterr', 'ultimate-guitar'],
      levels: { '1': 'Nível 1' },
      songs: [
        {
          id: 'rhcp-1',
          level: 1,
          title: 'Californication',
          metaLabel: 'Álbum',
          meta: 'Californication',
          training: 'Melodic phrasing and dynamics.',
        },
      ],
      fileName: 'rhcp-bass.json',
    });
  });

  it('defaults externalLinks for ukulele plans and filters unknown providers', () => {
    const ukePlan = validateAndNormalizePlan({
      id: 'uke-starter',
      name: 'Ukulele Starter',
      instrument: 'Ukulele',
      externalLinks: ['unknown-provider', 42],
      songs: [
        {
          id: 'uke-1',
          level: 2,
          title: 'Riptide',
          metaLabel: 'Artista',
          meta: 'Vance Joy',
          training: 'Island strum pattern.',
        },
      ],
    });

    expect(ukePlan.externalLinks).toEqual(['ultimate-guitar', 'cifraclub']);
    expect(ukePlan.songs[0].metaLabel).toBe('Artista');
    expect(ukePlan.levels['2']).toBe('Nível 2');
  });

  it('preserves order, tip, artist, and valid externalLinks when provided', () => {
    const plan = validateAndNormalizePlan({
      id: 'mixed-rock',
      order: 0,
      name: 'Mixed Rock',
      instrument: 'Guitarra',
      accent: 'sky',
      searchArtist: 'Various',
      externalLinks: ['cifraclub', 'invalid', 'songsterr'],
      tip: { title: ' Warmup ', body: ' Start at 60% tempo. ' },
      levels: { '1': ' Level 1: Riffs ', '2': '   ' },
      songs: [
        {
          id: 'rock-1',
          level: 1,
          title: 'Smoke on the Water',
          artist: ' Deep Purple ',
          meta: 'Machine Head',
          training: 'Parallel fourths.',
        },
      ],
    });

    expect(plan.order).toBe(0);
    expect(plan.accent).toBe('sky');
    expect(plan.externalLinks).toEqual(['cifraclub', 'songsterr']);
    expect(plan.tip).toEqual({ title: 'Warmup', body: 'Start at 60% tempo.' });
    expect(plan.levels).toEqual({ '1': 'Level 1: Riffs' });
    expect(plan.songs[0].artist).toBe('Deep Purple');
  });

  it('drops incomplete tip objects and falls back on invalid accents', () => {
    const plan = validateAndNormalizePlan({
      id: 'tip-test',
      name: 'Tip Test',
      instrument: 'Baixo',
      accent: 'neon-pink',
      tip: { title: 'Only Title', body: '   ' },
      songs: [
        {
          id: 's1',
          level: 1,
          title: 'Song',
          meta: 'Album',
          training: 'Focus',
        },
      ],
    });

    expect(plan.accent).toBe('emerald');
    expect(plan.tip).toBeUndefined();
  });

  it('rejects non-objects, invalid plan slugs, and missing required fields', () => {
    expect(() => validateAndNormalizePlan(null)).toThrow();
    expect(() => validateAndNormalizePlan([])).toThrow();
    expect(() => validateAndNormalizePlan('text')).toThrow();

    const baseSong = {
      id: 's1',
      level: 1,
      title: 'Song',
      meta: 'Album',
      training: 'Focus',
    };

    const invalidIds = ['', 'Uppercase', 'has spaces', '../evil', '-leading-dash', 'a'.repeat(65)];
    for (const badId of invalidIds) {
      expect(() =>
        validateAndNormalizePlan({
          id: badId,
          name: 'Valid Name',
          instrument: 'Bass',
          songs: [baseSong],
        })
      ).toThrow();
    }

    expect(() =>
      validateAndNormalizePlan({ id: 'p1', name: '  ', instrument: 'Bass', songs: [baseSong] })
    ).toThrow();
    expect(() =>
      validateAndNormalizePlan({ id: 'p1', name: 'Plan', instrument: '', songs: [baseSong] })
    ).toThrow();
    expect(() =>
      validateAndNormalizePlan({ id: 'p1', name: 'Plan', instrument: 'Bass', songs: [] })
    ).toThrow();
    expect(() =>
      validateAndNormalizePlan({ id: 'p1', name: 'Plan', instrument: 'Bass', songs: 'bad' })
    ).toThrow();
  });

  it('rejects invalid song objects, duplicate IDs, bad levels, and missing song fields', () => {
    const wrap = (songs: unknown[]) => ({
      id: 'valid-plan',
      name: 'Valid Plan',
      instrument: 'Bass',
      songs,
    });

    expect(() => validateAndNormalizePlan(wrap([null]))).toThrow();
    expect(() =>
      validateAndNormalizePlan(
        wrap([{ id: 'BAD_ID', level: 1, title: 'T', meta: 'M', training: 'Tr' }])
      )
    ).toThrow();
    expect(() =>
      validateAndNormalizePlan(
        wrap([
          { id: 'dup', level: 1, title: 'T1', meta: 'M', training: 'Tr' },
          { id: 'dup', level: 2, title: 'T2', meta: 'M', training: 'Tr' },
        ])
      )
    ).toThrow(/duplicado/i);

    for (const badLevel of [0, 11, 1.5, '1', null]) {
      expect(() =>
        validateAndNormalizePlan(
          wrap([{ id: 's1', level: badLevel, title: 'T', meta: 'M', training: 'Tr' }])
        )
      ).toThrow();
    }

    expect(() =>
      validateAndNormalizePlan(wrap([{ id: 's1', level: 1, title: '', meta: 'M', training: 'Tr' }]))
    ).toThrow();
    expect(() =>
      validateAndNormalizePlan(wrap([{ id: 's1', level: 1, title: 'T', meta: '', training: 'Tr' }]))
    ).toThrow();
    expect(() =>
      validateAndNormalizePlan(wrap([{ id: 's1', level: 1, title: 'T', meta: 'M', training: '' }]))
    ).toThrow();
  });
});

describe('plans-store filesystem operations', () => {
  it('saves, updates in place, loads (isolating errors), and deletes plans', async () => {
    const dir = await makeTempDir();

    // Schema file and custom *.schema.json must be ignored
    await fs.writeFile(path.join(dir, 'plan.schema.json'), '{}', 'utf8');
    await fs.writeFile(path.join(dir, 'custom.schema.json'), '{}', 'utf8');
    await fs.writeFile(path.join(dir, 'broken.json'), '{not-json', 'utf8');

    // Create a plan stored under a custom filename to verify reuse on update
    await fs.writeFile(
      path.join(dir, 'custom-file.json'),
      JSON.stringify({
        id: 'zeta-plan',
        order: 2,
        name: 'Zeta Plan',
        instrument: 'Baixo',
        songs: [{ id: 'z1', level: 1, title: 'Z', meta: 'M', training: 'T' }],
      }),
      'utf8'
    );

    const saved = await savePlanFile(dir, {
      id: 'alpha-plan',
      order: 1,
      name: 'Alpha Plan',
      instrument: 'Guitarra',
      songs: [{ id: 'a1', level: 1, title: 'A', meta: 'M', training: 'T' }],
    });
    expect(saved.fileName).toBe('alpha-plan.json');

    const updated = await savePlanFile(dir, {
      id: 'zeta-plan',
      order: 2,
      name: 'Zeta Plan Updated',
      instrument: 'Baixo',
      songs: [{ id: 'z1', level: 1, title: 'Z', meta: 'M', training: 'T' }],
    });
    expect(updated.fileName).toBe('custom-file.json');

    const { plans, errors } = await loadAllPlans(dir);
    expect(errors).toHaveLength(1);
    expect(errors[0].file).toBe('broken.json');
    expect(plans.map((p) => p.id)).toEqual(['alpha-plan', 'zeta-plan']);
    expect(plans[1].name).toBe('Zeta Plan Updated');

    await expect(deletePlanFile(dir, '../evil')).rejects.toThrow();
    expect(await deletePlanFile(dir, 'nonexistent')).toBeNull();
    expect(await deletePlanFile(dir, 'zeta-plan')).toEqual({ deletedFile: 'custom-file.json' });

    const afterDelete = await loadAllPlans(dir);
    expect(afterDelete.plans.map((p) => p.id)).toEqual(['alpha-plan']);
  });

  it('validates all real study plans committed in ./plans/*.json without errors', async () => {
    const { plans, errors } = await loadAllPlans(REPO_PLANS_DIR);
    expect(errors).toEqual([]);
    expect(plans.length).toBeGreaterThan(0);
  });
});
