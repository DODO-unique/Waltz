import type { RequestHandler } from "express";
import { z } from 'zod';
import {fail, info} from '../util/logger.js';

const typeValidator = (schema: z.ZodType): RequestHandler => {
    return (req, res, next) => {
        info("Initiated type validation")
       const result = schema.safeParse(req.body)
       if (!result.success) {
            fail(result.error)
            return res.status(400).send("Waltz type validator middleware: Incorrect request format")
       }
       req.body = result.data
       info("Exitted type validation")
       next()
   }
}

export default typeValidator;