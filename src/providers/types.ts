import type { InstrumentCategory } from '../utils/instruments.js';

export type TabSource = 'guitarprotabs' | 'gtptabs' | 'gprotab' | 'songsterr';
export type BassStatus = 'confirmed' | 'none' | 'unknown';

export interface SearchInput {
  query: string;
  artist?: string;
  song?: string;
  instrument?: InstrumentCategory;
}

export interface TabResult {
  id: string;
  title: string;
  artist: string;
  source: TabSource;
  pageUrl: string;
  downloadUrl?: string;
  downloadable: boolean;
  hasBass: boolean;
  bassStatus: BassStatus;
  instrumentCategories: InstrumentCategory[];
  instrumentsKnown: boolean;
  instruments?: string[];
  fileFormat?: string;
}

export interface ProviderStatus {
  source: TabSource;
  ok: boolean;
  count: number;
  status: 'ok' | 'blocked_by_policy' | 'error';
  message?: string;
  manualSearchUrl?: string;
}

export interface ProviderSearchResult {
  source: TabSource;
  results: TabResult[];
  status: 'ok' | 'blocked_by_policy' | 'error';
  message?: string;
  manualSearchUrl?: string;
}

export type LibraryFileKind = 'tab' | 'chord';

export interface LibraryFile {
  name: string;
  size: number;
  ext: string;
  modifiedAt: string;
  kind: LibraryFileKind;
}
