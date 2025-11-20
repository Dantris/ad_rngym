// src/utils/password.ts
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

export const hashPassword = async (password: string): Promise<string> => {
    const salt = await new Promise<string>((resolve, reject) => {
        bcrypt.genSalt(SALT_ROUNDS, (err, s) => {
            if (err) return reject(err);
            if (!s) return reject(new Error('Salt not returned by bcrypt'));
            resolve(s);
        });
    });

    return await new Promise<string>((resolve, reject) => {
        bcrypt.hash(password, salt, (err, hash) => {
            if (err) return reject(err);
            if (!hash) return reject(new Error('Hash not returned by bcrypt'));
            resolve(hash);
        });
    });
};

export const comparePassword = async (
    password: string,
    hashedPassword: string
): Promise<boolean> => {
    return await new Promise<boolean>((resolve, reject) => {
        bcrypt.compare(password, hashedPassword, (err, same) => {
            if (err) return reject(err);
            if (typeof same !== 'boolean') {
                return reject(new Error('Compare result not returned by bcrypt'));
            }
            resolve(same);
        });
    });
};
