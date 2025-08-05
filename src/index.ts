import { DexScreenerClient } from "./services/dexScreenerClient";
import { RedisService } from "./services/redisService";
import { MonitoringService } from "./services/monitoringService";

async function main() {
  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

  const dexClient = new DexScreenerClient();
  const redisService = new RedisService(redisUrl);

  const monitoringConfig = {
    liquidityGrowthThreshold: parseFloat(
      process.env.LIQUIDITY_GROWTH_THRESHOLD || "50"
    ),
    monitoringInterval: parseInt(process.env.MONITORING_INTERVAL || "30000"),
    newTokenCheckInterval: parseInt(
      process.env.NEW_TOKEN_CHECK_INTERVAL || "60000"
    ),
    maxTokensToMonitor: parseInt(process.env.MAX_TOKENS_TO_MONITOR || "1000"),
  };

  const monitoringService = new MonitoringService(
    dexClient,
    redisService,
    monitoringConfig
  );

  try {
    await redisService.connect();
    console.log("🚀 DEX Monitoring Service starting with HOT RELOAD...");
    console.log("Configuration:", monitoringConfig);

    await monitoringService.start();
  } catch (error) {
    console.error("Failed to start monitoring service:", error);
    process.exit(1);
  }
}

main().catch(console.error);
