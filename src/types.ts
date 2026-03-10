// ---------------------------------------------------------------------------
// Client configuration
// ---------------------------------------------------------------------------

export interface FacetFieldConfig {
  type: "string" | "number" | "array";
  ranges?: MarqoFacetRange[];
}

export interface MarqoClientConfig {
  url: string;
  indexName: string;
  indexId: string;

  facetFields?: Record<string, FacetFieldConfig>;

  collectionName?: string;

  userId?: string;
  sessionId?: string;
  profileId?: string;
}

// ---------------------------------------------------------------------------
// Marqo ecommerce API — request types
// ---------------------------------------------------------------------------

export interface MarqoSearchRequest {
  q?: string;
  limit?: number;
  offset?: number;
  filter?: string;
  attributesToRetrieve?: string[];
  facets?: MarqoFacetsParam;
  sortBy?: MarqoSortBy;
  profileId?: string;
  userId?: string;
  sessionId?: string;
}

export interface MarqoCollectionsRequest {
  collectionName: string;
  limit?: number;
  offset?: number;
  filter?: string;
  attributesToRetrieve?: string[];
  facets?: MarqoFacetsParam;
  sortBy?: MarqoSortBy;
  profileId?: string;
  userId?: string;
  sessionId?: string;
}

export interface MarqoFacetsParam {
  fields: Record<string, MarqoFacetFieldParam>;
  maxResults?: number;
  maxDepth?: number;
  order?: "asc" | "desc";
}

export interface MarqoFacetFieldParam {
  type: "string" | "number" | "array";
  maxResults?: number;
  ranges?: MarqoFacetRange[];
  excludeTerms?: string[];
}

export interface MarqoFacetRange {
  from?: number;
  to?: number;
  name?: string;
}

export interface MarqoSortBy {
  fields: MarqoSortField[];
  sortDepth?: number;
  minSortCandidates?: number;
}

export interface MarqoSortField {
  fieldName: string;
  order?: "asc" | "desc";
  missing?: "first" | "last";
}

// ---------------------------------------------------------------------------
// Marqo ecommerce API — response types
// ---------------------------------------------------------------------------

export interface MarqoSearchResponse {
  hits: MarqoHit[];
  limit: number;
  offset: number;
  query: string | Record<string, number>;
  totalHits?: number;
  processingTimeMs?: number;
  facets?: Record<string, Record<string, MarqoFacetValue>>;
}

export interface MarqoHit {
  _id: string;
  _score: number;
  [key: string]: unknown;
}

export interface MarqoFacetValue {
  count: number;
  min?: number;
  max?: number;
  avg?: number;
  sum?: number;
}

// ---------------------------------------------------------------------------
// Marqo ecommerce API — recommendations
// ---------------------------------------------------------------------------

export interface MarqoSimilarRequest {
  documentIds: string[];
  limit?: number;
  offset?: number;
  filter?: string;
  attributesToRetrieve?: string[];
  userId?: string;
  sessionId?: string;
}

export interface MarqoForYouRequest {
  userId: string;
  interactionTypes?: string[];
  limit?: number;
  offset?: number;
  filter?: string;
  attributesToRetrieve?: string[];
  sessionId?: string;
}

export interface MarqoRecommendResponse {
  hits: MarqoHit[];
  processingTimeMs?: number;
}

// ---------------------------------------------------------------------------
// Marqo ecommerce API — suggestions
// ---------------------------------------------------------------------------

export interface MarqoSuggestionsRequest {
  q: string;
  limit?: number;
  userId?: string;
  sessionId?: string;
}

export interface MarqoSuggestionsResponse {
  suggestions: MarqoSuggestion[];
}

export interface MarqoSuggestion {
  suggestion: string;
}

// ---------------------------------------------------------------------------
// InstantSearch.js — request types (subset we consume)
// ---------------------------------------------------------------------------

export interface ISSearchRequest {
  indexName: string;
  query?: string;
  params?: ISSearchParams;
}

export interface ISSearchParams {
  page?: number;
  hitsPerPage?: number;
  facets?: string[];
  facetFilters?: ISFacetFilters;
  numericFilters?: string[];
  filters?: string;
  maxValuesPerFacet?: number;
  attributesToSnippet?: string[];
  attributesToRetrieve?: string[];
  query?: string;
  distinct?: boolean | number;
  getRankingInfo?: boolean;
  clickAnalytics?: boolean;
  ruleContexts?: string[];
  // Custom Marqo params passed via configure widget
  collectionName?: string;
}

export type ISFacetFilters = Array<string | string[]>;

// ---------------------------------------------------------------------------
// InstantSearch.js — response types (Algolia-compatible shapes)
// ---------------------------------------------------------------------------

export interface ISSearchResponse {
  hits: ISHit[];
  page: number;
  nbHits: number;
  nbPages: number;
  hitsPerPage: number;
  processingTimeMS: number;
  query: string;
  params?: string;
  facets?: Record<string, Record<string, number>>;
  facets_stats?: Record<string, ISFacetStats>;
  exhaustiveFacetsCount?: boolean;
  exhaustiveNbHits?: boolean;
}

export interface ISHit {
  objectID: string;
  [key: string]: unknown;
}

export interface ISFacetStats {
  min: number;
  max: number;
  avg: number;
  sum: number;
}

// ---------------------------------------------------------------------------
// InstantSearch.js — facet search types
// ---------------------------------------------------------------------------

export interface ISSearchForFacetValuesRequest {
  indexName: string;
  params: ISSearchParams & {
    facetName: string;
    facetQuery: string;
  };
}

export interface ISSearchForFacetValuesResponse {
  facetHits: ISFacetHit[];
  exhaustiveFacetsCount: boolean;
  processingTimeMS: number;
}

export interface ISFacetHit {
  value: string;
  highlighted: string;
  count: number;
}

// ---------------------------------------------------------------------------
// InstantSearch.js — recommend types
// ---------------------------------------------------------------------------

export interface ISRecommendRequest {
  indexName: string;
  model: string;
  objectID?: string;
  maxRecommendations?: number;
  threshold?: number;
  queryParameters?: Record<string, unknown>;
  fallbackParameters?: Record<string, unknown>;
}

export interface ISRecommendResponse extends ISSearchResponse {}

// ---------------------------------------------------------------------------
// Suggestions public API
// ---------------------------------------------------------------------------

export interface SuggestionsOptions {
  limit?: number;
  userId?: string;
  sessionId?: string;
}

// ---------------------------------------------------------------------------
// The public SearchClient interface
// ---------------------------------------------------------------------------

export interface MarqoSearchClient {
  search(requests: ISSearchRequest[]): Promise<{ results: ISSearchResponse[] }>;
  searchForFacetValues(
    requests: ISSearchForFacetValuesRequest[],
  ): Promise<ISSearchForFacetValuesResponse[]>;
  getRecommendations(
    requests: ISRecommendRequest[],
  ): Promise<{ results: ISRecommendResponse[] }>;
  getSuggestions(
    query: string,
    options?: SuggestionsOptions,
  ): Promise<MarqoSuggestionsResponse>;
}
