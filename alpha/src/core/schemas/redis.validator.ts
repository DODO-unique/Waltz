// import type { AuthContract, RegistrationContract } from "../../common/validators/contract.validator.js";
import { AuthContractSchema, RegistrationContractSchema} from "../../common/validators/contract.validator.js";
import { success, z } from "zod";

export const transactionBodySchema = z.object({
  rtype: z.enum(["auth", "register"]),
  contract: z.union([AuthContractSchema, RegistrationContractSchema]),
  schema: z.record(z.string(), z.custom<z.ZodType>()),
  callback_url: z.string(),
  clientId: z.uuid(),
  authReqData: z.record(z.string(), z.unknown()).nullable(),
});

export type transactionBody = z.infer<typeof transactionBodySchema>

export const authorizationCodeResult = z.object({
  success: z.boolean().describe("The success or failure of the process itself"),
  type: z.literal(["auth", "register"]),
  body: z.object({
    outcome: z.boolean().describe("If true, the authentication/registration was successful, if false, authentication failed, or registration was not carried out."),
    payload: z.object().nullable().describe("This is null for authentication")
  })
})


// populated when waltz get's a redirect request
export const authorizationRecordSchema = z.object({
  code: z.string().describe("Note that we are using the raw code here"),
  state: z.string(),
  codeChallenge: z.string(),
  codeChallengeMethod: z.literal(["S256"]),
  // expiresAt: z.number()
})

// populated after the authentication process.
export const authorizationCodeIndexSchema = z.object({
  codeChallenge: z.string().describe("inherited from authorization redis record"),
  codeChallengeMethod: z.literal(["S256", "S512"]).describe("inherited from authorization redis record"),
  authCodeResult: authorizationCodeResult
})


export type authorizationRecord = z.infer<typeof authorizationRecordSchema> 
export type authorizationCodeIndex = z.infer<typeof authorizationCodeIndexSchema> 