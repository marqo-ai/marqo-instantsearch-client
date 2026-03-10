import type { ISFacetFilters } from "./types.js";

/**
 * Convert InstantSearch facetFilters, numericFilters, and raw filter strings
 * into a single Marqo filter DSL string.
 *
 * facetFilters uses nested arrays: top-level = AND, inner arrays = OR.
 *   e.g. [["color:red","color:blue"], "brand:Nike"]
 *   =>   (color:red OR color:blue) AND brand:Nike
 *
 * numericFilters are strings like "price>=50", "price<=300"
 *   =>   price:[50 TO 300]   (when both bounds on same field exist)
 *   or   price:[50 TO *]     (single bound)
 */
export function buildFilterString(
  facetFilters?: ISFacetFilters,
  numericFilters?: string[],
  rawFilter?: string,
): string | undefined {
  const parts: string[] = [];

  if (facetFilters && facetFilters.length > 0) {
    const facetPart = convertFacetFilters(facetFilters);
    if (facetPart) parts.push(facetPart);
  }

  if (numericFilters && numericFilters.length > 0) {
    const numericPart = convertNumericFilters(numericFilters);
    if (numericPart) parts.push(numericPart);
  }

  if (rawFilter) {
    parts.push(rawFilter);
  }

  if (parts.length === 0) return undefined;
  if (parts.length === 1) return parts[0];
  return parts.map((p) => `(${p})`).join(" AND ");
}

/**
 * facetFilters: Array<string | string[]>
 * - A plain string "brand:Nike" is an AND clause
 * - An inner array ["color:red","color:blue"] is an OR group
 */
function convertFacetFilters(filters: ISFacetFilters): string {
  const clauses: string[] = [];

  for (const entry of filters) {
    if (Array.isArray(entry)) {
      if (entry.length === 1) {
        clauses.push(formatFacetValue(entry[0]));
      } else if (entry.length > 1) {
        const orGroup = entry.map(formatFacetValue).join(" OR ");
        clauses.push(`(${orGroup})`);
      }
    } else {
      clauses.push(formatFacetValue(entry));
    }
  }

  return clauses.join(" AND ");
}

/**
 * Turn "attribute:value" into Marqo's field:(value) filter syntax.
 * Marqo requires values to be wrapped in parentheses.
 * Handles negation: "-brand:Nike" => "NOT brand:(Nike)"
 */
function formatFacetValue(raw: string): string {
  const negate = raw.startsWith("-");
  const token = negate ? raw.slice(1) : raw;
  const colonIdx = token.indexOf(":");
  if (colonIdx === -1) return negate ? `NOT ${token}` : token;
  const field = token.slice(0, colonIdx);
  const value = token.slice(colonIdx + 1);
  const wrapped = `${field}:(${value})`;
  return negate ? `NOT ${wrapped}` : wrapped;
}

interface NumericBound {
  field: string;
  op: string;
  value: number;
}

/**
 * Parse numericFilters like ["price>=50", "price<=300", "rating>4"]
 * and merge complementary bounds on the same field into range syntax.
 */
function convertNumericFilters(filters: string[]): string {
  const parsed: NumericBound[] = [];

  for (const f of filters) {
    const match = f.match(/^([a-zA-Z0-9_.]+)\s*(>=|<=|>|<|=|!=)\s*(.+)$/);
    if (!match) continue;
    parsed.push({
      field: match[1],
      op: match[2],
      value: parseFloat(match[3]),
    });
  }

  // Group by field to merge complementary bounds
  const byField = new Map<string, NumericBound[]>();
  for (const p of parsed) {
    const existing = byField.get(p.field) ?? [];
    existing.push(p);
    byField.set(p.field, existing);
  }

  const clauses: string[] = [];

  for (const [field, bounds] of byField) {
    const lower = bounds.find((b) => b.op === ">=" || b.op === ">");
    const upper = bounds.find((b) => b.op === "<=" || b.op === "<");
    const equals = bounds.filter((b) => b.op === "=");
    const notEquals = bounds.filter((b) => b.op === "!=");

    if (lower && upper) {
      clauses.push(`${field}:[${lower.value} TO ${upper.value}]`);
    } else if (lower) {
      clauses.push(`${field}:[${lower.value} TO *]`);
    } else if (upper) {
      clauses.push(`${field}:[* TO ${upper.value}]`);
    }

    for (const eq of equals) {
      clauses.push(`${field}:${eq.value}`);
    }
    for (const neq of notEquals) {
      clauses.push(`NOT ${field}:${neq.value}`);
    }
  }

  return clauses.join(" AND ");
}
