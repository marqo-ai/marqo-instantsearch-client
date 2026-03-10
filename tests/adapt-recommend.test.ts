import { describe, it, expect, vi, beforeEach } from "vitest";
import { adaptRecommendRequest } from "../src/adapt-recommend.js";
import { MarqoApi } from "../src/marqo-api.js";
import type { MarqoClientConfig, ISRecommendRequest } from "../src/types.js";

const config: MarqoClientConfig = {
  url: "https://example.com",
  indexName: "store",
  indexId: "id",
  userId: "user-1",
};

let api: MarqoApi;
let postSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  api = new MarqoApi(config);
  postSpy = vi.fn().mockResolvedValue({
    hits: [
      { _id: "prod-1", _score: 0.9, productTitle: "Item A" },
      { _id: "prod-2", _score: 0.8, productTitle: "Item B" },
    ],
    processingTimeMs: 15,
  });
  api.post = postSpy;
});

describe("adaptRecommendRequest", () => {
  it("routes related-products to /recommendations/similar", async () => {
    const req: ISRecommendRequest = {
      indexName: "store",
      model: "related-products",
      objectID: "sku-456",
    };

    await adaptRecommendRequest(req, config, api);

    expect(postSpy).toHaveBeenCalledWith("/recommendations/similar", {
      documentIds: ["sku-456"],
      limit: 10,
      userId: "user-1",
    });
  });

  it("routes looking-similar to /recommendations/similar", async () => {
    const req: ISRecommendRequest = {
      indexName: "store",
      model: "looking-similar",
      objectID: "sku-789",
    };

    await adaptRecommendRequest(req, config, api);

    expect(postSpy).toHaveBeenCalledWith("/recommendations/similar", {
      documentIds: ["sku-789"],
      limit: 10,
      userId: "user-1",
    });
  });

  it("routes trending-items to /recommendations/for-you with userId", async () => {
    const req: ISRecommendRequest = {
      indexName: "store",
      model: "trending-items",
    };

    await adaptRecommendRequest(req, config, api);

    expect(postSpy).toHaveBeenCalledWith("/recommendations/for-you", {
      userId: "user-1",
      limit: 10,
    });
  });

  it("returns empty results for trending-items without userId", async () => {
    const noUserConfig = { ...config, userId: undefined };
    const req: ISRecommendRequest = {
      indexName: "store",
      model: "trending-items",
    };

    const result = await adaptRecommendRequest(req, noUserConfig, api);

    expect(postSpy).not.toHaveBeenCalled();
    expect(result.hits).toHaveLength(0);
    expect(result.nbHits).toBe(0);
  });

  it("returns empty results for unknown model", async () => {
    const req: ISRecommendRequest = {
      indexName: "store",
      model: "unknown-model",
    };

    const result = await adaptRecommendRequest(req, config, api);

    expect(postSpy).not.toHaveBeenCalled();
    expect(result.hits).toHaveLength(0);
  });

  it("maps response fields correctly", async () => {
    const req: ISRecommendRequest = {
      indexName: "store",
      model: "related-products",
      objectID: "sku-1",
      maxRecommendations: 8,
    };

    const result = await adaptRecommendRequest(req, config, api);

    expect(result.page).toBe(0);
    expect(result.nbPages).toBe(1);
    expect(result.hitsPerPage).toBe(8);
    expect(result.processingTimeMS).toBe(15);
    expect(result.query).toBe("");
  });
});
