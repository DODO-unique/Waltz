import type { Request, Response } from "express";
import { getJSONParsedValue, redisEntry } from "../repository/redis/api.redis.js";
import { authorizationRecordSchema, type authorizationCodeIndex, type authorizationRecord } from "../schemas/redis.validator.js";
import { fail } from "../../common/util/logger.js";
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

    const outcome = await redisEntry({
        key: `${transactionId}:auth-record`,
        value: JSON.stringify(authRecord),
        expiry: await getEntryTtl(transactionId)
    })

    if (!outcome) {
        fail("Couldn't create a redis entry for transaction. Returning false.");
        // throw new Error("Couldn't create redis entry");
        return false;
    }
    return true;
}

export async function getAuthRecord(transactionId: string) {
    return authorizationRecordSchema.safeParse(await getJSONParsedValue(`${transactionId}:auth-record`))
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