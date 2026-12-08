import type { RequestHandler } from "express";
import type { formSubmission } from "../schemas/web.validator.js";
import { claimAuthAttempt } from "../repository/redis/api.redis.js";
import { info } from "../../common/util/logger.js";

export const rateLimiter = (): RequestHandler => {
    // IMPORTANT: Note that this function needs the body to be validated by authentication middleware

    return async (req, res, next) => {
        info("Hello from rate limiting middleware");
        const validatedPayload: formSubmission = req.body

        const attempt = await claimAuthAttempt(validatedPayload.tkey)
        if (attempt === null) {
            return res.status(404).send("Authentication transaction expired")
        }
        if (attempt > 3) {
            return res.status(429).send({
                message: "Authentication attempt limit reached",
                attemptsRemaining: 0
            })
        }

        req.body.attempt = attempt;
        next();
    }
}