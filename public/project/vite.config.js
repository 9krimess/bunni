import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
const gameTypes = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.gif':'image/gif',
  '.svg':'image/svg+xml', '.wasm':'application/wasm', '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.mp4':'video/mp4' };
const gameAssets = {
  name: 'sugar-existing-game-folder',
  configureServer(server) {
    server.middlewares.use('/games', (request, response, next) => {
      let path;
      try { path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
      catch { response.writeHead(400); response.end(); return; }
      const games = resolve('games');
      const file = resolve(games, '.' + path);
      const publicFile = resolve('public/games', '.' + path);
      if (!file.startsWith(games + sep)) { response.writeHead(403); response.end(); return; }
      if (existsSync(file) && statSync(file).isFile()) {
        response.setHeader('Content-Type', gameTypes[extname(file)] || 'application/octet-stream');
        createReadStream(file).pipe(response);
      } else if (existsSync(publicFile) && statSync(publicFile).isFile()) next();
      else {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('This game asset was not included. Drop your games folder into public/games (or keep the existing sibling games folder).');
      }
    });
  },
};
export default defineConfig({
  plugins: [react(), gameAssets],
  server: {
    proxy: {
      // TMDB's image CDN does not consistently send CORS headers; LiquidDrag's
      // actual WebGL textures need same-origin artwork, not an imitation effect.
      '/tmdb-image': {
        target: 'https://image.tmdb.org', changeOrigin: true,
        rewrite: path => path.replace(/^\/tmdb-image/, '/t/p'),
      },
    },
  },
});
