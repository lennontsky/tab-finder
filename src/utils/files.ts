import path from 'node:path';

export const ALLOWED_EXTENSIONS = new Set(['.gp', '.gp3', '.gp4', '.gp5', '.gpx']);

export const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'gprotab.net',
  'www.gprotab.net',
  'guitarprotabs.org',
  'www.guitarprotabs.org',
  'gtptabs.com',
  'www.gtptabs.com',
]);

export const DEFAULT_MAX_REDIRECT_HOPS = 5;
export const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

export class UnsafeDownloadUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeDownloadUrlError';
  }
}

export interface SafeDownloadOptions {
  headers?: Record<string, string>;
  maxRedirects?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface SafeDownloadResult {
  response: Response;
  finalUrl: string;
}

/**
 * Validates that a remote URL uses HTTPS without embedded credentials or custom ports
 * and points to an allowed tab portal host (SSRF protection).
 */
export function validateDownloadUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new UnsafeDownloadUrlError('URL de download inválida.');
  }

  if (parsed.protocol !== 'https:') {
    throw new UnsafeDownloadUrlError('Apenas URLs HTTPS são permitidas para download.');
  }

  if (parsed.username || parsed.password) {
    throw new UnsafeDownloadUrlError('Credenciais embutidas na URL não são permitidas.');
  }

  if (parsed.port !== '') {
    throw new UnsafeDownloadUrlError('Portas customizadas não são permitidas para download.');
  }

  if (!ALLOWED_DOWNLOAD_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new UnsafeDownloadUrlError(`Host não permitido para download: ${parsed.hostname}`);
  }

  return parsed;
}

/**
 * Performs a GET request enforcing manual redirects with SSRF validation on every hop
 * and a single shared timeout signal across the entire redirect chain.
 */
export async function fetchSafeDownload(
  initialUrl: string,
  options: SafeDownloadOptions = {}
): Promise<SafeDownloadResult> {
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECT_HOPS;
  const timeoutMs = options.timeoutMs ?? 20_000;
  const fetchImpl = options.fetchImpl ?? fetch;
  const signal = AbortSignal.timeout(timeoutMs);

  let currentUrl = validateDownloadUrl(initialUrl).toString();

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const validatedUrl = validateDownloadUrl(currentUrl);
    const response = await fetchImpl(validatedUrl.toString(), {
      headers: options.headers,
      redirect: 'manual',
      signal,
    });

    if (REDIRECT_STATUS_CODES.has(response.status)) {
      await response.body?.cancel().catch(() => {});

      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Portal retornou redirecionamento sem cabeçalho Location.');
      }

      if (hop === maxRedirects) {
        throw new Error(`Limite máximo de redirecionamentos excedido (${maxRedirects}).`);
      }

      let nextUrl: string;
      try {
        nextUrl = new URL(location, validatedUrl).toString();
      } catch {
        throw new UnsafeDownloadUrlError('URL de redirecionamento inválida.');
      }

      currentUrl = validateDownloadUrl(nextUrl).toString();
      continue;
    }

    return { response, finalUrl: validatedUrl.toString() };
  }

  throw new Error(`Limite máximo de redirecionamentos excedido (${maxRedirects}).`);
}

/**
 * Detects the Guitar Pro file extension from binary magic headers.
 */
export function detectExtensionFromBuffer(buf: Buffer): string | null {
  if (buf.length < 4) return null;

  const asciiHead = buf.subarray(0, 64).toString('latin1');
  if (asciiHead.includes('FICHIER GUITAR PRO v5')) return '.gp5';
  if (asciiHead.includes('FICHIER GUITAR PRO v4')) return '.gp4';
  if (asciiHead.includes('FICHIER GUITAR PRO v3')) return '.gp3';
  if (asciiHead.includes('FICHIER GUITAR PRO')) return '.gp';

  // GPX container magic bytes
  const head4 = buf.subarray(0, 4).toString('ascii');
  if (head4 === 'BCFS' || head4 === 'BCFZ') return '.gpx';

  // Modern .gp (Guitar Pro 7/8 ZIP container)
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    return '.gp';
  }

  return null;
}

/**
 * Extracts filename from a Content-Disposition HTTP header.
 */
export function extractFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;

  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;\s]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, ''));
    } catch {
      return utf8Match[1].replace(/["']/g, '');
    }
  }

  const quotedMatch = header.match(/filename\s*=\s*"([^"]+)"/i);
  if (quotedMatch?.[1]) return quotedMatch[1];

  const unquotedMatch = header.match(/filename\s*=\s*([^;\s]+)/i);
  if (unquotedMatch?.[1]) return unquotedMatch[1].replace(/["']/g, '');

  return null;
}

/**
 * Checks whether the response payload looks like HTML instead of a binary tab file.
 */
export function isProbablyHtml(buf: Buffer, contentType: string | null): boolean {
  if (contentType && contentType.toLowerCase().includes('text/html')) {
    return true;
  }

  const head = buf.subarray(0, 256).toString('utf8').trimStart().toLowerCase();
  return head.startsWith('<!doctype') || head.startsWith('<html') || head.startsWith('<head');
}

/**
 * Extracts a valid Guitar Pro extension from a filename, URL, or format hint.
 */
export function extractValidExtension(input?: string | null): string | null {
  if (!input) return null;
  const clean = input.trim().toLowerCase();
  for (const ext of ALLOWED_EXTENSIONS) {
    if (clean === ext || clean.endsWith(ext)) {
      return ext;
    }
  }
  const match = clean.match(/\.(gp[345x]?)(?:$|[?#\s"'])/i);
  if (match?.[1]) {
    const candidate = `.${match[1].toLowerCase()}`;
    return ALLOWED_EXTENSIONS.has(candidate) ? candidate : null;
  }
  return null;
}

/**
 * Sanitizes a base name and combines it with a validated Guitar Pro extension.
 */
export function sanitizeFilename(baseName: string, ext: string): string {
  const validExt = ALLOWED_EXTENSIONS.has(ext.toLowerCase()) ? ext.toLowerCase() : '.gp5';

  let stripped = baseName.trim();
  const existingExt = extractValidExtension(stripped);
  if (existingExt && stripped.toLowerCase().endsWith(existingExt)) {
    stripped = stripped.slice(0, -existingExt.length);
  }

  const normalized = stripped
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .slice(0, 120);

  const safeBase = normalized || 'tab';
  return `${safeBase}${validExt}`;
}

/**
 * Resolves a filename inside tabsDir while strictly preventing path traversal.
 */
export function resolveSafeTabPath(tabsDir: string, filename: string): string {
  if (!filename || typeof filename !== 'string') {
    throw new Error('Nome de arquivo inválido.');
  }

  if (
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    filename.includes('\0')
  ) {
    throw new Error('Caminho de arquivo inválido.');
  }

  const ext = path.extname(filename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error('Extensão de arquivo não permitida.');
  }

  const resolvedDir = path.resolve(tabsDir);
  const resolvedFile = path.resolve(resolvedDir, filename);

  if (path.dirname(resolvedFile) !== resolvedDir) {
    throw new Error('Acesso negado fora da pasta tabs.');
  }

  return resolvedFile;
}
