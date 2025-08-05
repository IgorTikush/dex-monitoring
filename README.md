# DEX Token Monitoring

Мини-приложение для мониторинга новых токенов на DEX и детекции резкого роста ликвидности с использованием DexScreener API.

## Функциональность

- 🔍 Мониторинг новых токенов через [DexScreener Token Profiles API](https://api.dexscreener.com/token-profiles/latest/v1)
- 📈 Детекция резкого роста ликвидности через [Token Pairs API](https://api.dexscreener.com/token-pairs/v1/)
- 💾 Хранение данных в Redis
- 🚨 Алерты при превышении порога роста ликвидности
- 📊 Статистика мониторинга с профилями токенов

## Технологии

- Node.js + TypeScript
- Redis для хранения данных
- DexScreener API
- Docker & Docker Compose
- Нативный fetch для HTTP запросов

## API Endpoints

Приложение использует следующие эндпоинты DexScreener:

1. **Получение новых токенов**: `https://api.dexscreener.com/token-profiles/latest/v1`
2. **Получение данных о ликвидности**: `https://api.dexscreener.com/token-pairs/v1/{chainId}/{tokenAddress}`

### Разработка с Hot Reload

#### Docker (рекомендуется для разработки)

```bash
# Запуск в режиме разработки с hot reload
npm run dev:docker

# Остановка
npm run dev:docker:down

# Просмотр логов
docker-compose -f docker-compose.dev.yml logs -f app
```

## Конфигурация

Переменные окружения:

- `REDIS_URL` - URL подключения к Redis (по умолчанию: redis://localhost:6379)
- `LIQUIDITY_GROWTH_THRESHOLD` - Порог роста ликвидности в % (по умолчанию: 50)
- `MONITORING_INTERVAL` - Интервал мониторинга в мс (по умолчанию: 30000)
- `NEW_TOKEN_CHECK_INTERVAL` - Интервал проверки новых токенов в мс (по умолчанию: 60000)
- `MAX_TOKENS_TO_MONITOR` - Максимальное количество токенов для мониторинга (по умолчанию: 1000)

## Алгоритм работы

1. **Поиск новых токенов**: Каждую минуту приложение запрашивает последние профили токенов через Token Profiles API
2. **Добавление в мониторинг**: Новые токены добавляются в список мониторинга и сохраняются в Redis
3. **Мониторинг ликвидности**: Каждые 30 секунд проверяется текущая ликвидность всех отслеживаемых токенов через Token Pairs API
4. **Детекция роста**: При превышении порога роста ликвидности создается алерт с полной информацией о токене
5. **Хранение истории**: Вся история изменений ликвидности сохраняется в Redis

## Структура проекта

```
src/
├── types/
│   └── dexscreener.ts      # TypeScript типы для API
├── services/
│   ├── dexScreenerClient.ts # Клиент для DexScreener API
│   ├── redisService.ts      # Сервис для работы с Redis
│   └── monitoringService.ts # Основная логика мониторинга
└── index.ts                 # Точка входа
```

## Мониторинг

Приложение выводит в консоль:

- Статус запуска и конфигурацию
- Информацию о найденных новых токенах с описаниями
- Алерты о резком росте ликвидности с полными профилями токенов
- Периодическую статистику (каждые 5 минут)

Пример алерта:

```
🚀 LIQUIDITY ALERT: BOB/SOL
   Pair: AMLJ9E1aYm5amEk9bvCtZpmsk4CMEb4zQZ3La9i67be5
   Growth: 75.50%
   Previous: $10,000
   Current: $17,550
   Chain: solana | DEX: pumpswap
   Profile: https://dexscreener.com/solana/jxvqbyo5lputsypepj3oox5w3hqep4mnf7tpejtpump
   Description: so they calling you Bob?
   Links: Website: https://www.tiktok.com/tag/bob, twitter: https://x.com/BobTrendSol
```

## Остановка

```bash
# Docker Compose
docker-compose down

# Локально (Ctrl+C в терминале)
```

## Очистка данных

Redis автоматически очищает старые данные (старше 7 дней). Ручная очистка:

```bash
docker-compose exec redis redis-cli FLUSHALL
```
