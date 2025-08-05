import { createClient, RedisClientType } from "redis";
import { LiquidityAlert, TokenProfile } from "../types/dexscreener";

export class RedisService {
  private client: RedisClientType;
  private readonly TOKENS_KEY = "monitored_tokens";
  private readonly LIQUIDITY_HISTORY_PREFIX = "liquidity_history:";
  private readonly SEEN_TOKENS_KEY = "seen_tokens";
  private readonly ALERTS_KEY = "liquidity_alerts";

  constructor(redisUrl: string = "redis://localhost:6379") {
    this.client = createClient({ url: redisUrl });

    this.client.on("error", (err: Error) => {
      console.error("Redis Client Error:", err);
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
    console.log("Connected to Redis");
  }

  async disconnect(): Promise<void> {
    await this.client.disconnect();
    console.log("Disconnected from Redis");
  }

  async addMonitoredToken(profile: TokenProfile): Promise<void> {
    const tokenData = JSON.stringify({
      ...profile,
      addedAt: Date.now(),
    });

    await this.client.hSet(this.TOKENS_KEY, profile.tokenAddress, tokenData);
  }

  async getMonitoredTokens(): Promise<TokenProfile[]> {
    const tokensData = await this.client.hGetAll(this.TOKENS_KEY);

    return Object.values(tokensData).map((data) => JSON.parse(data));
  }

  async isNewToken(tokenAddress: string): Promise<boolean> {
    const exists = await this.client.sIsMember(
      this.SEEN_TOKENS_KEY,
      tokenAddress
    );
    return !exists;
  }

  async markTokenAsSeen(tokenAddress: string): Promise<void> {
    await this.client.sAdd(this.SEEN_TOKENS_KEY, tokenAddress);
    await this.client.expire(this.SEEN_TOKENS_KEY, 5 * 60 * 60);
  }

  async storeLiquidityData(
    tokenAddress: string,
    liquidity: number,
    timestamp: number
  ): Promise<void> {
    const key = `${this.LIQUIDITY_HISTORY_PREFIX}${tokenAddress}`;

    await this.client.zAdd(key, {
      score: timestamp,
      value: liquidity.toString(),
    });

    await this.client.expire(key, 5 * 60 * 60);
  }

  async getLiquidityHistory(
    tokenAddress: string,
    fromTimestamp: number
  ): Promise<Array<{ timestamp: number; liquidity: number }>> {
    const key = `${this.LIQUIDITY_HISTORY_PREFIX}${tokenAddress}`;

    const results = await this.client.zRangeByScoreWithScores(
      key,
      fromTimestamp,
      "+inf"
    );

    return results.map((item: { score: number; value: string }) => ({
      timestamp: item.score,
      liquidity: parseFloat(item.value),
    }));
  }

  async getLatestLiquidity(tokenAddress: string): Promise<number | null> {
    const key = `${this.LIQUIDITY_HISTORY_PREFIX}${tokenAddress}`;

    const results = await this.client.zRangeWithScores(key, -1, -1);

    if (results.length === 0) {
      return null;
    }

    return parseFloat(results[0].value);
  }

  async getLastThreeLiquidityValues(tokenAddress: string): Promise<number[]> {
    const key = `${this.LIQUIDITY_HISTORY_PREFIX}${tokenAddress}`;

    const results = await this.client.zRangeWithScores(key, -3, -1);

    return results.map((item) => parseFloat(item.value));
  }

  async storeAlert(alert: LiquidityAlert): Promise<void> {
    const alertData = JSON.stringify(alert);

    await this.client.lPush(this.ALERTS_KEY, alertData);
    await this.client.lTrim(this.ALERTS_KEY, 0, 999);
  }

  async getRecentAlerts(limit: number = 50): Promise<LiquidityAlert[]> {
    const alerts = await this.client.lRange(this.ALERTS_KEY, 0, limit - 1);

    return alerts.map(
      (alertStr: string) => JSON.parse(alertStr) as LiquidityAlert
    );
  }
}
