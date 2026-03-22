export interface ElasticSearchHit {
  _id?: string;
  _score?: number;
  _source?: Record<string, unknown>;
}

export interface ElasticSearchBody {
  hits?: {
    total?: number | { value?: number };
    hits?: ElasticSearchHit[];
  };
  took?: number;
}

export interface SearchHitsResponse {
  hits: Array<Record<string, unknown> & { id: string; score: number }>;
  total: number;
  page: number;
  limit: number;
  took_ms: number;
}
