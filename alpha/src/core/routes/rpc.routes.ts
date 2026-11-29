import { Router } from "express";
import { operationalRequestSchema } from "../schemas/core.validators.js";
import { autethenticator } from "../middleware/authentication.middleware.js";
import { info, fail, done } from "../../common/util/logger.js";
import { getClientContract } from "../repository/database/operational.database.js";
import { genAuthSchema, genRegistrationSchema } from "../schemas/generate.validator.js";
import { createTransaction, getJSONParsedValue, isAlive, redisEntry } from "../repository/redis/api.redis.js";
import process from "node:process";
// import { AuthContract } from "../validators/waltz.contract.validator.js";

const BASE_URL = process.env.BASE_URL

if (typeof BASE_URL === "undefined") {
    fail("Base URL is undefined")
}


const route = Router();

route.post("/redis/status", async (req, res) => {
    info("Creating a redis entry. Query status/check to if it exists")
    await redisEntry({
        Id: req.body.Id,
        value: req.body.value,
        expiry: req.body.expiry
    })
        res.status(201).send({ message: "Redis entry created" });
})

route.get("/redis/status/check", async (req, res) => {
    const result = await isAlive(req.query.key as string)
    res.send(result ? "Alive" : "Dead")
})

route.get("/status", (req, res) => {
    return res.status(200).send("Service is available.")
})

route.get("/request/fetch", async (req, res) => {
    const result = await getJSONParsedValue(req.query.tkey as string)
    return res.send({
        Tkey : req.query.tkey,
        Tvalue: result
    })
})

route.post("/request", autethenticator(), async (req, res) => {
    const reqBody = operationalRequestSchema.safeParse(req.body)

    if (!reqBody.success) {
        fail(reqBody.error)
        return res.status(400).send("Payload format is incorrect")
    } 
    done(reqBody.data)

    if (reqBody.data.reqType === "auth") {
        const contract = await getClientContract(reqBody.data.ID, "auth")
        if (!contract.success) {
            fail("The error:", contract.details)
            return res.status(400).send(contract.details)
        }
        info(contract.details)
        const contractSchema = genAuthSchema(contract.details)
        const parsedContract = contractSchema.safeParse(reqBody.data.reqBody)
        if (!parsedContract.success) {
            fail("An Error occured while parsing request body for contract schema. The error:", parsedContract.error)
            return res.status(400).send(parsedContract.error)
        }
        // we parsed up a auth contract. We must create configurations. These configurations would be stored in Redis schema

        // create a transaction
        const transactionId = crypto.randomUUID()
        const transactionURL = `${BASE_URL}/waltz/${transactionId}`
        
        const result = await createTransaction({
            tKey: transactionId,
            tValue: {
                rtype: "auth",
                contract: contract.details,
                schema: contractSchema.shape,
                callback_url: contract.callback_url,
                clientId: reqBody.data.ID.clientId,
                authReqData: parsedContract.data
            },
            expiry: 600 //10 minutes
        })

        if (result !== "OK") {
            fail("Error Occured while creating transaction entry. Aborting... ")
            return res.status(400).send("Could not create redis entry")
        }

        return res.status(200).send({
            transactionId: transactionId,
            transactionURL: transactionURL
        })
    }

    // if the block above runs, a response is returned, if not the loop falls to register by default.
    // feels wrong to me..?
    if (reqBody.data.reqType === "register") {
        const contract = await getClientContract(reqBody.data.ID, "register")
        if (!contract.success) {
            fail("The error:", contract.details)
            return res.status(400).send(contract.details)
        }
        info(contract.details)
        const contractSchema = genRegistrationSchema(contract.details)
        const parsedContract = contractSchema.safeParse(reqBody.data.reqBody)
        if (!parsedContract.success) {
            fail("An Error occured while parsing request body for contract schema. The error:", parsedContract.error)
            return res.status(400).send(parsedContract.error)
        }

        const transactionId = crypto.randomUUID()
        const transactionURL = `https://${BASE_URL}/waltz/${transactionId}`

        const result = await createTransaction({
            tKey: transactionId,
            tValue: {
                rtype: "register",
                contract: contract.details,
                schema: contractSchema.shape,
                callback_url: contract.callback_url
            },
            expiry: 600 //10 minutes
        })

        if (result !== "OK") {
            fail("Error Occured while creating transaction entry. Aborting... ")
            return res.status(400).send("Could not create redis entry")
        }

        return res.status(200).send({
            transactionId: transactionId,
            transactionURL: transactionURL
        })
    }
})
export default route;