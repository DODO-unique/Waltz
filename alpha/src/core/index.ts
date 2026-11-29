import { Router } from "express";
import rpcRoute from "./routes/rpc.routes.js";
import webRoute from "./routes/web.routes.js";

const core = Router();

core.use("/core", rpcRoute);
core.use("/waltz", webRoute);

export default core;