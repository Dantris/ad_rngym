type NameParts = {
    firstName?: string | null;
    lastName?: string | null;
};

export function formatPublicName(
    person?: NameParts | null,
    fallback = 'Partner',
) {
    const firstName = person?.firstName?.trim();
    const lastName = person?.lastName?.trim();

    if (!firstName && !lastName) {
        return fallback;
    }

    if (!firstName) {
        return lastName ? `${lastName.charAt(0).toUpperCase()}.` : fallback;
    }

    const lastInitial = lastName?.charAt(0).toUpperCase();
    return lastInitial ? `${firstName} ${lastInitial}.` : firstName;
}
