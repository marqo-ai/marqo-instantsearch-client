import { describe, it, expect } from "vitest";
import { adaptResponse } from "../src/adapt-response.js";
import type { MarqoClientConfig, MarqoSearchResponse } from "../src/types.js";

const config: MarqoClientConfig = {
  url: "https://example.com",
  indexName: "store",
  indexId: "id",
  facetFields: {
    brand: { type: "string" },
    price: { type: "number" },
  },
};

describe("adaptResponse", () => {
  it("maps hits with objectID from _id", () => {
    const marqo: MarqoSearchResponse = {
      hits: [
        { _id: "abc", _score: 1.5, productTitle: "Test" },
      ],
      limit: 10,
      offset: 0,
      query: "test",
      totalHits: 1,
      processingTimeMs: 42,
    };

    const result = adaptResponse(marqo, "test", 0, 10, config);
    expect(result.hits[0].objectID).toBe("abc");
    expect(result.hits[0].productTitle).toBe("Test");
    expect(result.hits[0]._id).toBeUndefined();
  });

  it("computes pagination fields", () => {
    const marqo: MarqoSearchResponse = {
      hits: [],
      limit: 10,
      offset: 20,
      query: "test",
      totalHits: 55,
      processingTimeMs: 10,
    };

    const result = adaptResponse(marqo, "test", 2, 10, config);
    expect(result.page).toBe(2);
    expect(result.hitsPerPage).toBe(10);
    expect(result.nbHits).toBe(55);
    expect(result.nbPages).toBe(6);
  });

  it("maps processingTimeMs to processingTimeMS", () => {
    const marqo: MarqoSearchResponse = {
      hits: [],
      limit: 10,
      offset: 0,
      query: "test",
      processingTimeMs: 123,
    };

    const result = adaptResponse(marqo, "test", 0, 10, config);
    expect(result.processingTimeMS).toBe(123);
  });

  it("flattens facets", () => {
    const marqo: MarqoSearchResponse = {
      hits: [],
      limit: 10,
      offset: 0,
      query: "test",
      facets: {
        brand: {
          Nike: { count: 25 },
          Adidas: { count: 18 },
        },
      },
    };

    const result = adaptResponse(marqo, "test", 0, 10, config);
    expect(result.facets).toEqual({
      brand: { Nike: 25, Adidas: 18 },
    });
  });

  it("falls back to hits.length when totalHits is missing", () => {
    const marqo: MarqoSearchResponse = {
      hits: [
        { _id: "1", _score: 1 },
        { _id: "2", _score: 0.9 },
      ],
      limit: 10,
      offset: 0,
      query: "test",
    };

    const result = adaptResponse(marqo, "test", 0, 10, config);
    expect(result.nbHits).toBe(2);
  });
});
