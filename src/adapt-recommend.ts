import type {
  ISRecommendRequest,
  ISRecommendResponse,
  MarqoClientConfig,
  MarqoRecommendResponse,
} from "./types.js";
import { MarqoApi } from "./marqo-api.js";

/**
 * Map an InstantSearch recommend request to the appropriate Marqo
 * recommendation endpoint and return an IS-compatible response.
 */
export async function adaptRecommendRequest(
  request: ISRecommendRequest,
  config: MarqoClientConfig,
  api: MarqoApi,
): Promise<ISRecommendResponse> {
  const limit = request.maxRecommendations ?? 10;

  let response: MarqoRecommendResponse;

  switch (request.model) {
    case "related-products":
    case "looking-similar": {
      response = await api.post<MarqoRecommendResponse>(
        "/recommendations/similar",
        {
          documentIds: request.objectID ? [request.objectID] : [],
          limit,
          ...(config.userId && { userId: config.userId }),
          ...(config.sessionId && { sessionId: config.sessionId }),
        },
      );
      break;
    }

    case "trending-items": {
      if (!config.userId) {
        return emptyResponse(limit);
      }
      response = await api.post<MarqoRecommendResponse>(
        "/recommendations/for-you",
        {
          userId: config.userId,
          limit,
          ...(config.sessionId && { sessionId: config.sessionId }),
        },
      );
      break;
    }

    default: {
      return emptyResponse(limit);
    }
  }

  const hits = (response.hits ?? []).map((hit) => {
    const { _id, _score, ...rest } = hit;
    return { ...rest, objectID: _id, _score };
  });

  return {
    hits,
    nbHits: hits.length,
    page: 0,
    nbPages: 1,
    hitsPerPage: limit,
    processingTimeMS: response.processingTimeMs ?? 0,
    query: "",
  };
}

function emptyResponse(hitsPerPage: number): ISRecommendResponse {
  return {
    hits: [],
    nbHits: 0,
    page: 0,
    nbPages: 0,
    hitsPerPage,
    processingTimeMS: 0,
    query: "",
  };
}
