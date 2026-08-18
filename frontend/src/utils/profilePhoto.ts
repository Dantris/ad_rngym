import * as ImagePicker from 'expo-image-picker';

export async function pickProfilePhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
        throw new Error('Please allow photo library access to add a profile photo.');
    }

    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
    });

    if (result.canceled || !result.assets[0]) {
        return null;
    }

    const asset = result.assets[0];

    if (!asset.base64) {
        throw new Error('Could not read that image. Please try another photo.');
    }

    const mimeType = asset.mimeType || 'image/jpeg';
    return `data:${mimeType};base64,${asset.base64}`;
}

export function getInitials(name?: string | null) {
    if (!name) {
        return 'FP';
    }

    const parts = name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2);

    if (parts.length === 0) {
        return 'FP';
    }

    return parts.map((part) => part.charAt(0).toUpperCase()).join('');
}
