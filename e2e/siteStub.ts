// Stands in for the services that the server reads: the opportunity API and features.json. It has no texts, so the
// server-rendered pages use the bundled ones.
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
  let body: string | undefined;
  if (pathname === '/yksilo/config/features.json') {
    body = await readFile('config/features.json', 'utf-8');
  } else if (pathname === '/yksilo/api/mahdollisuudet/aktiiviset') {
    body = JSON.stringify([
      ...tyomahdollisuudet.map(({ dto }) => ({ ...dto, tyyppi: 'TYOMAHDOLLISUUS' })),
      ...koulutusmahdollisuudet.map(({ dto }) => ({ ...dto, tyyppi: 'KOULUTUSMAHDOLLISUUS' })),
    ]);
  } else {
    body = JSON.stringify(opportunities.find((dto) => dto.id === id));
  }
  response.writeHead(body === undefined ? 404 : 200, { 'Content-Type': 'application/json' }).end(body);
}).listen(Number(process.argv[2]));
