import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config/env.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
const extensionByMimeType: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
};

let supabaseClient: SupabaseClient | null = null;
let bucketEnsured = false;

function getSupabaseClient() {
    if (!config.supabaseUrl || !config.supabaseSecretKey) {
        throw new Error(
            'Supabase Storage is not configured. Add SUPABASE_URL and SUPABASE_SECRET_KEY to backend/.env.',
        );
    }

    if (!supabaseClient) {
        supabaseClient = createClient(
            config.supabaseUrl,
            config.supabaseSecretKey,
            {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                },
            },
        );
    }

    return supabaseClient;
}

async function ensureBucket() {
    if (bucketEnsured) {
        return;
    }

    const supabase = getSupabaseClient();
    const bucketName = config.supabaseStorageBucket;
    const { error } = await supabase.storage.createBucket(bucketName, {
        public: true,
        fileSizeLimit: `${MAX_IMAGE_BYTES}`,
        allowedMimeTypes,
    });

    if (error) {
        if (!error.message.toLowerCase().includes('already')) {
            throw new Error(`Could not prepare storage bucket: ${error.message}`);
        }

        const { error: updateError } = await supabase.storage.updateBucket(
            bucketName,
            {
                public: true,
                fileSizeLimit: `${MAX_IMAGE_BYTES}`,
                allowedMimeTypes,
            },
        );

        if (updateError) {
            throw new Error(
                `Could not update storage bucket settings: ${updateError.message}`,
            );
        }
    }

    bucketEnsured = true;
}

function parseDataUrl(dataUrl: string) {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
        throw new Error('Profile photo must be a valid image data URL.');
    }

    const mimeType = match[1];
    const encoded = match[2];

    if (!mimeType || !encoded) {
        throw new Error('Profile photo data is incomplete.');
    }

    if (!allowedMimeTypes.includes(mimeType)) {
        throw new Error('Use a JPG, PNG, or WEBP image for your profile photo.');
    }

    const buffer = Buffer.from(encoded, 'base64');
    if (!buffer.length) {
        throw new Error('Profile photo is empty.');
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
        throw new Error('Profile photo is too large. Please choose a smaller image.');
    }

    return {
        mimeType,
        buffer,
        extension: extensionByMimeType[mimeType] || 'jpg',
    };
}

function getStorageObjectPathFromUrl(url: string | null | undefined) {
    if (!url || !config.supabaseUrl) {
        return null;
    }

    try {
        const parsed = new URL(url);
        const expectedPrefix = `/storage/v1/object/public/${config.supabaseStorageBucket}/`;
        if (!parsed.pathname.startsWith(expectedPrefix)) {
            return null;
        }

        return decodeURIComponent(parsed.pathname.slice(expectedPrefix.length));
    } catch {
        return null;
    }
}

export async function deleteProfileImageFromUrl(url: string | null | undefined) {
    const path = getStorageObjectPathFromUrl(url);
    if (!path) {
        return;
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.storage
        .from(config.supabaseStorageBucket)
        .remove([path]);

    if (error) {
        console.warn('[STORAGE] Failed to delete old profile image:', error.message);
    }
}

export async function uploadProfileImage(options: {
    userId: string;
    imageData: string;
    previousUrl?: string | null;
}) {
    await ensureBucket();

    const { buffer, extension, mimeType } = parseDataUrl(options.imageData);
    const supabase = getSupabaseClient();
    const bucketName = config.supabaseStorageBucket;
    const objectPath = `${options.userId}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 10)}.${extension}`;

    const { error: uploadError } = await supabase.storage
        .from(bucketName)
        .upload(objectPath, buffer, {
            contentType: mimeType,
            upsert: false,
            cacheControl: '3600',
        });

    if (uploadError) {
        throw new Error(`Could not upload profile photo: ${uploadError.message}`);
    }

    const {
        data: { publicUrl },
    } = supabase.storage.from(bucketName).getPublicUrl(objectPath);

    if (options.previousUrl) {
        await deleteProfileImageFromUrl(options.previousUrl);
    }

    return {
        path: objectPath,
        publicUrl,
    };
}
