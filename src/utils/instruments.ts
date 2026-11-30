export const INSTRUMENT_CATEGORIES = [
  'bass',
  'guitar',
  'acoustic',
  'ukulele',
  'drums',
  'keys',
  'vocals',
  'strings',
] as const;

export type InstrumentCategory = (typeof INSTRUMENT_CATEGORIES)[number];

export const VALID_INSTRUMENT_SET = new Set<string>(INSTRUMENT_CATEGORIES);

const INSTRUMENT_ALIASES: Record<string, InstrumentCategory> = {
  bass: 'bass',
  baixo: 'bass',
  guitar: 'guitar',
  guitarra: 'guitar',
  acoustic: 'acoustic',
  violao: 'acoustic',
  ukulele: 'ukulele',
  ukelele: 'ukulele',
  uke: 'ukulele',
  drums: 'drums',
  drum: 'drums',
  bateria: 'drums',
  keys: 'keys',
  keyboard: 'keys',
  keyboards: 'keys',
  piano: 'keys',
  teclado: 'keys',
  vocals: 'vocals',
  vocal: 'vocals',
  voice: 'vocals',
  voz: 'vocals',
  strings: 'strings',
  cordas: 'strings',
};

function normalizeInstrumentText(text: string): string {
  return text
    .replace(/\u0415/g, 'E')
    .replace(/\u0435/g, 'e')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Parses a raw instrument query parameter (EN or PT) into a normalized InstrumentCategory.
 */
export function parseInstrumentCategory(value?: string | null): InstrumentCategory | undefined {
  if (!value) return undefined;
  const normalized = normalizeInstrumentText(value);
  if (VALID_INSTRUMENT_SET.has(normalized)) {
    return normalized as InstrumentCategory;
  }
  return INSTRUMENT_ALIASES[normalized];
}

/**
 * Classifies an array of track/instrument labels (plus optional tab title hints)
 * into standardized InstrumentCategory tags.
 */
export function classifyInstruments(
  instruments?: string[],
  title?: string
): InstrumentCategory[] {
  const categories = new Set<InstrumentCategory>();

  if (Array.isArray(instruments)) {
    for (const raw of instruments) {
      const norm = normalizeInstrumentText(raw);
      if (!norm) continue;

      const isBass = /\bbass\b|baixo|fretless|slap/i.test(norm);
      if (isBass) {
        categories.add('bass');
      }

      if (/ukulele|ukelele|\buke\b/i.test(norm)) {
        categories.add('ukulele');
      }

      // Strip bass-specific phrases so "Bass Guitar" or "Acoustic Bass" aren't misclassified as guitar/acoustic
      const withoutBassPhrases = norm
        .replace(/\b(?:electric|acoustic|synth|fretless|slap|picked|fingered)?\s*bass\s*(?:guitar)?\b/gi, ' ')
        .trim();

      if (withoutBassPhrases) {
        if (/acoustic|nylon|steel|violao|fingerstyle/i.test(withoutBassPhrases)) {
          categories.add('acoustic');
        }
        if (/guitar|guitarra|overdrive|distortion|clean|lead|rhythm/i.test(withoutBassPhrases)) {
          categories.add('guitar');
        }
      }

      if (/drum|percussion|bateria|kit/i.test(norm)) {
        categories.add('drums');
      }

      if (/piano|keyboard|organ|synth|teclado|clavinet|harpsichord|epiano/i.test(norm)) {
        categories.add('keys');
      }

      if (/vocal|voice|choir|voz|sing/i.test(norm)) {
        categories.add('vocals');
      }

      if (/violin|cello|viola|strings|ensemble|brass|reed|sax|trumpet|flute|harmonica/i.test(norm)) {
        categories.add('strings');
      }
    }
  }

  if (title) {
    const normTitle = normalizeInstrumentText(title);
    if (/\bbass\b|baixo/i.test(normTitle)) categories.add('bass');
    if (/\bukulele\b|\buke\b/i.test(normTitle)) categories.add('ukulele');
    if (/\bacoustic\b|fingerstyle|unplugged/i.test(normTitle)) categories.add('acoustic');
    if (/\bdrum(s)?\b/i.test(normTitle)) categories.add('drums');
    if (/\bpiano\b/i.test(normTitle)) categories.add('keys');
  }

  return Array.from(categories);
}
