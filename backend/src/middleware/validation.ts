// middleware/validation.ts:
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Gender } from '@fitpartner/shared';

export function validate(schema: z.ZodSchema) {
    return (req: Request, res: Response, next: NextFunction) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                error: 'Validation failed',
                details: result.error.flatten(),
            });
        }
        next();
    };
}

// ----- helpers -----
const strongPassword = z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/\d/, 'Password must include a number')
    .regex(/[^\w\s]/, 'Password must include a special character');

function isAtLeastAge(dateIso: string, minYears: number): boolean {
    const dob = new Date(dateIso);
    if (Number.isNaN(dob.getTime())) return false;
    const now = new Date();
    const minDob = new Date(
        now.getFullYear() - minYears,
        now.getMonth(),
        now.getDate()
    );
    return dob <= minDob;
}

// ----- schemas -----
export const registerSchema = z.object({
    email: z.string().email(),
    password: strongPassword,
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    dateOfBirth: z
        .string()
        .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid dateOfBirth')
        .refine((v) => isAtLeastAge(v, 18), 'You must be at least 18 years old'),
    gender: z.nativeEnum(Gender),
});

export const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});
