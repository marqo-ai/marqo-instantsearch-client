import { describe, it, expect } from "vitest";
import { buildMarqoFacets, flattenFacets } from "../src/facets.js";

describe("buildMarqoFacets", () => {
  it("returns undefined for empty/undefined facets", () => {
    expect(buildMarqoFacets(undefined, undefined)).toBeUndefined();
    expect(buildMarqoFacets([], undefined)).toBeUndefined();
  });

  it("builds facet fields from names and config", () => {
    const result = buildMarqoFacets(
      ["brand", "price"],
      {
        brand: { type: "string" },
        price: { type: "number" },
      },
    );
    expect(result).toEqual({
      fields: {
        brand: { type: "string" },
        price: { type: "number" },
      },
    });
  });

  it("defaults to string type for unconfigured fields", () => {
    const result = buildMarqoFacets(["unknown_field"], undefined);
    expect(result).toEqual({
      fields: {
        unknown_field: { type: "string" },
      },
    });
  });

  it("includes maxResults from maxValuesPerFacet", () => {
    const result = buildMarqoFacets(
      ["brand"],
      { brand: { type: "string" } },
      50,
    );
    expect(result?.fields.brand.maxResults).toBe(50);
  });

  it("includes ranges from config", () => {
    const config = {
      price: {
        type: "number" as const,
        ranges: [{ to: 50 }, { from: 50, to: 100 }, { from: 100 }],
      },
    };
    const result = buildMarqoFacets(["price"], config);
    expect(result?.fields.price.ranges).toEqual([
      { to: 50 },
      { from: 50, to: 100 },
      { from: 100 },
    ]);
  });
});

describe("flattenFacets", () => {
  it("returns undefined for undefined input", () => {
    const { facets, facets_stats } = flattenFacets(undefined, undefined);
    expect(facets).toBeUndefined();
    expect(facets_stats).toBeUndefined();
  });

  it("flattens string facet counts", () => {
    const marqo = {
      brand: {
        Nike: { count: 25 },
        Adidas: { count: 18 },
      },
    };
    const { facets } = flattenFacets(marqo, undefined);
    expect(facets).toEqual({
      brand: { Nike: 25, Adidas: 18 },
    });
  });

  it("extracts facets_stats for numeric fields", () => {
    const marqo = {
      price: {
        "0:50": { count: 10, min: 5, max: 49, avg: 25, sum: 250 },
        "50:100": { count: 5, min: 55, max: 99, avg: 75, sum: 375 },
      },
    };
    const { facets, facets_stats } = flattenFacets(marqo, {
      price: { type: "number" },
    });
    expect(facets).toEqual({
      price: { "0:50": 10, "50:100": 5 },
    });
    expect(facets_stats?.price).toEqual({
      min: 5,
      max: 99,
      avg: (250 + 375) / (10 + 5),
      sum: 625,
    });
  });

  it("does not create facets_stats for string fields", () => {
    const marqo = {
      brand: { Nike: { count: 10 } },
    };
    const { facets_stats } = flattenFacets(marqo, {
      brand: { type: "string" },
    });
    expect(facets_stats).toBeUndefined();
  });
});
