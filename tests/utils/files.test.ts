import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  ALLOWED_DOWNLOAD_HOSTS,
  detectExtensionFromBuffer,
  extractFilenameFromDisposition,
  extractValidExtension,
  fetchSafeDownload,
  isProbablyHtml,
  resolveSafeTabPath,
  sanitizeFilename,
  UnsafeDownloadUrlError,
  validateDownloadUrl,
} from '../../src/utils/files.js';

describe('sanitizeFilename', () => {
  it('normalizes accents, spaces, and special characters with valid extension', () => {
    expect(sanitizeFilename('João & Maria — Ao Vivo!', '.gp5')).toBe('Joao-Maria-Ao-Vivo.gp5');
  });

  it('strips path separators and traversal tokens from base name', () => {
    expect(sanitizeFilename('../../etc/passwd', '.gp4')).toBe('etc-passwd.gp4');
    expect(sanitizeFilename('folder\\sub\\track', '.gpx')).toBe('folder-sub-track.gpx');
  });

  it('avoids duplicating an existing valid Guitar Pro extension', () => {
    expect(sanitizeFilename('Come Together.gp5', '.gp5')).toBe('Come-Together.gp5');
    expect(sanitizeFilename('Come Together.GPX', '.gp4')).toBe('Come-Together.gp4');
  });

  it('falls back to .gp5 when provided extension is invalid', () => {
    expect(sanitizeFilename('My Song', '.exe')).toBe('My-Song.gp5');
    expect(sanitizeFilename('My Song', '.TXT')).toBe('My-Song.gp5');
  });

  it('falls back to "tab" when base name becomes empty after sanitization', () => {
    expect(sanitizeFilename('   ///...---   ', '.gp3')).toBe('tab.gp3');
  });

  it('truncates long base names to 120 characters before appending extension', () => {
    const longName = 'a'.repeat(200);
    const result = sanitizeFilename(longName, '.gp5');
    expect(result).toBe(`${'a'.repeat(120)}.gp5`);
  });
});

describe('extractValidExtension', () => {
  it('extracts allowed .gp* extensions case-insensitively and from URLs', () => {
    expect(extractValidExtension('.gp')).toBe('.gp');
    expect(extractValidExtension('track.gp3')).toBe('.gp3');
    expect(extractValidExtension('TRACK.GP4')).toBe('.gp4');
    expect(extractValidExtension('song.gp5?download=1')).toBe('.gp5');
    expect(extractValidExtension('https://gprotab.net/tabs/song.gpx#top')).toBe('.gpx');
  });

  it('rejects disallowed extensions and empty inputs', () => {
    expect(extractValidExtension('malware.exe')).toBeNull();
    expect(extractValidExtension('notes.txt')).toBeNull();
    expect(extractValidExtension('index.html')).toBeNull();
    expect(extractValidExtension('future.gp6')).toBeNull();
    expect(extractValidExtension('')).toBeNull();
    expect(extractValidExtension(null)).toBeNull();
    expect(extractValidExtension(undefined)).toBeNull();
  });
});

describe('resolveSafeTabPath', () => {
  const tabsDir = path.resolve('virtual-tabs-dir');

  it('resolves valid filenames strictly inside tabsDir', () => {
    for (const name of ['a.gp', 'b.gp3', 'c.gp4', 'd.gp5', 'e.gpx']) {
      const resolved = resolveSafeTabPath(tabsDir, name);
      expect(resolved).toBe(path.join(tabsDir, name));
      expect(path.dirname(resolved)).toBe(tabsDir);
    }
  });

  it('blocks path traversal, separators, null bytes, and empty strings', () => {
    const malicious = [
      '',
      '../secret.gp5',
      '..\\secret.gp5',
      'sub/file.gp5',
      'sub\\file.gp5',
      'foo..bar.gp5',
      'song.gp5\0.txt',
      'song\0.gp5',
      '/etc/passwd.gp5',
      'C:\\Windows\\System32\\cmd.gp5',
    ];

    for (const input of malicious) {
      expect(() => resolveSafeTabPath(tabsDir, input)).toThrow();
    }
  });

  it('blocks disallowed file extensions', () => {
    expect(() => resolveSafeTabPath(tabsDir, 'notes.txt')).toThrow();
    expect(() => resolveSafeTabPath(tabsDir, 'payload.exe')).toThrow();
    expect(() => resolveSafeTabPath(tabsDir, 'page.html')).toThrow();
    expect(() => resolveSafeTabPath(tabsDir, 'noext')).toThrow();
  });
});

describe('validateDownloadUrl', () => {
  it('accepts HTTPS URLs on every allowlisted host (including explicit :443)', () => {
    for (const host of ALLOWED_DOWNLOAD_HOSTS) {
      const url = validateDownloadUrl(`https://${host}/tabs/example.gp5`);
      expect(url.hostname).toBe(host);
      expect(url.protocol).toBe('https:');

      const with443 = validateDownloadUrl(`https://${host}:443/tabs/example.gp5`);
      expect(with443.port).toBe('');
    }
  });

  it('rejects non-HTTPS protocols, non-allowlisted hosts, IPs, credentials, and custom ports', () => {
    const rejected = [
      'not-a-url',
      'http://gprotab.net/tabs/song.gp5',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'https://evil.com/song.gp5',
      'https://gprotab.net.evil.com/song.gp5',
      'https://sub.gprotab.net/song.gp5',
      'https://127.0.0.1/admin',
      'https://169.254.169.254/latest/meta-data/',
      'https://user:pass@gprotab.net/tabs/song.gp5',
      'https://user@gprotab.net/tabs/song.gp5',
      'https://gprotab.net:8443/tabs/song.gp5',
    ];

    for (const candidate of rejected) {
      expect(() => validateDownloadUrl(candidate)).toThrow(UnsafeDownloadUrlError);
    }
  });
});

describe('fetchSafeDownload', () => {
  it('validates initial URL before invoking fetchImpl', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    await expect(
      fetchSafeDownload('http://127.0.0.1:8080/internal', { fetchImpl: fetchMock })
    ).rejects.toBeInstanceOf(UnsafeDownloadUrlError);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses redirect: manual and follows valid relative and allowlisted HTTPS redirects', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: '/step-two.gp5' } })
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { location: 'https://www.gprotab.net/final/file.gp5' },
        })
      )
      .mockResolvedValueOnce(new Response('binary-content', { status: 200 }));

    const result = await fetchSafeDownload('https://gprotab.net/start', {
      headers: { 'User-Agent': 'TabFinderTest' },
      fetchImpl: fetchMock,
    });

    expect(result.response.status).toBe(200);
    expect(result.finalUrl).toBe('https://www.gprotab.net/final/file.gp5');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const call of fetchMock.mock.calls) {
      expect(call[1]?.redirect).toBe('manual');
    }
  });

  it('blocks SSRF redirect to disallowed host without issuing the second fetch', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'https://169.254.169.254/latest/meta-data/' },
      })
    );

    await expect(
      fetchSafeDownload('https://gprotab.net/start', { fetchImpl: fetchMock })
    ).rejects.toBeInstanceOf(UnsafeDownloadUrlError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('blocks protocol downgrade redirect to HTTP without issuing the second fetch', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(null, {
        status: 307,
        headers: { location: 'http://gprotab.net/downgraded.gp5' },
      })
    );

    await expect(
      fetchSafeDownload('https://gprotab.net/start', { fetchImpl: fetchMock })
    ).rejects.toBeInstanceOf(UnsafeDownloadUrlError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects redirects exceeding maxRedirects', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://gprotab.net/loop' },
        })
    );

    await expect(
      fetchSafeDownload('https://gprotab.net/loop', {
        maxRedirects: 2,
        fetchImpl: fetchMock,
      })
    ).rejects.toThrow(/redirecionamentos/i);

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('rejects redirect responses missing Location header', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 302 }));

    await expect(
      fetchSafeDownload('https://gprotab.net/no-location', { fetchImpl: fetchMock })
    ).rejects.toThrow(/Location/);
  });
});

describe('binary & HTTP helpers', () => {
  it('detects Guitar Pro extensions from binary magic bytes', () => {
    expect(detectExtensionFromBuffer(Buffer.from('FICHIER GUITAR PRO v5.00'))).toBe('.gp5');
    expect(detectExtensionFromBuffer(Buffer.from('FICHIER GUITAR PRO v4.06'))).toBe('.gp4');
    expect(detectExtensionFromBuffer(Buffer.from('FICHIER GUITAR PRO v3.00'))).toBe('.gp3');
    expect(detectExtensionFromBuffer(Buffer.from('FICHIER GUITAR PRO v2.00'))).toBe('.gp');
    expect(detectExtensionFromBuffer(Buffer.from('BCFSdata'))).toBe('.gpx');
    expect(detectExtensionFromBuffer(Buffer.from('BCFZdata'))).toBe('.gpx');
    expect(detectExtensionFromBuffer(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]))).toBe('.gp');
    expect(detectExtensionFromBuffer(Buffer.from('unknown'))).toBeNull();
    expect(detectExtensionFromBuffer(Buffer.from('ab'))).toBeNull();
  });

  it('extracts filenames from Content-Disposition headers', () => {
    expect(
      extractFilenameFromDisposition("attachment; filename*=UTF-8''Come%20Together.gp5")
    ).toBe('Come Together.gp5');
    expect(extractFilenameFromDisposition('attachment; filename="Let It Be.gp4"')).toBe(
      'Let It Be.gp4'
    );
    expect(extractFilenameFromDisposition('attachment; filename=track.gpx')).toBe('track.gpx');
    expect(extractFilenameFromDisposition(null)).toBeNull();
  });

  it('detects HTML responses via content-type or payload prefix', () => {
    expect(isProbablyHtml(Buffer.from('binary'), 'text/html; charset=utf-8')).toBe(true);
    expect(isProbablyHtml(Buffer.from('  <!DOCTYPE html><html></html>'), null)).toBe(true);
    expect(isProbablyHtml(Buffer.from('<html><body>Error</body></html>'), null)).toBe(true);
    expect(isProbablyHtml(Buffer.from('<head></head>'), null)).toBe(true);
    expect(
      isProbablyHtml(Buffer.from('FICHIER GUITAR PRO v5.00'), 'application/octet-stream')
    ).toBe(false);
  });
});
