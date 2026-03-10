import { describe, it, expect, vi, beforeEach } from "vitest";
import { MarqoInstantSearchClient } from "../src/client.js";
import { MarqoApi } from "../src/marqo-api.js";
import type { MarqoClientConfig } from "../src/types.js";

const config: MarqoClientConfig = {
  url: "https://example.com",
  indexName: "store",
  indexId: "id",
  userId: "user-1",
};

describe("getSuggestions", () => {
  let client: MarqoInstantSearchClient;
  let postSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    client = new MarqoInstantSearchClient(config);
    postSpy = vi.fn().mockResolvedValue({
      suggestions: [
        { suggestion: "iphone 15 case" },
        { suggestion: "iphone charger" },
      ],
    });
    // Replace the internal api's post method
    (client as any).api.post = postSpy;
  });

  it("calls the suggestions endpoint with query and limit", async () => {
    const result = await client.getSuggestions("iph", { limit: 5 });

    expect(postSpy).toHaveBeenCalledWith("/recommendations/queries", {
      q: "iph",
      limit: 5,
      userId: "user-1",
    });
    expect(result.suggestions).toHaveLength(2);
    expect(result.suggestions[0].suggestion).toBe("iphone 15 case");
  });

  it("uses config userId when not overridden", async () => {
    await client.getSuggestions("test");

    expect(postSpy).toHaveBeenCalledWith("/recommendations/queries", {
      q: "test",
      userId: "user-1",
    });
  });

  it("allows overriding userId in options", async () => {
    await client.getSuggestions("test", { userId: "other-user" });

    expect(postSpy).toHaveBeenCalledWith("/recommendations/queries", {
      q: "test",
      userId: "other-user",
    });
  });
});
