import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

type DevRequest = {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  on: (event: 'data' | 'end', handler: (chunk?: unknown) => void) => void;
};

type DevResponse = {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
};

const processEnv = () =>
  (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

const readBody = (req: DevRequest) =>
  new Promise<string>((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      body += String(chunk ?? '');
    });
    req.on('end', () => resolve(body));
  });

const devApi = (): Plugin => ({
  name: 'paranoid-dev-api',
  apply: 'serve',
  configResolved(config) {
    const fileEnv = loadEnv(config.mode, config.root, '');
    for (const [key, value] of Object.entries(fileEnv)) {
      if (!processEnv()[key]) processEnv()[key] = value;
    }
  },
  configureServer(server) {
    server.middlewares.use('/api/room', (rawReq, rawRes) => {
      const req = rawReq as DevRequest;
      const res = rawRes as unknown as DevResponse;
      void (async () => {
        try {
          const mod = (await server.ssrLoadModule('/api/room.ts')) as {
            default: (request: Request) => Promise<Response>;
          };
          const host = req.headers.host;
          const origin = `http://${Array.isArray(host) ? host[0] : (host ?? '127.0.0.1')}`;
          const method = req.method ?? 'GET';
          const body = method === 'POST' ? await readBody(req) : undefined;
          const out = await mod.default(
            new Request(`${origin}/api/room${req.url ?? ''}`, { method, body }),
          );
          res.statusCode = out.status;
          out.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await out.text());
        } catch {
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: 'dev api failed' }));
        }
      })();
    });
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
});
