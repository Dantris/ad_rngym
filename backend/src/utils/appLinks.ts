function normalizeAppUrl(appUrl: string) {
    const trimmed = appUrl.trim();

    if (!trimmed) {
        return 'fitpartner://';
    }

    return trimmed;
}

function trimTrailingSlashes(value: string) {
    return value.replace(/\/+$/, '');
}

export function buildAppLink(
    baseAppUrl: string,
    route: 'verify-email' | 'reset-password',
    token: string,
) {
    const appUrl = normalizeAppUrl(baseAppUrl);

    if (/^[a-z][a-z0-9+.-]*:\/\/$/i.test(appUrl)) {
        return `${appUrl}${route}?token=${encodeURIComponent(token)}`;
    }

    return `${trimTrailingSlashes(appUrl)}/${route}?token=${encodeURIComponent(
        token,
    )}`;
}
