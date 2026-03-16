export const SEARCH_ENGINE_PORT = Symbol('SEARCH_ENGINE_PORT');

export type SearchEnginePayload = Record<string, unknown>;
export type SearchEngineQuery = Record<string, unknown>;

export interface SearchEnginePort {
  search(
    index: string,
    query: SearchEngineQuery,
    options?: { from?: number; size?: number },
  ): Promise<unknown>;
  indexDocument(
    index: string,
    id: string,
    body: SearchEnginePayload,
  ): Promise<unknown>;
  deleteDocument(index: string, id: string): Promise<unknown>;
}
