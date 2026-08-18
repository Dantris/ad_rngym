import { Router, type Response } from 'express';
import { z } from 'zod';
import { config } from '../config/env.js';
import { locationSearchLimiter } from '../middleware/rateLimit.js';

const router = Router();

const citySearchSchema = z.object({
    q: z.string().trim().min(2).max(80),
    country: z.string().trim().length(2).optional(),
});

const placeResolveSchema = z.object({
    placeId: z.string().trim().min(3).max(220),
});

type GoogleAutocompletePrediction = {
    placePrediction?: {
        placeId?: string;
        text?: { text?: string };
        structuredFormat?: {
            mainText?: { text?: string };
            secondaryText?: { text?: string };
        };
    };
};

type GoogleAddressComponent = {
    longText?: string;
    shortText?: string;
    types?: string[];
};

type LegacyAutocompletePrediction = {
    place_id?: string;
    description?: string;
    structured_formatting?: {
        main_text?: string;
        secondary_text?: string;
    };
};

type LegacyAddressComponent = {
    long_name?: string;
    short_name?: string;
    types?: string[];
};

function hasPlacesKey(res: Response) {
    if (config.googlePlacesApiKey) {
        return true;
    }

    res.status(503).json({
        error: 'Location search is not configured.',
        configured: false,
    });
    return false;
}

function getAddressPart(
    components: GoogleAddressComponent[] = [],
    type: string,
) {
    return components.find((component) => component.types?.includes(type));
}

function getLegacyAddressPart(
    components: LegacyAddressComponent[] = [],
    type: string,
) {
    return components.find((component) => component.types?.includes(type));
}

router.get('/cities', locationSearchLimiter, async (req, res) => {
    if (!config.googlePlacesApiKey) {
        return res.json({ configured: false, suggestions: [] });
    }

    const parsed = citySearchSchema.safeParse(req.query);
    if (!parsed.success) {
        return res.status(400).json({ error: 'Enter at least 2 characters.' });
    }

    const response = await fetch(
        'https://places.googleapis.com/v1/places:autocomplete',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': config.googlePlacesApiKey,
            },
            body: JSON.stringify({
                input: parsed.data.q,
                includedPrimaryTypes: ['(cities)'],
                ...(parsed.data.country
                    ? { includedRegionCodes: [parsed.data.country] }
                    : {}),
            }),
        },
    );
    const payload = await response.json() as {
        error?: { message?: string };
        suggestions?: GoogleAutocompletePrediction[];
    };

    const suggestions = response.ok ? (payload.suggestions ?? [])
        .map((prediction) => {
            const place = prediction.placePrediction;

            return {
                placeId: place?.placeId,
                description: place?.text?.text,
                mainText:
                    place?.structuredFormat?.mainText?.text ??
                    place?.text?.text,
                secondaryText: place?.structuredFormat?.secondaryText?.text,
            };
        })
        .filter((suggestion) => suggestion.placeId && suggestion.mainText)
        .slice(0, 8) : [];

    if (suggestions.length > 0) {
        return res.json({ suggestions, source: 'places-new' });
    }

    const legacyParams = new URLSearchParams({
        input: parsed.data.q,
        types: '(cities)',
        key: config.googlePlacesApiKey,
    });

    if (parsed.data.country) {
        legacyParams.set('components', `country:${parsed.data.country.toLowerCase()}`);
    }

    const legacyResponse = await fetch(
        `https://maps.googleapis.com/maps/api/place/autocomplete/json?${legacyParams.toString()}`,
    );
    const legacyPayload = await legacyResponse.json() as {
        status?: string;
        error_message?: string;
        predictions?: LegacyAutocompletePrediction[];
    };

    if (
        !legacyResponse.ok ||
        (legacyPayload.status &&
            legacyPayload.status !== 'OK' &&
            legacyPayload.status !== 'ZERO_RESULTS')
    ) {
        return res.status(502).json({
            error:
                legacyPayload.error_message ||
                payload.error?.message ||
                'Location search failed.',
        });
    }

    const legacySuggestions = (legacyPayload.predictions ?? [])
        .map((prediction) => ({
            placeId: prediction.place_id,
            description: prediction.description,
            mainText:
                prediction.structured_formatting?.main_text ??
                prediction.description,
            secondaryText: prediction.structured_formatting?.secondary_text,
        }))
        .filter((suggestion) => suggestion.placeId && suggestion.mainText)
        .slice(0, 8);

    res.json({ suggestions: legacySuggestions, source: 'places-legacy' });
});

router.get('/place', locationSearchLimiter, async (req, res) => {
    if (!hasPlacesKey(res)) return;

    const parsed = placeResolveSchema.safeParse(req.query);
    if (!parsed.success) {
        return res.status(400).json({ error: 'Choose a valid city.' });
    }

    const response = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(parsed.data.placeId)}`,
        {
            headers: {
                'X-Goog-Api-Key': config.googlePlacesApiKey,
                'X-Goog-FieldMask':
                    'id,displayName,formattedAddress,location,addressComponents',
            },
        },
    );
    const payload = await response.json() as {
        error?: { message?: string };
        displayName?: { text?: string };
        formattedAddress?: string;
        addressComponents?: GoogleAddressComponent[];
        location?: {
            latitude?: number;
            longitude?: number;
        };
    };

    if (
        response.ok &&
        payload.location?.latitude != null &&
        payload.location?.longitude != null
    ) {
        const components = payload.addressComponents ?? [];
        const locality =
            getAddressPart(components, 'locality') ??
            getAddressPart(components, 'postal_town') ??
            getAddressPart(components, 'administrative_area_level_3') ??
            getAddressPart(components, 'administrative_area_level_2');
        const country = getAddressPart(components, 'country');
        const location = payload.location;

        return res.json({
            location: {
                latitude: location.latitude,
                longitude: location.longitude,
                address: payload.formattedAddress,
                city: locality?.longText ?? payload.displayName?.text,
                country: country?.longText,
                countryCode: country?.shortText,
                placeId: parsed.data.placeId,
            },
            source: 'places-new',
        });
    }

    const legacyParams = new URLSearchParams({
        place_id: parsed.data.placeId,
        fields: 'address_components,formatted_address,geometry,name',
        key: config.googlePlacesApiKey,
    });
    const legacyResponse = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?${legacyParams.toString()}`,
    );
    const legacyPayload = await legacyResponse.json() as {
        status?: string;
        error_message?: string;
        result?: {
            name?: string;
            formatted_address?: string;
            address_components?: LegacyAddressComponent[];
            geometry?: {
                location?: {
                    lat?: number;
                    lng?: number;
                };
            };
        };
    };

    if (
        !legacyResponse.ok ||
        legacyPayload.status !== 'OK' ||
        legacyPayload.result?.geometry?.location?.lat == null ||
        legacyPayload.result?.geometry?.location?.lng == null
    ) {
        return res.status(502).json({
            error:
                legacyPayload.error_message ||
                payload.error?.message ||
                'Could not resolve this city.',
        });
    }

    const components = legacyPayload.result.address_components ?? [];
    const locality =
        getLegacyAddressPart(components, 'locality') ??
        getLegacyAddressPart(components, 'postal_town') ??
        getLegacyAddressPart(components, 'administrative_area_level_3') ??
        getLegacyAddressPart(components, 'administrative_area_level_2');
    const country = getLegacyAddressPart(components, 'country');
    const location = legacyPayload.result.geometry.location;

    res.json({
        location: {
            latitude: location.lat,
            longitude: location.lng,
            address: legacyPayload.result.formatted_address,
            city: locality?.long_name ?? legacyPayload.result.name,
            country: country?.long_name,
            countryCode: country?.short_name,
            placeId: parsed.data.placeId,
        },
        source: 'places-legacy',
    });
});

export default router;
