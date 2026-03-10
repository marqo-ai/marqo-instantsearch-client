import type { MarqoSortBy } from "./types.js";

/**
 * Parse sort configuration from an InstantSearch indexName suffix.
 *
 * Convention: "{baseIndex}/sort/{fieldName}:{order}"
 * Examples:
 *   "products/sort/price:asc"  => { fields: [{ fieldName: "price", order: "asc" }] }
 *   "products/sort/rating:desc" => { fields: [{ fieldName: "rating", order: "desc" }] }
 *   "products"                  => null (no sort)
 */
export function parseSortFromIndexName(
  indexName: string,
  baseIndexName: string,
): MarqoSortBy | undefined {
  if (indexName === baseIndexName) return undefined;

  const suffix = indexName.slice(baseIndexName.length);
  const sortMatch = suffix.match(/^\/sort\/(.+)$/);
  if (!sortMatch) return undefined;

  const sortParts = sortMatch[1].split(",");
  const fields: MarqoSortBy["fields"] = [];

  for (const part of sortParts) {
    const [fieldName, order] = part.split(":");
    if (!fieldName) continue;
    fields.push({
      fieldName: fieldName.trim(),
      order: (order?.trim() as "asc" | "desc") ?? "desc",
    });
  }

  if (fields.length === 0) return undefined;
  return { fields };
}
