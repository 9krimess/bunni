import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./dist', import.meta.url)));
// Preserve the sibling games/ tree on an existing Northflank deployment. Those
// separate game files were not embedded in the supplied sugar.html.
const externalGames = resolve(process.env.SUGAR_GAMES_DIR || fileURLToPath(new URL('./games', import.meta.url)));
if (!existsSync(resolve(root, 'index.html'))) {
  console.error('Build missing. Run npm run build before npm start.');
  process.exit(1);
}
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.jpeg': 'image/jpeg',
  '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.mp4': 'video/mp4' };
const server = http.createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400); response.end(); return; }
  if (pathname.startsWith('/tmdb-image/')) {
    if (!/^\/tmdb-image\/(w92|w154|w185|w342|w500|w780|w1280|original)\/[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(pathname)) {
      response.writeHead(400); response.end('Invalid artwork path'); return;
    }
    try {
      const upstream = await fetch('https://image.tmdb.org/t/p/' + pathname.slice('/tmdb-image/'.length),
        { signal: AbortSignal.timeout(15000) });
      if (!upstream.ok) { response.writeHead(upstream.status); response.end(); return; }
      const data = Buffer.from(await upstream.arrayBuffer());
      if (data.length > 12_000_000) { response.writeHead(413); response.end(); return; }
      response.writeHead(200, { 'Content-Type': upstream.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
      if (request.method === 'HEAD') response.end(); else response.end(data);
    } catch { response.writeHead(502); response.end('Movie artwork could not load'); }
    return;
  }
  let file = resolve(root, '.' + pathname);
  if (file !== root && !file.startsWith(root + sep)) { response.writeHead(403); response.end(); return; }
  if (pathname.startsWith('/games/') && existsSync(externalGames)) {
    const game = resolve(externalGames, '.' + pathname.slice('/games'.length));
    if (game.startsWith(externalGames + sep) && existsSync(game) && statSync(game).isFile()) file = game;
  }
  if (pathname.startsWith('/games/') && (!existsSync(file) || !statSync(file).isFile())) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('This game asset was not included. Keep the existing games folder or copy it into public/games before building.');
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) file = resolve(root, 'index.html');
  response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': extname(file) === '.html' || file.includes('legacy-') ? 'no-cache' : 'public, max-age=3600' });
  if (request.method === 'HEAD') response.end(); else createReadStream(file).pipe(response);
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log(`Sugar production server listening on PORT ${process.env.PORT || 3000}`);
});
