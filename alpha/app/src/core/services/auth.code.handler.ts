import type { Request, Response } from "express";
import { getJSONParsedValue, redisEntry } from "../repository/redis/api.redis.js";
import { authorizationRecordSchema, type authorizationCodeIndex, type authorizationRecord } from "../schemas/redis.validator.js";
import { fail, info } from "../../common/util/logger.js";
import { getEntry, getEntryTtl } from "../repository/redis/core.redis.js";
import { authorizationQuerySchema } from "../schemas/web.validator.js";

// Receiving the redirect
export async function addAuthRecord({
    transactionId,
    query,
}: {
    transactionId: string,
    query: Request["query"],
}): Promise<boolean> {

    const submission = authorizationQuerySchema.safeParse(query);

    if (!submission.success) {
        fail("Query parameters were invalid. Aborting...");
        // throw new Error("Received Invalid query");
        return false;
    }

    const { state, code_challenge, code_challenge_method } = submission.data;
    // generate a code:
    const code = crypto.randomUUID();

    const authRecord: authorizationRecord = {
        code: code,
        state: state as string,
        codeChallenge: code_challenge,
        codeChallengeMethod: code_challenge_method
    }

    const authRecordKey = `${transactionId}:auth-record`
    const TTL = await getEntryTtl(transactionId)

    if (TTL <= 0) {
        fail("The transaction seems to be expired. Dropping request")
        return false;
    }

    const outcome = await redisEntry({
        key: authRecordKey,
        value: JSON.stringify(authRecord),
        expiry: TTL
    })

    if (!outcome) {
        fail("Couldn't create a redis entry for transaction. Returning false.");
        // throw new Error("Couldn't create redis entry");
        return false;
    }
    info(`Outcome: ${outcome}\nadded entry in Redis:\n key: ${transactionId}:auth-record, value: ${(await getAuthRecord(transactionId)).data}, with expiry: ${await getEntryTtl(authRecordKey)}`)

    return true;
}

export async function getAuthRecord(transactionId: string) {
    const authRecord = await getJSONParsedValue(`${transactionId}:auth-record`)
    console.log(authRecord)
    return authorizationRecordSchema.safeParse(authRecord)
}

export async function addAuthCodeIndex(entry: authorizationRecord) {
            
    const authCode: authorizationCodeIndex = {
        codeChallenge: entry.codeChallenge,
        codeChallengeMethod: entry.codeChallengeMethod,
        authCodeResult: {
            success: true,
            type: "auth",
            body: {
                outcome: true,
                payload: null
            }
        }
    }

    const outcome = redisEntry({
        key: `code:${entry.code}`,
        value: JSON.stringify(authCode),
        expiry: 300 // 5 minutes
    })

    return outcome;
}