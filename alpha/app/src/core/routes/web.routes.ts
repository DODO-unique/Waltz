import { Router } from 'express';
import { getJSONParsedValue, getRawValue, isAlive } from '../repository/redis/api.redis.js';
import { done, fail, info } from '../../common/util/logger.js';
import type { transactionBody } from '../schemas/redis.validator.js';
import fs from 'node:fs';
import {
	type preparedSubmission,
	formSubmissionSchema,
	RegistrationSubmissionSchema,
} from '../schemas/web.validator.js';
import typeValidator from '../../common/middleware/validation.middleware.js';
import { rateLimiter } from '../middleware/throttle.js';
import { addAuthRecord } from '../services/auth.code.handler.js';
import Authenticate from '../controller/auth.controller.js';
import { checkKey, idValidator } from '../middleware/form.middlware.js';

const route = Router();

route.get('/health', (_, res) => {
	return res.status(200).send('Endpoint working!');
});

route.get('/style.css', (_, res) => {
	info("Reached styleesheet")
	const stylesheet = fs.readFileSync('./public/style.css', 'utf-8');
	return res.type('text/css').send(stylesheet);
});

route.get('/:id', idValidator(), checkKey(), async (req, res) => {
	const tKey  = req.body;

	// it would come with multiple queries
	const outcome = addAuthRecord({
		transactionId: tKey,
		query: req.query,
	});

	if (!outcome) {
		return res.status(400).send('Invalid Query String.');
	}

	let html = fs.readFileSync('./public/form.html', 'utf-8');
	html = html.replace('__TRANSACTION_ID__', tKey);

	return res.type('html').send(html);
});

route.get('/:id/form.js', async (req, res) => {
	const tValue = await getRawValue(req.params.id);

	if (!tValue) {
		fail('No such key. Aborting...');
		return res.status(404).send('No such user');
	}

	const parsedTransactionValue: transactionBody = JSON.parse(tValue);

	const contract = Buffer.from(JSON.stringify(parsedTransactionValue.contract), 'utf8').toString('base64url');
	const rtype = Buffer.from(JSON.stringify(parsedTransactionValue.rtype), 'utf8').toString('base64url');
	const schema = Buffer.from(JSON.stringify(parsedTransactionValue.schema), 'utf8').toString('base64url');

	let script = fs.readFileSync('./public/form.js', 'utf-8');

	script = script.replace('__EXPRESS_FROM_TRANSACTION_ID_STRING_V1', req.params.id);
	script = script.replace('__EXPRESS_FORM_CONTRACT_B64URL_V1__', contract);
	script = script.replace('__EXPRESS_FORM_CONTRACT_TYPE_B64URL_V1__', rtype);
	script = script.replace('__EXPRESS_FORM_SCHEMA_B64URL_V1__', schema);

	return res.type('application/javascript').send(script);
});

route.post('/submit', typeValidator(formSubmissionSchema), rateLimiter(), async (req, res) => {
	const validatedPayload: preparedSubmission = req.body;

	const tValue: null | transactionBody = await getJSONParsedValue(validatedPayload.tkey);

	if (!tValue) {
		fail('The value is null. Expired or old key value. Aborting with 404...');
		return res.status(404).send('Key not found');
	}

	if (tValue.rtype === 'auth') {
		const outcome = await Authenticate({
			validatedPayload: validatedPayload,
			res: res,
			tValue: tValue,
		});

		if (!outcome) {
			fail("Some error occured. Route is not concerned with what is controller's job");
			return;
		} else {
			done('User Authenticated successfully');
		}

		return;
	}

	if (tValue.rtype === 'register') {
		const submission = RegistrationSubmissionSchema.safeParse(validatedPayload.body);
		if (!submission.success) {
			fail('An error occurred while parsing registration submission:', submission.error);
			return res.status(400).send(submission.error);
		}

		try {
			const callbackResponse = await fetch(`${tValue.callback_url}/register`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(submission.data),
			});

			if (!callbackResponse.ok) {
				fail('Registration callback returned an unsuccessful response:', callbackResponse.status);
				return res.status(502).send('Registration callback failed');
			}
		} catch (callbackError) {
			fail('Could not send registration submission to callback:', callbackError);
			return res.status(502).send('Could not reach registration callback');
		}

		return res.status(200).send({ message: 'Registration submitted successfully' });
	}
});

export default route;
