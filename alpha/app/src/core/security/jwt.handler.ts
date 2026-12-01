import type { authSubmission } from "../schemas/web.validator.js"
import jwt from "jsonwebtoken";

export function signJWT({
    data,
    secret
}: {
    data: any,
    secret: string
}) {

    const token = jwt.sign(
        data,
        secret,
        { algorithm: "HS256", expiresIn: "5m" }
    )

    return token;
}