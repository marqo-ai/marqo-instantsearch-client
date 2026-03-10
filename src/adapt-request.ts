import type {
  ISSearchParams,
  MarqoClientConfig,
  MarqoSearchRequest,
  MarqoCollectionsRequest,
} from "./types.js";
import { buildFilterString } from "./filters.js";
import { buildMarqoFacets } from "./facets.js";
import { parseSortFromIndexName } from "./sort.js";

export interface AdaptedRequest {
  endpoint: "/search" | "/collections";
  body: MarqoSearchRequest | MarqoCollectionsRequest;
}

/**
 * Transform InstantSearch request params into a Marqo API request.
 * Decides whether to hit /search or /collections based on collectionName.
 */
export function adaptRequest(
  indexName: string,
  query: string | undefined,
  params: ISSearchParams | undefined,
  config: MarqoClientConfig,
): AdaptedRequest {
  const page = params?.page ?? 0;
  const hitsPerPage = params?.hitsPerPage ?? 20;
  const offset = page * hitsPerPage;
  // Marqo requires limit >= 1; IS sends hitsPerPage=0 for facet-only requests
  const limit = Math.max(hitsPerPage, 1);

  const filter = buildFilterString(
    params?.facetFilters,
    params?.numericFilters,
    params?.filters,
  );

  const facets = buildMarqoFacets(
    params?.facets,
    config.facetFields,
    params?.maxValuesPerFacet,
  );

  const sortBy = parseSortFromIndexName(indexName, config.indexName);

  const collectionName = params?.collectionName ?? config.collectionName;

  const shared = {
    limit,
    offset,
    ...(filter && { filter }),
    ...(params?.attributesToRetrieve && {
      attributesToRetrieve: params.attributesToRetrieve,
    }),
    ...(facets && { facets }),
    ...(sortBy && { sortBy }),
    ...(config.profileId && { profileId: config.profileId }),
    ...(config.userId && { userId: config.userId }),
    ...(config.sessionId && { sessionId: config.sessionId }),
  };

  if (collectionName) {
    return {
      endpoint: "/collections",
      body: { collectionName, ...shared } satisfies MarqoCollectionsRequest,
    };
  }

  return {
    endpoint: "/search",
    body: { q: query || "*", ...shared } satisfies MarqoSearchRequest,
  };
}
