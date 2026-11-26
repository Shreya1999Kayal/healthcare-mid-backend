
const Redis = require("ioredis");

const redisOptions = {
  retryStrategy(times) {
    // Retry connection with increasing delay
    const delay = Math.min(times * 500, 5000);

    console.log(`Retrying Redis connection in ${delay}ms...`);

    return delay;
  },

  connectTimeout: 10000,

  maxRetriesPerRequest: 3,

  enableReadyCheck: true,
};

const redis = process.env.REDIS_URL
  ? new Redis(process.env.REDIS_URL, redisOptions)
  : new Redis({
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: Number(process.env.REDIS_PORT) || 6379,
      ...redisOptions,
    });

// Connection successful
redis.on("connect", () => {
  console.log("Redis connection established");
});

// Redis ready to accept commands
redis.on("ready", () => {
  console.log("Redis is ready");
});

// Connection errors
redis.on("error", (error) => {
  console.error("Redis connection error:", error.message);
});

// Connection closed
redis.on("close", () => {
  console.log("Redis connection closed");
});

// Reconnecting
redis.on("reconnecting", (delay) => {
  console.log(`Redis reconnecting in ${delay}ms`);
});

module.exports = redis;
