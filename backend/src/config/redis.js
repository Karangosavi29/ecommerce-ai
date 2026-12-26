import Redis from "ioredis";

// REDIS_URL covers hosted Redis with a password or TLS (redis:// or rediss://).
const connect = (options) => {
    const client = process.env.REDIS_URL
        ? new Redis(process.env.REDIS_URL, options)
        : new Redis({ host: process.env.REDIS_HOST || "127.0.0.1", port: process.env.REDIS_PORT || 6379, ...options });
    client.on("error", (err) => console.error("Redis error:", err.message));
    return client;
};

// Cache and rate limits: give up quickly so a Redis outage cannot hang requests.
const redis = connect({ maxRetriesPerRequest: 1, commandTimeout: 1000 });
redis.on("connect", () => console.log("Redis connected"));

// BullMQ requires maxRetriesPerRequest: null, so it gets its own connection.
export const queueConnection = connect({ maxRetriesPerRequest: null });

export default redis;