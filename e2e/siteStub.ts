// Stands in for the site at `SITE_URL`: the opportunity API and features.json.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

import { koulutusmahdollisuudet, tyomahdollisuudet } from './catalog.ts';

const UNAVAILABLE = 'b0000000-0000-4000-8000-000000000003';

const opportunities = [...tyomahdollisuudet, ...koulutusmahdollisuudet].map(({ dto }) => dto);

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const id = /^\/yksilo\/api\/(?:tyomahdollisuudet|koulutusmahdollisuudet)\/([^/]+)$/.exec(pathname)?.[1];
  if (id === UNAVAILABLE) {
    return void response.writeHead(500).end();
  }
  const body =
    pathname === '/yksilo/config/features.json'
      ? await readFile('config/features.json', 'utf-8')
      : JSON.stringify(opportunities.find((dto) => dto.id === id));
  response.writeHead(body === undefined ? 404 : 200, { 'Content-Type': 'application/json' }).end(body);
}).listen(Number(process.argv[2]));
