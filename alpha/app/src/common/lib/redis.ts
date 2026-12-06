import { createClient } from "redis";
import { fail } from "../util/logger.js";

if (typeof process.env.REDIS_URL === "undefined") {
    throw new Error("NO REDIS URL PROVIDED. Aborting...")
}

const redis = createClient({
    url: process.env.REDIS_URL,
});

redis.on("error", (err) => {
    fail("Redis Client Error:", err)
})

export default redis;