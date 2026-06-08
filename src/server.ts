import { createRuntimeServer } from './http.js';

const port = Number.parseInt(process.env.AZENT_MATE_PORT ?? '8765', 10);
const host = process.env.AZENT_MATE_HOST ?? '127.0.0.1';

const runtime = await createRuntimeServer({ host, port });

console.log(`Azent-Mate runtime listening on ${runtime.url}`);
