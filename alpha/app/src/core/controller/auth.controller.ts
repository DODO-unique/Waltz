import {
	AuthSubmissionSchema,
	type preparedSubmission,
	AuthRequestDataSchema,
	type authRequestData,
	type authSubmission,
} from '../schemas/web.validator.js';
import { done, fail } from '../../common/util/logger.js';
import type { Response } from 'express';
import type { authorizationCodeIndex, authorizationRecord, transactionBody } from '../schemas/redis.validator.js';
import passwordHasher from '../security/hashing.js';
import { getJSONParsedValue, redisEntry } from '../repository/redis/api.redis.js';
import { addAuthCodeIndex, getAuthRecord } from '../services/auth.code.handler.js';
import { getEntry } from '../repository/redis/core.redis.js';

function verifyCredentials({
	submission,
	authReqData,
	res,
	passwordMatches,
	attempt,
}: {
	submission: authSubmission;
	authReqData: authRequestData;
	res: Response;
	passwordMatches: boolean;
	attempt: number;
}) {
	const { email: submittedEmail, username: submittedUsername } = submission.identifier;
	const { email: storedEmail, username: storedUsername } = authReqData.identifier;
	const identifiersMatch =
		(submittedEmail === undefined || storedEmail === submittedEmail) &&
		(submittedEmail === undefined || storedUsername === submittedUsername);
	if (!identifiersMatch || !passwordMatches) {
		const attemptsRemaining = 3 - attempt;
		fail('Authentication failed', { attemptsRemaining });
		res.status(401).send({
			message: attemptsRemaining //if this is zero, authentication limit reached.
				? 'Invalid credentials'
				: 'Invalid credentials; authentication attempt limit reached',
			attemptsRemaining,
		});
		return false;
	}

	return true;
}

export default async function Authenticate({
	validatedPayload,
	res,
	tValue,
}: {
	validatedPayload: preparedSubmission;
	res: Response;
	tValue: transactionBody;
}): Promise<boolean> {
	// parse the data that I got
	// parse data from: 1. user's payload 2. client's auth data.
	// We compare them later to authenticate user.
	const submission = AuthSubmissionSchema.safeParse(validatedPayload.body);
	if (!submission.success) {
		fail('An error occurred while parsing authentication submission:', submission.error);
		res.status(400).send(submission.error);
		return false;
	}

	const authReqData = AuthRequestDataSchema.safeParse(tValue.authReqData);
	if (!authReqData.success || !tValue.clientId) {
		fail(
			'Authentication transaction is missing valid request data or client identity:',
			authReqData.success ? 'clientId missing' : authReqData.error,
		);
		res.status(500).send('Authentication transaction is incorrectly configured');
		return false;
	}
	const passwordMatches = await passwordHasher({
		submittedData: submission.data.password,
		storedPassword: authReqData.data?.password,
		res: res,
	});
	if (!passwordMatches){ 
		fail("Password does not match. Aborting.")
		res.status(401).send({
			message: "Invalid email or password"
		})
		return false;
	};
	const isAuthentic: boolean = verifyCredentials({
		submission: submission.data,
		authReqData: authReqData.data,
		res: res,
		passwordMatches: passwordMatches,
		attempt: validatedPayload.attempt,
	});

	if (isAuthentic) {
		done('User authenticated!');
		// if user is authenticated, we store that result in a authentication code format.


            const entry: authorizationRecord = await getJSONParsedValue(validatedPayload.tkey)
    
            if (!entry) {
                fail("No such entry. Aborting...")
                res.status(404).send("Transaction not found")
                return false;
            }

			const outcome = addAuthCodeIndex(entry)
			
    
            if (!outcome) {
                fail("Couldn't create a redis entry for transaction. Returning false.");
                res.status(500).send("Could not create a redis entry")
                // throw new Error("Couldn't create redis entry");
                return false;
            }

		const authRecord = await getAuthRecord(validatedPayload.tkey)

		if(!authRecord.success) {
			fail("Couldn't fetch any auth record.");

			throw authRecord.error
		}

		const redirectURL = new URL(tValue.callback_url)

		redirectURL.searchParams.set("code", authRecord.data.code)
		redirectURL.searchParams.set("state", authRecord.data.state)

		res.status(200).send({
			status: "Success",
			redirectURL: redirectURL
		})

		// res.header("Access-Control-Allow-Origin", tValue.callback_url)
        // res.redirect(redirectURL.toString())

	} else {
		fail("User is not authentic.")
		fail("Rejecting request was probably already sent so we are just closing this request")
		return false
	}

	return true;
}
