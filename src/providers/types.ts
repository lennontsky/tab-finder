export type TabSource = 'songsterr' | 'gprotab' | 'guitarprotabs';

export interface TabResult {
  id: string;
  title: string;
  artist: string;
  source: TabSource;
  pageUrl: string;
  downloadUrl?: string;
  hasBass: boolean;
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

export interface LibraryFile {
  name: string;
  size: number;
  ext: string;
  modifiedAt: string;
}
