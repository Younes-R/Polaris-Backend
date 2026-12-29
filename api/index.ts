import type { IncomingMessage, ServerResponse } from 'http';
import { createNestApp } from '../src/main';

let cachedServer: ((req: IncomingMessage, res: ServerResponse) => void) | null =
  null;

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (!cachedServer) {
    const app = await createNestApp();
    await app.init();
    cachedServer = app.getHttpAdapter().getInstance();
  }
  return cachedServer(req, res);
}
