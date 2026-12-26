/// <reference lib="webworker" />
import { loadModule } from '@farscrl/hunspell-wasm';

import { createRequestHandler } from './handle-request';
import { createSpellEngine } from './spell-engine';
import { SpellRequest } from './worker-protocol';

const handle = createRequestHandler((dictionaries) =>
  createSpellEngine({
    loadModule,
    readFile: async (path) => {
      const response = await fetch(new URL(path, dictionaries));
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    },
  }),
);

addEventListener('message', async ({ data }: MessageEvent<SpellRequest>) => {
  postMessage(await handle(data));
});
