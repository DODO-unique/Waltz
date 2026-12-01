import redis from "../../../common/lib/redis.js";
import { fail } from "../../../common/util/logger.js";

export async function setEntry(key: string, value: string, expiry: number) {
	const result = await redis.set(key, value, {
		expiration: {
			type: "EX",
			value: expiry,
		},
	});

	if (!result) {
		fail("Core redis API:");
		fail("\tCould not create a redis entry. Setter returned null");
		fail("\tPassing Null");
	}
	return result;
}

/**
 * Get value using a transaction key
 * @param key the transaction key
 * @returns null or a string of the value
 */
export async function getEntry(key: string) {
	return await redis.get(key);
}

export async function incrementEntry(key: string) {
	return redis.incr(key);
}

export async function getEntryTtl(key: string) {
	return redis.ttl(key);
}

export async function expireEntry(key: string, expiry: number) {
	return redis.expire(key, expiry);
}

export async function deleteEntry(key: string) {
	return redis.del(key);
}
