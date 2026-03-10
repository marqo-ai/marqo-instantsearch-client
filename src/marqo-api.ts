import type { MarqoClientConfig } from "./types.js";

export class MarqoApi {
  private readonly baseUrl: string;
  private readonly indexName: string;
  private readonly indexId: string;

  constructor(config: MarqoClientConfig) {
    this.baseUrl = config.url.replace(/\/+$/, "");
    this.indexName = config.indexName;
    this.indexId = config.indexId;
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    const url = `${this.baseUrl}/indexes/${this.indexName}${path}`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-marqo-index-id": this.indexId,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(
        `Marqo API error ${response.status}: ${response.statusText}${text ? ` — ${text}` : ""}`,
      );
    }

    return response.json() as Promise<T>;
  }
}
