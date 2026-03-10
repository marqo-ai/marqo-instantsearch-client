import type {
  FacetFieldConfig,
  MarqoFacetsParam,
  MarqoFacetValue,
  ISFacetStats,
} from "./types.js";

/**
 * Convert InstantSearch facets array + user config into a Marqo facets param object.
 *
 * IS sends: facets: ["brand", "color", "price"]
 * We look up each field in facetFields config to get the type.
 * Unknown fields default to "string".
 */
export function buildMarqoFacets(
  facetNames: string | string[] | undefined,
  facetFieldsConfig: Record<string, FacetFieldConfig> | undefined,
  maxValuesPerFacet?: number,
): MarqoFacetsParam | undefined {
  if (!facetNames || facetNames.length === 0) return undefined;

  // InstantSearch may pass a single facet name as a string (e.g. for
  // disjunctive facet requests).  Normalise to an array so we don't
  // iterate over individual characters.
  const names: string[] = typeof facetNames === "string"
    ? facetNames.split(",").map((s) => s.trim()).filter(Boolean)
    : facetNames;

  const fields: MarqoFacetsParam["fields"] = {};

  for (const name of names) {
    const config = facetFieldsConfig?.[name];
    const fieldParam: MarqoFacetsParam["fields"][string] = {
      type: config?.type ?? "string",
    };
    if (config?.ranges) {
      fieldParam.ranges = config.ranges;
    }
    if (maxValuesPerFacet !== undefined) {
      fieldParam.maxResults = maxValuesPerFacet;
    }
    fields[name] = fieldParam;
  }

  return { fields };
}

/**
 * Flatten Marqo facet response into InstantSearch format.
 *
 * Marqo:  { brand: { Nike: { count: 25 }, Adidas: { count: 18 } } }
 * IS:     { brand: { Nike: 25, Adidas: 18 } }
 *
 * Also extracts facets_stats for numeric fields.
 */
export function flattenFacets(
  marqoFacets: Record<string, Record<string, MarqoFacetValue>> | undefined,
  facetFieldsConfig: Record<string, FacetFieldConfig> | undefined,
): {
  facets: Record<string, Record<string, number>> | undefined;
  facets_stats: Record<string, ISFacetStats> | undefined;
} {
  if (!marqoFacets) return { facets: undefined, facets_stats: undefined };

  const facets: Record<string, Record<string, number>> = {};
  let facets_stats: Record<string, ISFacetStats> | undefined;

  for (const [fieldName, values] of Object.entries(marqoFacets)) {
    const flat: Record<string, number> = {};
    const isNumeric = facetFieldsConfig?.[fieldName]?.type === "number";

    let globalMin = Infinity;
    let globalMax = -Infinity;
    let totalSum = 0;
    let totalCount = 0;

    for (const [valueName, facetValue] of Object.entries(values)) {
      flat[valueName] = facetValue.count;

      if (isNumeric) {
        if (facetValue.min !== undefined && facetValue.min < globalMin) {
          globalMin = facetValue.min;
        }
        if (facetValue.max !== undefined && facetValue.max > globalMax) {
          globalMax = facetValue.max;
        }
        if (facetValue.sum !== undefined) {
          totalSum += facetValue.sum;
        }
        totalCount += facetValue.count;
      }
    }

    facets[fieldName] = flat;

    if (isNumeric && globalMin !== Infinity) {
      if (!facets_stats) facets_stats = {};
      facets_stats[fieldName] = {
        min: globalMin,
        max: globalMax,
        avg: totalCount > 0 ? totalSum / totalCount : 0,
        sum: totalSum,
      };
    }
  }

  return { facets, facets_stats };
}
