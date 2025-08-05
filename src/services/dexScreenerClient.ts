import { TokenProfile, PairInfo } from "../types/dexscreener";

export class DexScreenerClient {
  private readonly baseUrl = "https://api.dexscreener.com";
  private readonly requestDelay = 100;
  private lastRequestTime = 0;

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async rateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;

    if (timeSinceLastRequest < this.requestDelay) {
      await this.delay(this.requestDelay - timeSinceLastRequest);
    }

    this.lastRequestTime = Date.now();
  }

  private async makeRequest<T>(url: string): Promise<T> {
    await this.rateLimit();

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error making request to ${url}:`, error);
      throw error;
    }
  }

  async getLatestTokenProfiles(): Promise<TokenProfile[]> {
    try {
      const url = `${this.baseUrl}/token-profiles/latest/v1`;
      const profiles = await this.makeRequest<TokenProfile[]>(url);
      return profiles || [];
    } catch (error) {
      console.error("Error fetching latest token profiles:", error);
      return [];
    }
  }

  async getTokenPairs(
    tokenAddress: string,
    chainId: string = "solana"
  ): Promise<PairInfo[] | null> {
    try {
      const url = `${this.baseUrl}/token-pairs/v1/${chainId}/${tokenAddress}`;
      const response = await this.makeRequest<PairInfo[]>(url);
      return response;
    } catch (error) {
      console.error(`Error fetching pairs for token ${tokenAddress}:`, error);
      return null;
    }
  }

  async getMultipleTokenPairs(
    tokenAddresses: string[],
    chainId: string = "solana"
  ): Promise<PairInfo[]> {
    const pairs: PairInfo[] = [];

    for (const tokenAddress of tokenAddresses) {
      try {
        const tokenFromAllExchanges = await this.getTokenPairs(
          tokenAddress,
          chainId
        );
        if (!tokenFromAllExchanges) {
          continue;
        }
        const aggregatedToken: PairInfo =
          tokenFromAllExchanges.reduce<PairInfo>((acc, curr) => {
            return {
              ...curr,
              liquidity: {
                usd: (acc.liquidity?.usd || 0) + (curr.liquidity?.usd || 0),
                base: (acc.liquidity?.base || 0) + (curr.liquidity?.base || 0),
                quote:
                  (acc.liquidity?.quote || 0) + (curr.liquidity?.quote || 0),
              },
            };
          }, {} as PairInfo);
        if (aggregatedToken) {
          pairs.push(aggregatedToken);
        }
      } catch (error) {
        console.error(`Failed to fetch pair for ${tokenAddress}:`, error);
      }
    }

    return pairs;
  }
}
