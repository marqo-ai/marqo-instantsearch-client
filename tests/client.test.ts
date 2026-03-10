import { describe, it, expect, vi, beforeEach } from "vitest";
import { MarqoInstantSearchClient } from "../src/client.js";
import type { MarqoClientConfig, MarqoSearchResponse } from "../src/types.js";

const config: MarqoClientConfig = {
  url: "https://example.com",
  indexName: "store",
  indexId: "id",
  facetFields: {
    brand: { type: "string" },
  },
};

function mockSearchResponse(overrides: Partial<MarqoSearchResponse> = {}): MarqoSearchResponse {
  return {
    hits: [
      { _id: "p1", _score: 1.2, productTitle: "Widget" },
    ],
    limit: 10,
    offset: 0,
    query: "widget",
    totalHits: 1,
    processingTimeMs: 25,
    facets: {
      brand: { Acme: { count: 5 } },
    },
    ...overrides,
  };
}

describe("MarqoInstantSearchClient", () => {
  let client: MarqoInstantSearchClient;
  let postSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    client = new MarqoInstantSearchClient(config);
    postSpy = vi.fn().mockResolvedValue(mockSearchResponse());
    (client as any).api.post = postSpy;
  });

  describe("search()", () => {
    it("handles a single search request", async () => {
      const { results } = await client.search([
        {
          indexName: "store",
          query: "widget",
          params: { page: 0, hitsPerPage: 10, facets: ["brand"] },
        },
      ]);

      expect(results).toHaveLength(1);
      expect(results[0].hits[0].objectID).toBe("p1");
      expect(results[0].nbHits).toBe(1);
      expect(results[0].facets?.brand).toEqual({ Acme: 5 });
    });

    it("handles multiple search requests with a single API call", async () => {
      const { results } = await client.search([
        { indexName: "store", query: "widget" },
        { indexName: "store", query: "gadget", params: { hitsPerPage: 0 } },
      ]);

      expect(results).toHaveLength(2);
      expect(postSpy).toHaveBeenCalledTimes(1);
    });

    it("uses params.query over top-level query", async () => {
      await client.search([
        {
          indexName: "store",
          query: "top-level",
          params: { query: "from-params" },
        },
      ]);

      expect(postSpy).toHaveBeenCalledWith(
        "/search",
        expect.objectContaining({ q: "from-params" }),
      );
    });
  });

  describe("searchForFacetValues()", () => {
    it("filters facet values by query client-side", async () => {
      postSpy.mockResolvedValue(
        mockSearchResponse({
          facets: {
            brand: {
              Nike: { count: 25 },
              Adidas: { count: 18 },
              "New Balance": { count: 10 },
            },
          },
        }),
      );

      const results = await client.searchForFacetValues([
        {
          indexName: "store",
          params: {
            facetName: "brand",
            facetQuery: "ni",
          },
        },
      ]);

      expect(results).toHaveLength(1);
      expect(results[0].facetHits).toHaveLength(1);
      expect(results[0].facetHits[0].value).toBe("Nike");
      expect(results[0].facetHits[0].count).toBe(25);
      expect(results[0].facetHits[0].highlighted).toContain(
        "__ais-highlight__",
      );
    });
  });
});
