// Tiny static server for previewing "When the Mountain Calls" locally.
//
// Usage: node serve.ts [port]
// The port may also come from the PORT environment variable; 8080 is
// the default. We bind to the loopback interface only — this is a
// development convenience, not something to expose to a network.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const entryDir: string = dirname(fileURLToPath(import.meta.url));
const gameRoot: string = resolve(entryDir, 'game');

const requestedPort: string | undefined = process.argv[2] ?? process.env.PORT;
const port: number = requestedPort === undefined ? 8080 : Number(requestedPort);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error(`serve: invalid port "${requestedPort}"`);
  process.exit(1);
}

// Content types for everything the game folder is expected to contain.
const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function sendText(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(body);
}

// Turn a request URL into an absolute path inside game/, or null when
// the URL tries to escape that folder (encoded dots, backslashes, ...).
function resolveRequestPath(rawUrl: string): string | null {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, 'http://127.0.0.1').pathname);
  } catch {
    return null;
  }
  if (pathname === '/') {
    pathname = '/index.html';
  }
  const candidate: string = resolve(join(gameRoot, normalize(pathname)));
  if (candidate !== gameRoot && !candidate.startsWith(gameRoot + sep)) {
    return null;
  }
  return candidate;
}

function handle(req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, 'Method not allowed\n');
    return;
  }
  const filePath = resolveRequestPath(req.url ?? '/');
  if (filePath === null) {
    sendText(res, 403, 'Forbidden\n');
    return;
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    sendText(res, 404, 'Not found\n');
    return;
  }
  const type = MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  const body = readFileSync(filePath);
  // no-cache keeps local iteration honest: edits show up on reload
  // instead of being masked by a stale browser copy.
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': body.byteLength,
    'Cache-Control': 'no-cache',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

const server = createServer(handle);
server.listen(port, '127.0.0.1', () => {
  console.log(`serve: When the Mountain Calls at http://127.0.0.1:${port}/`);
});
