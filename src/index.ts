import type { MarqoClientConfig, MarqoSearchClient } from "./types.js";
import { MarqoInstantSearchClient } from "./client.js";

export function marqoInstantSearchClient(
  config: MarqoClientConfig,
): MarqoSearchClient {
  return new MarqoInstantSearchClient(config);
}

export type {
  MarqoClientConfig,
  MarqoSearchClient,
  FacetFieldConfig,
  SuggestionsOptions,
  MarqoSuggestionsResponse,
  MarqoSuggestion,
  ISSearchResponse,
  ISHit,
  ISFacetStats,
} from "./types.js";
