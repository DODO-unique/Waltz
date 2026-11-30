import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { getSecret } from "../repository/database/operational.database.js";
import { fail, info } from "../../common/util/logger.js";
import { operationalRequestSchema } from "../schemas/core.validators.js";


/**
 * Creates an Express middleware that authenticates requests using an HS256 JWT.
 *
 * Reads the bearer token from the Authorization header and the client ID from
 * the request body, retrieves the client's secret, and verifies the token.
 * When verification succeeds, the verified payload replaces the request body.
 *
 * @returns An Express request handler that authenticates incoming requests.
 */
export const autethenticator = (): RequestHandler => {
    // This funciton verifies the jwt token and adds the jwt payload to request body.
    // Note that the request body is not validated.

    return async (req, res, next) => {
        info("Hello from authenticator middleware")
        if (typeof req.headers.authorization === "undefined") {
            return res.status(400).send("Waltz Authenticator middleware: No authorization header found.")
        }

        // leave the bearer behind, get the token
        const token = req.headers.authorization?.split(" ")[1]

        // we need the client id to fetch client secret to verify jwt
        // WE NEED THE CLIENT ID IN BODY TO SEARCH FOR THE SECRET AND GET IT FROM MY SERVICE.
        const { clientId } = req.body

        if (typeof clientId === "undefined") {
            fail("No clientId provided or incorrect field name given in the post body")
            fail("Aborting with 400 ...")
            return res.status(400).send("No clientID provided in the post body.")
        }

        if (typeof token === "undefined") {
            fail("No token provided. Aborting...")
            return res.status(400).send("No token found in the authorization provider")
        }

        // get client's secret. We will need it for verifying the jwt
        const secret: null | string = await getSecret(clientId)

        if (!secret) {
            fail("Client not found. Sending 404 and aborting...")
            return res.status(404).send("Client not found.")
        }
        try {
            let payload = jwt.verify(token, secret, { algorithms: ['HS256']})
            if (typeof payload === "string") payload = JSON.parse(payload);
            req.body = payload;
            const reqBody = operationalRequestSchema.safeParse(payload)
            
            if (!reqBody.success) {
                fail(reqBody.error)
                return res.status(400).send("Payload format is incorrect")
            } 
            req.body = reqBody.data;
            info("Leaving authenticator middleware")
            next();
        } catch (err) {
            fail("An error occured while trying to verify token using secret: ", err)
            fail("Aborting with Unauthorized...")
            return res.send(401).send("Client HMAC verification failed")
        }
    }
}