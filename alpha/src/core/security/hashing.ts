import bcrypt from "bcryptjs"
import { fail } from "../../common/util/logger.js"
import type { Response } from "express"
import type { authRequestPassword } from "../schemas/web.validator.js"

export default async function passwordHasher(submittedData: string, storedPassword: authRequestPassword, res: Response): Promise<boolean | null> {
    const { salt: storedSalt, hash: storedPasswordHash } = storedPassword; 
    let passwordMatches: boolean
    try {
        const submittedPasswordHash = await bcrypt.hash(
            submittedData,
            storedSalt
        )
        passwordMatches = submittedPasswordHash === storedPasswordHash
    } catch (hashError) {
        fail("Could not verify authentication password hash:", hashError)
        res.status(500).send("Authentication could not be completed")
        return null;
    }

    return passwordMatches;
}