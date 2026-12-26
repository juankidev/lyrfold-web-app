import { SpellEngine } from './spell-engine';
import { SpellRequest, SpellResponse } from './worker-protocol';

/** What the worker does with each message. */
export function createRequestHandler(createEngine: (dictionaries: string) => SpellEngine) {
  let engine: SpellEngine | null = null;

  return async (request: SpellRequest): Promise<SpellResponse> => {
    const { id, language } = request;
    try {
      engine ??= createEngine(request.dictionaries);
      const result =
        request.type === 'check'
          ? await engine.check(language, request.words)
          : await engine.suggest(language, request.word);
      return { id, result };
    } catch (error) {
      return { id, error: String(error) };
    }
  };
}
