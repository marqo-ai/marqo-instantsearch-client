import { describe, it, expect } from "vitest";
import { buildFilterString } from "../src/filters.js";

describe("buildFilterString", () => {
  it("returns undefined when no filters provided", () => {
    expect(buildFilterString()).toBeUndefined();
    expect(buildFilterString([], [], "")).toBeUndefined();
  });

  it("converts a single facet filter string", () => {
    expect(buildFilterString(["brand:Nike"])).toBe("brand:(Nike)");
  });

  it("ANDs multiple top-level facet filters", () => {
    expect(buildFilterString(["brand:Nike", "color:Red"])).toBe(
      "brand:(Nike) AND color:(Red)",
    );
  });

  it("ORs inner array facet filters", () => {
    expect(buildFilterString([["color:Red", "color:Blue"]])).toBe(
      "(color:(Red) OR color:(Blue))",
    );
  });

  it("combines AND and OR facet filters", () => {
    expect(
      buildFilterString([["color:Red", "color:Blue"], "brand:Nike"]),
    ).toBe("(color:(Red) OR color:(Blue)) AND brand:(Nike)");
  });

  it("handles negated facet filters", () => {
    expect(buildFilterString(["-brand:Nike"])).toBe("NOT brand:(Nike)");
  });

  it("handles single-element inner arrays", () => {
    expect(buildFilterString([["brand:Nike"]])).toBe("brand:(Nike)");
  });

  it("converts numeric >= and <= on same field to range", () => {
    expect(
      buildFilterString(undefined, ["price>=50", "price<=300"]),
    ).toBe("price:[50 TO 300]");
  });

  it("converts numeric >= only to open range", () => {
    expect(buildFilterString(undefined, ["price>=100"])).toBe(
      "price:[100 TO *]",
    );
  });

  it("converts numeric <= only to open range", () => {
    expect(buildFilterString(undefined, ["price<=200"])).toBe(
      "price:[* TO 200]",
    );
  });

  it("converts numeric = filter", () => {
    expect(buildFilterString(undefined, ["rating=5"])).toBe("rating:5");
  });

  it("converts numeric != filter", () => {
    expect(buildFilterString(undefined, ["status!=0"])).toBe("NOT status:0");
  });

  it("passes through raw filter string", () => {
    expect(buildFilterString(undefined, undefined, "is_available:true")).toBe(
      "is_available:true",
    );
  });

  it("combines facet, numeric, and raw filters with AND", () => {
    const result = buildFilterString(
      ["brand:Nike"],
      ["price>=50"],
      "is_available:true",
    );
    expect(result).toBe(
      "(brand:(Nike)) AND (price:[50 TO *]) AND (is_available:true)",
    );
  });

  it("handles multiple numeric fields", () => {
    const result = buildFilterString(undefined, [
      "price>=50",
      "price<=300",
      "rating>=4",
    ]);
    expect(result).toBe("price:[50 TO 300] AND rating:[4 TO *]");
  });
});
