import { type UUID } from "crypto";
import type { transactionBody } from "../../schemas/redis.validator.js";
import { setEntry, getEntry } from "./core.redis.js";
import {
	incrementEntry,
	getEntryTtl,
	expireEntry,
	deleteEntry,
} from "./core.redis.js";

export type trasactionPayload = {
	tKey: UUID;
	tValue: transactionBody;
	expiry: number;
};
export type RedisPaylaod = {
	key: string;
	value: string;
	expiry: number;
};

/**
 * Increments the authentication-attempt counter and aligns its expiry with the transaction.
 * @param transactionKey Redis key of the transaction being authenticated.
 * @returns The updated attempt count, or `null` if the transaction has expired or its expiration is not set.
 */
// api.redis.ts

export async function claimAuthAttempt(transactionKey: string) {
	const attemptsKey = `${transactionKey}:auth-attempts`;

	const attempts = await incrementEntry(attemptsKey);

	if (attempts === 1) {
    // if new, check original trasaction key's TTL and sync them. If expired, delete the stale tKey

		const transactionTtl = await getEntryTtl(transactionKey);

		if (transactionTtl <= 0) {
			await deleteEntry(attemptsKey);
			return null;
		}

		await expireEntry(attemptsKey, transactionTtl);
	}

	return attempts;
}
/**
 * Stores a serialized transaction in Redis with the configured expiration time.
 * @param payload Transaction key, value, and expiry in seconds.
 * @returns Redis's response to the set operation.
 */
export async function createTransaction(payload: trasactionPayload) {
	return await setEntry(
		payload.tKey,
		JSON.stringify(payload.tValue),
		payload.expiry,
	);
}
/**
 * Stores a value in Redis with the configured expiration time.
 * @param payload Redis key, value, and expiry in seconds.
 */
export async function redisEntry(payload: RedisPaylaod) {
	return await setEntry(payload.key, payload.value, payload.expiry);
}

/**
 * Retrieves and parses a transaction value from Redis.
 * @param key Redis key of the transaction.
 * @returns The parsed transaction value, or `null` if the key does not exist.
 */
export async function getJSONParsedValue(key: string) {
	const result = await getEntry(key);
	return result ? JSON.parse(result) : result;
}

/**
 * Retrieves a transaction value from Redis without parsing it.
 * @param key Redis key to check.
 * @returns The stored string, or `null` if the key does not exist.
 */
export async function getRawValue(key: string) {
    return await getEntry(key);
}

/**
 * Retrieves a transaction value from Redis without parsing it.
 * @param key Redis key to check.
 * @returns true if key exists, or false if the key does not exist.
 */
export async function isAlive(key: string) {
	return Boolean(getEntry(key));
}