import { Router } from "express";
import rpcRoute from "./routes/rpc.routes.js";
import webRoute from "./routes/web.routes.js";

const core = Router();

core.use(rpcRoute);
core.use(webRoute);

export default core;