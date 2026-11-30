import {
	AuthSubmissionSchema,
	type preparedSubmission,
	AuthRequestDataSchema,
	type authRequestData,
	type authSubmission,
} from "../schemas/web.validator.js";
import { fail } from "../../common/util/logger.js";
import type { Response } from "express";
import type { transactionBody } from "../types/core.types.js";
import passwordHasher from "../security/hashing.js";
import { signJWT } from "../security/jwt.handler.js";
import { getSecret } from "../repository/database/operational.database.js";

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
	const { email: submittedEmail, username: submittedUsername } =
		submission.identifier;
	const { email: storedEmail, username: storedUsername } =
		authReqData.identifier;
	const identifiersMatch =
		(submittedEmail === undefined || storedEmail === submittedEmail) &&
		(submittedEmail === undefined || storedUsername === submittedUsername);
	if (!identifiersMatch || !passwordMatches) {
		const attemptsRemaining = 3 - attempt;
		fail("Authentication failed", { attemptsRemaining });
		res.status(401).send({
			message: attemptsRemaining //if this is zero, authentication limit reached.
				? "Invalid credentials"
				: "Invalid credentials; authentication attempt limit reached",
			attemptsRemaining,
		});
		return false;
	}

	return true;
}

export default async function Authenticate(
	validatedPayload: preparedSubmission,
	res: Response,
	tValue: transactionBody,
) {
	// parse the data that I got
	// parse data from: 1. user's payload 2. client's auth data.
	// We compare them later to authenticate user.
	const submission = AuthSubmissionSchema.safeParse(validatedPayload.body);
	if (!submission.success) {
		fail(
			"An error occurred while parsing authentication submission:",
			submission.error,
		);
		return res.status(400).send(submission.error);
	}

	const authReqData = AuthRequestDataSchema.safeParse(tValue.authReqData);
	if (!authReqData.success || !tValue.clientId) {
		fail(
			"Authentication transaction is missing valid request data or client identity:",
			authReqData.success ? "clientId missing" : authReqData.error,
		);
		return res
			.status(500)
			.send("Authentication transaction is incorrectly configured");
	}
	const passwordMatches = await passwordHasher(
		submission.data.password,
		authReqData.data.password,
		res,
	);
	if (passwordMatches === null) return null;
	const isAuthentic: boolean = verifyCredentials({
		submission: submission.data,
		authReqData: authReqData.data,
		res: res,
		passwordMatches: passwordMatches,
		attempt: validatedPayload.attempt,
	});
	// ↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓↓
	// sign a JWT token
	const clientSecret = await getSecret(tValue.clientId);
	if (!clientSecret) {
		fail(
			"No client secret found for authentication transaction",
			tValue.clientId,
		);
		return res.status(500).send("Authentication could not be completed");
	}

	const token = signJWT({submission: submission.data, clientSecret: clientSecret});

    
}
