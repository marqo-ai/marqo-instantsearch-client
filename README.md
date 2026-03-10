# marqo-instantsearch-client

InstantSearch.js-compatible client for [Marqo's ecommerce search API](https://docs.marqo.ai/latest/home/ai-search/).

Provides an adapter that translates between the [InstantSearch.js](https://www.algolia.com/doc/api-reference/widgets/js/) `SearchClient` interface and Marqo's ecommerce endpoints for search, collections, recommendations, and query suggestions.

## Installation

```bash
npm install github:marqo-ai/marqo-instantsearch-client
```

## Quick Start

```typescript
import instantsearch from "instantsearch.js";
import { searchBox, hits, refinementList, pagination } from "instantsearch.js/es/widgets";
import { marqoInstantSearchClient } from "marqo-instantsearch-client";

const searchClient = marqoInstantSearchClient({
  url: "https://ecom.marqo-ep.ai/api/v1",
  indexName: "my-store",
  indexId: "my-index-id",
  facetFields: {
    brand: { type: "string" },
    color: { type: "string" },
    price: { type: "number" },
    collections: { type: "array" },
  },
});

const search = instantsearch({ indexName: "my-store", searchClient });

search.addWidgets([
  searchBox({ container: "#searchbox" }),
  hits({ container: "#hits" }),
  refinementList({ container: "#brand-filter", attribute: "brand" }),
  pagination({ container: "#pagination" }),
]);

search.start();
```

## Features

### Search

Core search with facets, filters, pagination, and sort via `POST /search`.

```typescript
// Sort by price using indexName convention
sortBy({
  container: "#sort-by",
  items: [
    { label: "Relevance", value: "my-store" },
    { label: "Price (asc)", value: "my-store/sort/price:asc" },
    { label: "Price (desc)", value: "my-store/sort/price:desc" },
  ],
});
```

### Collections

Browse named product collections via `POST /collections`. Set `collectionName` in config or pass it through the `configure` widget:

```typescript
const searchClient = marqoInstantSearchClient({
  // ...
  collectionName: "shirts",
});

// or dynamically:
configure({ collectionName: "shoes" });
```

### Recommendations

Use InstantSearch.js recommendation widgets — they map to Marqo's endpoints:

| Widget | Marqo endpoint |
|--------|---------------|
| `relatedProducts` | `/recommendations/similar` |
| `lookingSimilar` | `/recommendations/similar` |
| `trendingItems` | `/recommendations/for-you` (requires `userId`) |

```typescript
import { relatedProducts } from "instantsearch.js/es/widgets";

search.addWidgets([
  relatedProducts({
    container: "#related",
    objectIDs: ["product-123"],
  }),
]);
```

### Query Suggestions

Call Marqo's suggestions endpoint directly:

```typescript
const { suggestions } = await searchClient.getSuggestions("iph", { limit: 5 });
// [{ suggestion: "iphone 15 case" }, { suggestion: "iphone charger" }, ...]
```

## Configuration

```typescript
marqoInstantSearchClient({
  url: string;           // Marqo ecommerce API base URL
  indexName: string;     // Index name
  indexId: string;       // Index ID (for x-marqo-index-id header)

  facetFields?: {        // Facet field type mapping
    [field: string]: {
      type: "string" | "number" | "array";
      ranges?: Array<{ from?: number; to?: number; name?: string }>;
    };
  };

  collectionName?: string;  // Browse a collection instead of searching
  userId?: string;          // For personalization / recommendations
  sessionId?: string;       // Session tracking
  profileId?: string;       // Named config profile
});
```

## Supported Widgets

- `searchBox`, `hits`, `infiniteHits`, `pagination`
- `refinementList`, `menu`, `toggleRefinement`
- `numericMenu`, `rangeSlider`, `rangeInput`
- `stats`, `sortBy`, `configure`
- `relatedProducts`, `lookingSimilar`, `trendingItems`

## Development

```bash
npm install
npm test          # run tests
npm run build     # build ESM + CJS
npm run typecheck # type check
```

## License

MIT
