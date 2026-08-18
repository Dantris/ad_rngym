// utils/generateToken.js
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export interface TokenPayload {
    userId: string;
    email: string;
}

export const generateToken = (userId: string, email: string): string => {
    // Sign { userId, email } with 7-day expiry
    return jwt.sign({ userId, email } satisfies TokenPayload, config.jwtSecret, {
        expiresIn: '7d',
    });
};

export const verifyToken = (token: string): TokenPayload => {
    const decoded = jwt.verify(token, config.jwtSecret);
    if (typeof decoded !== 'object' || decoded === null) {
        throw new Error('Invalid token payload');
    }
    const maybe = decoded as Partial<TokenPayload>;
    if (!maybe.userId || !maybe.email) {
        throw new Error('Invalid token payload');
    }
    return { userId: maybe.userId, email: maybe.email };
};
