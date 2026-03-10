import { describe, it, expect } from "vitest";
import { adaptRequest } from "../src/adapt-request.js";
import type { MarqoClientConfig, MarqoSearchRequest, MarqoCollectionsRequest } from "../src/types.js";

const baseConfig: MarqoClientConfig = {
  url: "https://ecom.marqo-ep.ai/api/v1",
  indexName: "my-store",
  indexId: "test-id",
  facetFields: {
    brand: { type: "string" },
    price: { type: "number" },
  },
};

describe("adaptRequest", () => {
  it("creates a basic search request", () => {
    const { endpoint, body } = adaptRequest("my-store", "headphones", undefined, baseConfig);
    expect(endpoint).toBe("/search");
    expect((body as MarqoSearchRequest).q).toBe("headphones");
    expect(body.limit).toBe(20);
    expect(body.offset).toBe(0);
  });

  it("computes offset from page and hitsPerPage", () => {
    const { body } = adaptRequest("my-store", "test", { page: 2, hitsPerPage: 10 }, baseConfig);
    expect(body.offset).toBe(20);
    expect(body.limit).toBe(10);
  });

  it("includes facets from params", () => {
    const { body } = adaptRequest(
      "my-store",
      "test",
      { facets: ["brand", "price"] },
      baseConfig,
    );
    expect(body.facets?.fields.brand.type).toBe("string");
    expect(body.facets?.fields.price.type).toBe("number");
  });

  it("builds filter from facetFilters", () => {
    const { body } = adaptRequest(
      "my-store",
      "test",
      { facetFilters: ["brand:Nike"] },
      baseConfig,
    );
    expect(body.filter).toBe("brand:(Nike)");
  });

  it("includes sortBy from indexName suffix", () => {
    const { body } = adaptRequest(
      "my-store/sort/price:asc",
      "test",
      undefined,
      baseConfig,
    );
    expect(body.sortBy).toEqual({
      fields: [{ fieldName: "price", order: "asc" }],
    });
  });

  it("routes to /collections when collectionName is in config", () => {
    const config = { ...baseConfig, collectionName: "shirts" };
    const { endpoint, body } = adaptRequest("my-store", "", undefined, config);
    expect(endpoint).toBe("/collections");
    expect((body as MarqoCollectionsRequest).collectionName).toBe("shirts");
    expect((body as any).q).toBeUndefined();
  });

  it("routes to /collections when collectionName is in params", () => {
    const { endpoint, body } = adaptRequest(
      "my-store",
      "",
      { collectionName: "shoes" },
      baseConfig,
    );
    expect(endpoint).toBe("/collections");
    expect((body as MarqoCollectionsRequest).collectionName).toBe("shoes");
  });

  it("includes profileId, userId, sessionId from config", () => {
    const config = {
      ...baseConfig,
      profileId: "summer",
      userId: "u1",
      sessionId: "s1",
    };
    const { body } = adaptRequest("my-store", "test", undefined, config);
    expect(body.profileId).toBe("summer");
    expect(body.userId).toBe("u1");
    expect(body.sessionId).toBe("s1");
  });

  it("passes attributesToRetrieve through", () => {
    const { body } = adaptRequest(
      "my-store",
      "test",
      { attributesToRetrieve: ["productTitle", "price"] },
      baseConfig,
    );
    expect(body.attributesToRetrieve).toEqual(["productTitle", "price"]);
  });
});
