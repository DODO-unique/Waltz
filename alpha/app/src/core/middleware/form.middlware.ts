// middleware for the form endpoint

import { fail, done } from '../../common/util/logger.js';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { isAlive } from '../repository/redis/api.redis.js';

export const idValidator = (): RequestHandler => {
	return async (req, res, next) => {
		done('Hit the ID endpoint');

		// this is the redirect URL
		const uuidValidationSchema = z.uuid();
		const parameterID = uuidValidationSchema.safeParse(req.params.id);

		if (!parameterID.success) {
			fail(`Request from ${req.originalUrl} hit /walts/:id route. Dropping request.`);
			return res.status(400).send('Request does not contain a valid ID, will be dropped');
		}

		req.body = parameterID.data;

		next();
	};
};

export const checkKey = (): RequestHandler => {
    return async (req, res, next) => {
        const tKey = req.body;
        const transactionStatus = await isAlive(tKey);
    
        if (!transactionStatus) {
            fail(`No such key. Dropping request for id ${tKey}`);
            return res.status(404).send('No such user');
        }

        next();
    }
}