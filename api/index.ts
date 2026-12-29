import type { IncomingMessage, ServerResponse } from 'http';
import { createNestApp } from '../src/main';

type HttpHandler = (req: IncomingMessage, res: ServerResponse) => void;

let cachedServer: HttpHandler | null = null;

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (!cachedServer) {
    const app = await createNestApp();
    await app.init();
    cachedServer = app.getHttpAdapter().getInstance() as HttpHandler;
  }

  const server = cachedServer;
  return server(req, res);
}
