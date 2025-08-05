import { DexScreenerClient } from "./dexScreenerClient";
import { RedisService } from "./redisService";
import { PairInfo, LiquidityAlert, TokenProfile } from "../types/dexscreener";

export interface MonitoringConfig {
  liquidityGrowthThreshold: number;
  monitoringInterval: number;
  newTokenCheckInterval: number;
  maxTokensToMonitor: number;
}

export class MonitoringService {
  private dexClient: DexScreenerClient;
  private redisService: RedisService;
  private config: MonitoringConfig;
  private isRunning = false;
  private monitoringTimer?: ReturnType<typeof setTimeout>;
  private newTokenTimer?: ReturnType<typeof setTimeout>;

  constructor(
    dexClient: DexScreenerClient,
    redisService: RedisService,
    config: Partial<MonitoringConfig> = {}
  ) {
    this.dexClient = dexClient;
    this.redisService = redisService;
    this.config = {
      liquidityGrowthThreshold: 100,
      monitoringInterval: 30000,
      newTokenCheckInterval: 60000,
      maxTokensToMonitor: 100,
      ...config,
    };
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      console.log("Monitoring service is already running");
      return;
    }

    this.isRunning = true;
    console.log("Starting monitoring service...");

    this.startNewTokenMonitoring();
    this.startLiquidityMonitoring();

    process.on("SIGINT", () => {
      console.log("Shutting down monitoring service...");
      this.stop();
      process.exit(0);
    });
  }

  stop(): void {
    this.isRunning = false;

    if (this.monitoringTimer) {
      clearTimeout(this.monitoringTimer);
    }

    if (this.newTokenTimer) {
      clearTimeout(this.newTokenTimer);
    }

    console.log("Monitoring service stopped");
  }

  private startNewTokenMonitoring(): void {
    const checkForNewTokens = async () => {
      if (!this.isRunning) return;

      try {
        console.log("🔍 Checking for new tokens");
        const latestProfiles = await this.dexClient.getLatestTokenProfiles();

        let newTokensFound = 0;

        for (const profile of latestProfiles) {
          if (!profile.tokenAddress) continue;

          const isNew = await this.redisService.isNewToken(
            profile.tokenAddress
          );

          if (isNew) {
            await this.redisService.markTokenAsSeen(profile.tokenAddress);
            await this.redisService.addMonitoredToken(profile);

            newTokensFound++;
            console.log(
              `New token found: ${profile.tokenAddress} on ${profile.chainId}`
            );
            if (profile.description) {
              console.log(`  Description: ${profile.description}`);
            }
          }
        }

        if (newTokensFound > 0) {
          console.log(`Added ${newTokensFound} new tokens to monitoring`);
        }
      } catch (error) {
        console.error("Error checking for new tokens:", error);
      }

      this.newTokenTimer = setTimeout(
        checkForNewTokens,
        this.config.newTokenCheckInterval
      );
    };

    checkForNewTokens();
  }

  private startLiquidityMonitoring(): void {
    const monitorLiquidity = async () => {
      if (!this.isRunning) return;

      try {
        console.log("Monitoring liquidity changes...");
        const monitoredTokens = await this.redisService.getMonitoredTokens();
        if (monitoredTokens.length === 0) {
          console.log("No tokens to monitor yet");
          this.monitoringTimer = setTimeout(
            monitorLiquidity,
            this.config.monitoringInterval
          );
          return;
        }

        const batchSize = 10;
        const batches = this.chunkArray(monitoredTokens, batchSize);
        for (const batch of batches) {
          try {
            const tokenAddresses = batch.map((token) => token.tokenAddress);
            const pairs = await this.dexClient.getMultipleTokenPairs(
              tokenAddresses
            );

            for (const pair of pairs) {
              if (!pair.liquidity?.usd) continue;

              await this.checkLiquidityGrowth(
                pair,
                batch.find((t) => t.tokenAddress === pair.baseToken.address)
              );
            }

            await new Promise((resolve) => setTimeout(resolve, 2000));
          } catch (error) {
            console.error(`Error processing batch:`, error);
          }
        }
      } catch (error) {
        console.error("Error monitoring liquidity:", error);
      }

      this.monitoringTimer = setTimeout(
        monitorLiquidity,
        this.config.monitoringInterval
      );
    };

    monitorLiquidity();
  }

  private async checkLiquidityGrowth(
    pair: PairInfo,
    profile?: TokenProfile
  ): Promise<void> {
    if (!pair.liquidity?.usd) return;

    const currentLiquidity = pair.liquidity.usd;
    const currentTime = Date.now();

    const lastThreeLiquidityValues =
      await this.redisService.getLastThreeLiquidityValues(
        pair.baseToken.address
      );

    await this.redisService.storeLiquidityData(
      pair.baseToken.address,
      currentLiquidity,
      currentTime
    );

    if (lastThreeLiquidityValues.length === 0) {
      return;
    }

    const firstOfLastThree = lastThreeLiquidityValues[0];

    if (firstOfLastThree === 0) {
      return;
    }

    const growthPercentage =
      ((currentLiquidity - firstOfLastThree) / firstOfLastThree) * 100;

    if (growthPercentage >= this.config.liquidityGrowthThreshold) {
      const alert: LiquidityAlert = {
        pairAddress: pair.pairAddress,
        baseToken: pair.baseToken,
        quoteToken: pair.quoteToken,
        previousLiquidity: firstOfLastThree,
        currentLiquidity,
        growthPercentage,
        timestamp: currentTime,
        chainId: pair.chainId,
        dexId: pair.dexId,
        profile,
        lastThreeLiquidityValues,
      };

      await this.redisService.storeAlert(alert);

      console.log(
        `🚀 LIQUIDITY ALERT: ${pair.baseToken.symbol}/${pair.quoteToken.symbol}`
      );
      console.log(`   Pair: ${pair.pairAddress}`);
      console.log(`   Growth: ${growthPercentage.toFixed(2)}%`);
      console.log(
        `   Last 3 Liquidity Values: $${lastThreeLiquidityValues
          .map((v) => v.toLocaleString())
          .join(", $")}`
      );
      console.log(
        `   Baseline (first of last 3): $${firstOfLastThree.toLocaleString()}`
      );
      console.log(`   Current: $${currentLiquidity.toLocaleString()}`);
      console.log(`   Chain: ${pair.chainId} | DEX: ${pair.dexId}`);

      if (profile) {
        console.log(`   Profile: ${profile.url}`);
        if (profile.description) {
          console.log(`   Description: ${profile.description}`);
        }
        if (profile.links && profile.links.length > 0) {
          console.log(
            `   Links: ${profile.links
              .map((l) => `${l.label || l.type}: ${l.url}`)
              .join(", ")}`
          );
        }
      }

      console.log("");
    }
  }

  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }
}
