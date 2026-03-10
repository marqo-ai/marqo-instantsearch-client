import type {
  MarqoClientConfig,
  MarqoSearchResponse,
  MarqoSuggestionsResponse,
  MarqoFacetFieldParam,
  ISSearchRequest,
  ISSearchResponse,
  ISFacetFilters,
  ISSearchForFacetValuesRequest,
  ISSearchForFacetValuesResponse,
  ISRecommendRequest,
  ISRecommendResponse,
  MarqoSearchClient,
  SuggestionsOptions,
} from "./types.js";
import { MarqoApi } from "./marqo-api.js";
import { adaptRequest } from "./adapt-request.js";
import { adaptResponse } from "./adapt-response.js";
import { adaptRecommendRequest } from "./adapt-recommend.js";
import { buildFilterString } from "./filters.js";
import { parseSortFromIndexName } from "./sort.js";

/**
 * Extract the set of facet field names present in a facetFilters array.
 */
function getFilteredFieldNames(
  facetFilters: ISFacetFilters | undefined,
): Set<string> {
  const fields = new Set<string>();
  if (!facetFilters) return fields;
  for (const entry of facetFilters) {
    const items = Array.isArray(entry) ? entry : [entry];
    for (const raw of items) {
      const token = raw.startsWith("-") ? raw.slice(1) : raw;
      const colonIdx = token.indexOf(":");
      if (colonIdx !== -1) fields.add(token.slice(0, colonIdx));
    }
  }
  return fields;
}

/**
 * Extract filtered facet field → [selected values] from facetFilters.
 */
function extractFilteredFacets(
  facetFilters: ISFacetFilters | undefined,
): Map<string, string[]> {
  const result = new Map<string, string[]>();
  if (!facetFilters) return result;
  for (const entry of facetFilters) {
    const items = Array.isArray(entry) ? entry : [entry];
    for (const raw of items) {
      const token = raw.startsWith("-") ? raw.slice(1) : raw;
      const colonIdx = token.indexOf(":");
      if (colonIdx === -1) continue;
      const field = token.slice(0, colonIdx);
      const value = token.slice(colonIdx + 1);
      const existing = result.get(field) ?? [];
      existing.push(value);
      result.set(field, existing);
    }
  }
  return result;
}

export class MarqoInstantSearchClient implements MarqoSearchClient {
  private readonly config: MarqoClientConfig;
  private readonly api: MarqoApi;

  constructor(config: MarqoClientConfig) {
    this.config = config;
    this.api = new MarqoApi(config);
  }

  /**
   * InstantSearch sends N+1 requests for disjunctive faceting:
   *   [0] main request  – all facetFilters applied, hitsPerPage > 0
   *   [1…N] one per active disjunctive facet – that facet's filter removed, hitsPerPage=0
   *
   * Marqo handles this in a single request using excludeTerms on each facet
   * field, so we collapse everything into one API call and fan the response
   * back out to each InstantSearch request slot.
   *
   * CRITICAL: each facet must appear in exactly ONE response slot to avoid
   * duplicate CurrentRefinements. We detect which facet a disjunctive slot
   * "owns" by diffing its facetFilters against the primary's — the removed
   * field is that slot's facet. The primary only keeps facets NOT owned by
   * any disjunctive slot.
   */
  async search(
    requests: ISSearchRequest[],
  ): Promise<{ results: ISSearchResponse[] }> {
    // Find the "primary" request (the one that wants actual hits).
    const primaryIdx = requests.findIndex(
      (r) => (r.params?.hitsPerPage ?? 20) > 0,
    );
    const primary = primaryIdx >= 0 ? requests[primaryIdx] : requests[0];
    const params = primary.params ?? {};
    const query = params.query ?? primary.query ?? "";
    const page = params.page ?? 0;
    const hitsPerPage = params.hitsPerPage ?? 20;

    // Collect ALL requested facet field names across every request.
    const allFacetNames = new Set<string>();
    for (const req of requests) {
      const f = req.params?.facets;
      if (!f) continue;
      const names =
        typeof f === "string"
          ? f.split(",").map((s) => s.trim()).filter(Boolean)
          : f;
      for (const n of names) allFacetNames.add(n);
    }

    // Determine which facet fields are actively filtered and their values.
    const filteredFacets = extractFilteredFacets(params.facetFilters);

    // Build facets param with excludeTerms for filtered fields.
    const facetFields: Record<string, MarqoFacetFieldParam> = {};
    for (const name of allFacetNames) {
      const cfg = this.config.facetFields?.[name];
      const fieldParam: MarqoFacetFieldParam = { type: cfg?.type ?? "string" };
      if (cfg?.ranges) fieldParam.ranges = cfg.ranges;
      if (params.maxValuesPerFacet !== undefined) {
        fieldParam.maxResults = params.maxValuesPerFacet;
      }
      const selectedValues = filteredFacets.get(name);
      if (selectedValues && selectedValues.length > 0) {
        fieldParam.excludeTerms = selectedValues.map(
          (v) => `${name}:(${v})`,
        );
      }
      facetFields[name] = fieldParam;
    }

    // Build the single Marqo request.
    const filter = buildFilterString(
      params.facetFilters,
      params.numericFilters,
      params.filters,
    );
    const sortBy = parseSortFromIndexName(
      primary.indexName,
      this.config.indexName,
    );
    const collectionName = params.collectionName ?? this.config.collectionName;

    const shared = {
      limit: Math.max(hitsPerPage, 1),
      offset: page * hitsPerPage,
      ...(filter && { filter }),
      ...(params.attributesToRetrieve && {
        attributesToRetrieve: params.attributesToRetrieve,
      }),
      ...(Object.keys(facetFields).length > 0 && {
        facets: { fields: facetFields },
      }),
      ...(sortBy && { sortBy }),
      ...(this.config.profileId && { profileId: this.config.profileId }),
      ...(this.config.userId && { userId: this.config.userId }),
      ...(this.config.sessionId && { sessionId: this.config.sessionId }),
    };

    const endpoint = collectionName ? "/collections" : "/search";
    const body = collectionName
      ? { collectionName, ...shared }
      : { q: query || "*", ...shared };

    const marqoResponse = await this.api.post<MarqoSearchResponse>(
      endpoint,
      body,
    );
    const adapted = adaptResponse(
      marqoResponse,
      query,
      page,
      hitsPerPage,
      this.config,
    );

    // --- Fan-out: assign each facet to exactly ONE response slot ---

    // Detect which facet field each disjunctive slot "owns" by diffing
    // its facetFilters against the primary's. The removed field is the
    // one that slot is responsible for.
    const primaryFields = getFilteredFieldNames(params.facetFilters);
    const ownedFacets = new Map<number, Set<string>>();
    const allOwnedFields = new Set<string>();

    for (let i = 0; i < requests.length; i++) {
      if (i === primaryIdx) continue;
      const slotFields = getFilteredFieldNames(
        requests[i].params?.facetFilters,
      );
      const removed = new Set<string>();
      for (const f of primaryFields) {
        if (!slotFields.has(f)) removed.add(f);
      }
      ownedFacets.set(i, removed);
      for (const f of removed) allOwnedFields.add(f);
    }

    // Primary: all facets EXCEPT those owned by disjunctive slots.
    let primaryFacets = adapted.facets;
    let primaryFacetsStats = adapted.facets_stats;
    if (allOwnedFields.size > 0 && adapted.facets) {
      primaryFacets = {};
      for (const [k, v] of Object.entries(adapted.facets)) {
        if (!allOwnedFields.has(k)) primaryFacets[k] = v;
      }
      if (adapted.facets_stats) {
        primaryFacetsStats = {};
        for (const [k, v] of Object.entries(adapted.facets_stats)) {
          if (!allOwnedFields.has(k)) primaryFacetsStats[k] = v;
        }
        if (Object.keys(primaryFacetsStats).length === 0)
          primaryFacetsStats = undefined;
      }
    }

    const results: ISSearchResponse[] = requests.map((req, i) => {
      if (i === primaryIdx) {
        return {
          ...adapted,
          facets: primaryFacets,
          facets_stats: primaryFacetsStats,
        };
      }
      const reqHitsPerPage = req.params?.hitsPerPage ?? 20;
      // Only include facets this slot owns.
      const owned = ownedFacets.get(i) ?? new Set();
      const slotFacets: Record<string, Record<string, number>> = {};
      let slotFacetsStats:
        | Record<string, { min: number; max: number; avg: number; sum: number }>
        | undefined;
      if (adapted.facets) {
        for (const [k, v] of Object.entries(adapted.facets)) {
          if (owned.has(k)) slotFacets[k] = v;
        }
      }
      if (adapted.facets_stats) {
        slotFacetsStats = {};
        for (const [k, v] of Object.entries(adapted.facets_stats)) {
          if (owned.has(k)) slotFacetsStats[k] = v;
        }
        if (Object.keys(slotFacetsStats).length === 0)
          slotFacetsStats = undefined;
      }
      return {
        ...adapted,
        hits: reqHitsPerPage === 0 ? [] : adapted.hits,
        hitsPerPage: reqHitsPerPage,
        page: req.params?.page ?? 0,
        nbHits: adapted.nbHits,
        nbPages:
          reqHitsPerPage > 0
            ? Math.ceil(adapted.nbHits / reqHitsPerPage)
            : 1,
        facets: slotFacets,
        facets_stats: slotFacetsStats,
      };
    });

    return { results };
  }

  async searchForFacetValues(
    requests: ISSearchForFacetValuesRequest[],
  ): Promise<ISSearchForFacetValuesResponse[]> {
    return Promise.all(
      requests.map((req) => this.handleFacetSearch(req)),
    );
  }

  async getRecommendations(
    requests: ISRecommendRequest[],
  ): Promise<{ results: ISRecommendResponse[] }> {
    const results = await Promise.all(
      requests.map((req) => adaptRecommendRequest(req, this.config, this.api)),
    );
    return { results };
  }

  async getSuggestions(
    query: string,
    options?: SuggestionsOptions,
  ): Promise<MarqoSuggestionsResponse> {
    return this.api.post<MarqoSuggestionsResponse>(
      "/recommendations/queries",
      {
        q: query,
        ...(options?.limit !== undefined && { limit: options.limit }),
        ...(options?.userId ?? this.config.userId
          ? { userId: options?.userId ?? this.config.userId }
          : {}),
        ...(options?.sessionId ?? this.config.sessionId
          ? { sessionId: options?.sessionId ?? this.config.sessionId }
          : {}),
      },
    );
  }

  private async handleSearchRequest(
    req: ISSearchRequest,
  ): Promise<ISSearchResponse> {
    const query = req.params?.query ?? req.query ?? "";
    const page = req.params?.page ?? 0;
    const hitsPerPage = req.params?.hitsPerPage ?? 20;

    const { endpoint, body } = adaptRequest(
      req.indexName,
      query,
      req.params,
      this.config,
    );

    const marqoResponse = await this.api.post<MarqoSearchResponse>(
      endpoint,
      body,
    );

    return adaptResponse(
      marqoResponse,
      query,
      page,
      hitsPerPage,
      this.config,
    );
  }

  /**
   * Marqo doesn't have a dedicated facet search endpoint.
   * We do a search with facets and then filter the facet values client-side.
   */
  private async handleFacetSearch(
    req: ISSearchForFacetValuesRequest,
  ): Promise<ISSearchForFacetValuesResponse> {
    const { facetName, facetQuery, ...restParams } = req.params;

    const searchReq: ISSearchRequest = {
      indexName: req.indexName,
      params: {
        ...restParams,
        facets: [facetName],
        hitsPerPage: 0,
        page: 0,
      },
    };

    const searchResult = await this.handleSearchRequest(searchReq);

    const facetValues = searchResult.facets?.[facetName] ?? {};
    const lowerQuery = facetQuery.toLowerCase();

    const facetHits = Object.entries(facetValues)
      .filter(([value]) => value.toLowerCase().includes(lowerQuery))
      .map(([value, count]) => ({
        value,
        highlighted: highlightFacetValue(value, facetQuery),
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      facetHits,
      exhaustiveFacetsCount: false,
      processingTimeMS: searchResult.processingTimeMS,
    };
  }
}

function highlightFacetValue(value: string, query: string): string {
  if (!query) return value;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return value.replace(
    new RegExp(`(${escaped})`, "gi"),
    "__ais-highlight__$1__/ais-highlight__",
  );
}
