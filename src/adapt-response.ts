import type {
  MarqoSearchResponse,
  MarqoClientConfig,
  ISSearchResponse,
  ISHit,
} from "./types.js";
import { flattenFacets } from "./facets.js";

/**
 * Transform a Marqo search/collections response into an
 * Algolia-compatible ISSearchResponse for InstantSearch.js.
 */
export function adaptResponse(
  marqo: MarqoSearchResponse,
  query: string,
  page: number,
  hitsPerPage: number,
  config: MarqoClientConfig,
): ISSearchResponse {
  const hits: ISHit[] = marqo.hits.map((hit) => {
    const { _id, _score, ...rest } = hit;
    return {
      ...rest,
      objectID: _id,
      _score,
    } as ISHit;
  });

  const totalHits = marqo.totalHits ?? hits.length;
  const nbPages = hitsPerPage > 0 ? Math.ceil(totalHits / hitsPerPage) : 1;

  const { facets, facets_stats } = flattenFacets(
    marqo.facets,
    config.facetFields,
  );

  const queryString =
    typeof marqo.query === "string"
      ? marqo.query
      : query;

  return {
    hits,
    page,
    nbHits: totalHits,
    nbPages,
    hitsPerPage,
    processingTimeMS: marqo.processingTimeMs ?? 0,
    query: queryString,
    ...(facets && { facets }),
    ...(facets_stats && { facets_stats }),
    exhaustiveFacetsCount: true,
    exhaustiveNbHits: true,
  };
}
