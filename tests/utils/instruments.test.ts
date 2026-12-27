import { describe, expect, it } from 'vitest';
import {
  classifyInstruments,
  parseInstrumentCategory,
} from '../../src/utils/instruments.js';

describe('parseInstrumentCategory', () => {
  it('parses all canonical English instrument categories', () => {
    expect(parseInstrumentCategory('bass')).toBe('bass');
    expect(parseInstrumentCategory('guitar')).toBe('guitar');
    expect(parseInstrumentCategory('acoustic')).toBe('acoustic');
    expect(parseInstrumentCategory('ukulele')).toBe('ukulele');
    expect(parseInstrumentCategory('drums')).toBe('drums');
    expect(parseInstrumentCategory('keys')).toBe('keys');
    expect(parseInstrumentCategory('vocals')).toBe('vocals');
    expect(parseInstrumentCategory('strings')).toBe('strings');
  });

  it('normalizes Portuguese aliases, shorthand, accents, and casing', () => {
    expect(parseInstrumentCategory('  Baixo  ')).toBe('bass');
    expect(parseInstrumentCategory('Violão')).toBe('acoustic');
    expect(parseInstrumentCategory('GUITARRA')).toBe('guitar');
    expect(parseInstrumentCategory('Uke')).toBe('ukulele');
    expect(parseInstrumentCategory('ukelele')).toBe('ukulele');
    expect(parseInstrumentCategory('Bateria')).toBe('drums');
    expect(parseInstrumentCategory('Teclado')).toBe('keys');
    expect(parseInstrumentCategory('Piano')).toBe('keys');
    expect(parseInstrumentCategory('Voz')).toBe('vocals');
    expect(parseInstrumentCategory('Cordas')).toBe('strings');
  });

  it('normalizes Cyrillic E/e homoglyphs', () => {
    expect(parseInstrumentCategory('uk\u0435l\u0435l\u0435')).toBe('ukulele');
    expect(parseInstrumentCategory('K\u0415YS')).toBe('keys');
  });

  it('returns undefined for empty or unknown values', () => {
    expect(parseInstrumentCategory(undefined)).toBeUndefined();
    expect(parseInstrumentCategory(null)).toBeUndefined();
    expect(parseInstrumentCategory('')).toBeUndefined();
    expect(parseInstrumentCategory('   ')).toBeUndefined();
    expect(parseInstrumentCategory('theremin')).toBeUndefined();
  });
});

describe('classifyInstruments', () => {
  it('classifies all 8 instrument categories from track labels', () => {
    const categories = classifyInstruments([
      'Electric Bass (finger)',
      'Overdriven Guitar',
      'Acoustic Guitar (steel)',
      'Soprano Ukulele',
      'Drum Kit',
      'Electric Piano',
      'Lead Vocals',
      'String Ensemble',
    ]);

    expect(categories).toEqual(
      expect.arrayContaining([
        'bass',
        'guitar',
        'acoustic',
        'ukulele',
        'drums',
        'keys',
        'vocals',
        'strings',
      ])
    );
    expect(categories).toHaveLength(8);
  });

  it('does not misclassify bass guitar or acoustic bass tracks as guitar/acoustic', () => {
    expect(classifyInstruments(['Electric Bass Guitar'])).toEqual(['bass']);
    expect(classifyInstruments(['Acoustic Bass'])).toEqual(['bass']);
    expect(classifyInstruments(['Fretless Bass'])).toEqual(['bass']);
    expect(classifyInstruments(['Slap Bass'])).toEqual(['bass']);
    expect(classifyInstruments(['Picked Bass Guitar'])).toEqual(['bass']);
  });

  it('deduplicates repeated categories across multiple tracks', () => {
    expect(
      classifyInstruments(['Distortion Guitar', 'Clean Guitar', 'Lead Guitar', 'Guitarra'])
    ).toEqual(['guitar']);
  });

  it('infers categories from tab titles', () => {
    expect(classifyInstruments(undefined, 'Heathens - Solo Bass Cover')).toEqual(['bass']);
    expect(classifyInstruments(undefined, 'Somewhere Over The Rainbow (Ukulele)')).toEqual([
      'ukulele',
    ]);
    expect(classifyInstruments(undefined, 'Blackbird Acoustic Fingerstyle')).toEqual(['acoustic']);
    expect(classifyInstruments(undefined, 'Tom Sawyer Drum Transcription')).toEqual(['drums']);
    expect(classifyInstruments(undefined, 'Imagine Piano Arrangement')).toEqual(['keys']);
  });

  it('returns an empty array when no tracks or title hints match', () => {
    expect(classifyInstruments()).toEqual([]);
    expect(classifyInstruments(['', '   '], 'Untitled Song')).toEqual([]);
  });
});
