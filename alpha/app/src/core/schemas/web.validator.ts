import { z } from 'zod';

export const formSubmissionSchema = z.object({
    tkey: z.uuid(),
    body: z.record(z.string(), z.unknown())
})

export const preparedSubmissionSchema = formSubmissionSchema.extend({
    attempt: z.number()
})

export type preparedSubmission = z.infer<typeof preparedSubmissionSchema>

export type formSubmission = z.infer<typeof formSubmissionSchema>

export const RegistrationSubmissionSchema = z.object({
    username: z.string().min(1).optional(),
    fullname: z.string().min(1).optional(),
    age: z.coerce.number().int().min(0).optional(),
    address: z.string().min(1).optional(),
    password: z.string().min(1).optional(),
});

export const AuthSubmissionSchema = z.object({
    identifier: z.object({
        email: z.email().optional(),
        username: z.string().min(1).optional(),
    }).refine(value => value.email || value.username),
    password: z.string().min(1),
});


const AuthRequestPasswordSchema = z.object({
    hash: z.string().min(1),
    salt: z.string().min(1),  
})
export const AuthRequestDataSchema = z.object({
    identifier: z.object({
        email: z.email().optional(),
        username: z.string().min(1).optional(),
    }).refine(value => value.email || value.username),
    password: AuthRequestPasswordSchema
});

export type authSubmission = z.infer<typeof AuthSubmissionSchema>
export type authRequestData = z.infer<typeof AuthRequestDataSchema>
export type authRequestPassword = z.infer<typeof AuthRequestPasswordSchema>

export const authorizationQuerySchema = z.object({
    state: z.string().min(1),
    code_challenge: z.string().min(43).max(128),
    code_challenge_method: z.literal("S256")
});