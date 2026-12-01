import { createClient } from "redis";
import { fail } from "../util/logger.js";

const redis = createClient({
    url: "redis://localhost:6379",
});

redis.on("error", (err) => {
    fail("Redis Client Error:", err)
})

export default redis;