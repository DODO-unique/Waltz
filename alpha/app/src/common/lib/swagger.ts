import swaggerUi from "swagger-ui-express";
import fs from "fs";
import YAML from "yaml";

export const swaggerDocument = YAML.parse(
    fs.readFileSync("./docs/openapi.yaml", "utf8")
);