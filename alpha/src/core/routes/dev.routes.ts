// add redis cleanup line. check the key, delete it if it exists, send a message back that it did not exist if it does not exist
// move other redis status checks here

import { Router } from "express";
import { isAlive, redisEntry } from "../repository/redis/api.redis.js";
import { info } from "../../common/util/logger.js";
import { deleteEntry } from "../repository/redis/core.redis.js";

const route = Router();

route.post("/redis/add/entry", async (req, res) => {
    info("Creating a redis entry. Query status/check to if it exists")
    await redisEntry({
        key: req.body.Id,
        value: req.body.value,
        expiry: req.body.expiry
    })
        res.status(201).send({ message: "Redis entry created" });
})

route.get("/redis/isAlive", async (req, res) => {
    const result = await isAlive(req.query.key as string)
    res.send(result ? "Alive" : "Dead")
})

route.get("/redis/delete", async (req, res) => {
    const result = await deleteEntry(req.query.key as string)
    res.send(result);
})

export default route;