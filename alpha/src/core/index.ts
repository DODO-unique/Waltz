import { Router } from "express";
import rpcRoute from "./routes/rpc.routes.js";
import webRoute from "./routes/web.routes.js";
import devRoute from "./routes/dev.routes.js";

const core = Router();

core.use("/core", rpcRoute);
core.use("/waltz", webRoute);
core.use("/dev", devRoute)

export default core;