import { describe, it, expect } from "vitest";
import { parseSortFromIndexName } from "../src/sort.js";

describe("parseSortFromIndexName", () => {
  const base = "products";

  it("returns undefined when indexName matches base", () => {
    expect(parseSortFromIndexName("products", base)).toBeUndefined();
  });

  it("parses single field sort ascending", () => {
    expect(parseSortFromIndexName("products/sort/price:asc", base)).toEqual({
      fields: [{ fieldName: "price", order: "asc" }],
    });
  });

  it("parses single field sort descending", () => {
    expect(parseSortFromIndexName("products/sort/rating:desc", base)).toEqual({
      fields: [{ fieldName: "rating", order: "desc" }],
    });
  });

  it("defaults to desc when no order specified", () => {
    expect(parseSortFromIndexName("products/sort/price", base)).toEqual({
      fields: [{ fieldName: "price", order: "desc" }],
    });
  });

  it("parses multi-field sort", () => {
    expect(
      parseSortFromIndexName("products/sort/rating:desc,price:asc", base),
    ).toEqual({
      fields: [
        { fieldName: "rating", order: "desc" },
        { fieldName: "price", order: "asc" },
      ],
    });
  });

  it("returns undefined for non-sort suffix", () => {
    expect(
      parseSortFromIndexName("products/other/thing", base),
    ).toBeUndefined();
  });
});
