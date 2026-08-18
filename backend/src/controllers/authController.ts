// src/controllers/authController.ts
import type { Request, Response } from 'express';
import type { CreateUserRequest, LoginRequest } from '@fitpartner/shared';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { createUser, findUserByEmail, sanitizeUser } from '../models/User.js';
import { hashPassword, comparePassword } from '../utils/hashPassword.js';
import { generateToken } from '../utils/generateToken.js';
import { createAuthSession } from '../services/authSessions.js';

function isUniqueConstraintError(err: unknown): err is PrismaClientKnownRequestError {
    return err instanceof PrismaClientKnownRequestError && err.code === 'P2002';
}

export const register = async (req: Request, res: Response) => {
    try {
        const {
            email,
            password,
            firstName,
            lastName,
            dateOfBirth,
            gender,
        } = req.body as CreateUserRequest;

        // Check if user already exists
        const existing = await findUserByEmail(email);
        if (existing) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // Validate DOB
        const dob = new Date(dateOfBirth);
        if (Number.isNaN(dob.getTime())) {
            return res.status(400).json({ error: 'Invalid dateOfBirth' });
        }

        // Hash password
        const hashed = await hashPassword(password);

        // Create user
        const user = await createUser({
            email,
            password: hashed,
            firstName,
            lastName,
            dateOfBirth: dob,
            gender,
        });

        const token = generateToken(user.id, user.email);
        const { refreshToken } = await createAuthSession(user.id);

        // Expose full user to auth route so it can send verification email.
        // (routes/auth.ts wraps register and reads res.locals.user)
        (res as any).locals = (res as any).locals ?? {};
        (res as any).locals.user = user;

        return res.status(201).json({
            user: sanitizeUser(user),
            token,
            refreshToken,
        });
    } catch (err: unknown) {
        if (isUniqueConstraintError(err)) {
            return res.status(400).json({ error: 'Email already registered' });
        }
        console.error('Register error:', err);
        return res.status(500).json({ error: 'Registration failed' });
    }
};

export const login = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body as LoginRequest;

        const user = await findUserByEmail(email);
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const ok = await comparePassword(password, user.password);
        if (!ok) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = generateToken(user.id, user.email);
        const { refreshToken } = await createAuthSession(user.id);

        return res.json({
            user: sanitizeUser(user),
            token,
            refreshToken,
        });
    } catch (err: unknown) {
        console.error('Login error:', err);
        return res.status(500).json({ error: 'Login failed' });
    }
};
