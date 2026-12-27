import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildServer, GLOBAL_BODY_LIMIT } from '../src/server.js';

let tempRoot = '';
let app: FastifyInstance;

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'tab-finder-server-'));
  app = await buildServer({
    logger: false,
    tabsDir: path.join(tempRoot, 'tabs'),
    dataDir: path.join(tempRoot, 'data'),
    plansDir: path.join(tempRoot, 'plans'),
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await app.close();
  await fs.rm(tempRoot, { recursive: true, force: true });
});

describe('POST /api/download security hardening', () => {
  it('rejects HTTP URLs, non-allowlisted hosts, and Songsterr downloads with 400', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const httpRes = await app.inject({
      method: 'POST',
      url: '/api/download',
      payload: { downloadUrl: 'http://gprotab.net/tabs/song.gp5' },
    });
    expect(httpRes.statusCode).toBe(400);

    const evilHostRes = await app.inject({
      method: 'POST',
      url: '/api/download',
      payload: { downloadUrl: 'https://evil.example/song.gp5' },
    });
    expect(evilHostRes.statusCode).toBe(400);

    const songsterrRes = await app.inject({
      method: 'POST',
      url: '/api/download',
      payload: { pageUrl: 'https://www.songsterr.com/a/wsa/song', source: 'songsterr' },
    });
    expect(songsterrRes.statusCode).toBe(400);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('blocks SSRF redirects to loopback addresses with 400 and stops after 1 fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1:8080/internal' },
      })
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/download',
      payload: { downloadUrl: 'https://gprotab.net/tabs/song?download' },
    });

    expect(res.statusCode).toBe(400);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[1]?.redirect).toBe('manual');
  });
});

describe('Fastify bodyLimit scoping', () => {
  it('rejects payloads larger than 1 MiB on standard JSON routes with 413', async () => {
    const oversizedPayload = JSON.stringify({ data: 'x'.repeat(GLOBAL_BODY_LIMIT + 1024) });

    const res = await app.inject({
      method: 'POST',
      url: '/api/plans',
      headers: { 'content-type': 'application/json' },
      payload: oversizedPayload,
    });

    expect(res.statusCode).toBe(413);
  });

  it('allows payloads above 1 MiB on /api/library/upload (validation returns 400 instead of 413)', async () => {
    const largeInvalidBase64 = Buffer.alloc(1.2 * 1024 * 1024, 0x41).toString('base64');

    const res = await app.inject({
      method: 'POST',
      url: '/api/library/upload',
      payload: {
        filename: 'not-a-tab.txt',
        contentBase64: largeInvalidBase64,
      },
    });

    expect(res.statusCode).toBe(400);
  });
});
