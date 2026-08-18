// src/docs/swagger.ts
import type { OpenAPIV3 } from 'openapi-types';

const swaggerDoc: OpenAPIV3.Document = {
    openapi: '3.0.3',
    info: {
        title: 'FitPartner API',
        version: '1.0.0',
        description:
            'Backend API for FitPartner: auth, profiles, activities, matching, messages, reviews.',
    },
    servers: [
        {
            url: 'http://localhost:3000',
            description: 'Local dev',
        },
    ],
    components: {
        securitySchemes: {
            BearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
            },
        },
        schemas: {
            ErrorResponse: {
                type: 'object',
                properties: {
                    error: { type: 'string' },
                },
                required: ['error'],
            },
            User: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    email: { type: 'string' },
                    firstName: { type: 'string' },
                    lastName: { type: 'string' },
                    dateOfBirth: { type: 'string', format: 'date-time' },
                    gender: { type: 'string' },
                    fitnessLevel: { type: 'string' },
                    interests: { type: 'array', items: {} },
                    location: {
                        type: 'object',
                        properties: {
                            latitude: { type: 'number' },
                            longitude: { type: 'number' },
                            city: { type: 'string', nullable: true },
                            country: { type: 'string', nullable: true },
                        },
                        required: ['latitude', 'longitude'],
                    },
                    profilePicture: { type: 'string', nullable: true },
                    bio: { type: 'string', nullable: true },
                    isVerified: { type: 'boolean' },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
                required: [
                    'id',
                    'email',
                    'firstName',
                    'lastName',
                    'dateOfBirth',
                    'gender',
                    'fitnessLevel',
                    'interests',
                    'location',
                    'isVerified',
                    'createdAt',
                    'updatedAt',
                ],
            },
            Activity: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    userId: { type: 'string', format: 'uuid' },
                    type: { type: 'string' },
                    title: { type: 'string' },
                    notes: { type: 'string', nullable: true },
                    startsAt: { type: 'string', format: 'date-time' },
                    durationMin: { type: 'integer' },
                    intensity: { type: 'string', nullable: true },
                    acceptedByUserId: { type: 'string', format: 'uuid', nullable: true },
                    canceledAt: { type: 'string', format: 'date-time', nullable: true },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
                required: [
                    'id',
                    'userId',
                    'type',
                    'title',
                    'startsAt',
                    'durationMin',
                    'createdAt',
                    'updatedAt',
                ],
            },
            Message: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    activityId: { type: 'string' },
                    senderId: { type: 'string' },
                    recipientId: { type: 'string' },
                    body: { type: 'string' },
                    createdAt: { type: 'string', format: 'date-time' },
                    readAt: { type: 'string', format: 'date-time', nullable: true },
                },
                required: [
                    'id',
                    'activityId',
                    'senderId',
                    'recipientId',
                    'body',
                    'createdAt',
                ],
            },
            Review: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    activityId: { type: 'string' },
                    reviewerId: { type: 'string' },
                    targetUserId: { type: 'string' },
                    rating: { type: 'integer', minimum: 1, maximum: 5 },
                    comment: { type: 'string', nullable: true },
                    createdAt: { type: 'string', format: 'date-time' },
                    updatedAt: { type: 'string', format: 'date-time' },
                },
                required: [
                    'id',
                    'activityId',
                    'reviewerId',
                    'targetUserId',
                    'rating',
                    'createdAt',
                    'updatedAt',
                ],
            },
        },
    },
    security: [],
    paths: {
        '/api/health': {
            get: {
                tags: ['System'],
                summary: 'Health check',
                responses: {
                    200: {
                        description: 'Service is up',
                    },
                },
            },
        },

        /* ---------- Auth ---------- */

        '/api/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Register a new user',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: [
                                    'email',
                                    'password',
                                    'firstName',
                                    'lastName',
                                    'dateOfBirth',
                                    'gender',
                                ],
                                properties: {
                                    email: { type: 'string' },
                                    password: { type: 'string' },
                                    firstName: { type: 'string' },
                                    lastName: { type: 'string' },
                                    dateOfBirth: { type: 'string' },
                                    gender: { type: 'string' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    201: {
                        description: 'Registered',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        user: { $ref: '#/components/schemas/User' },
                                        token: { type: 'string' },
                                    },
                                    required: ['user', 'token'],
                                },
                            },
                        },
                    },
                    400: { description: 'Validation / exists', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
                    500: { description: 'Server error' },
                },
            },
        },

        '/api/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Login',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email', 'password'],
                                properties: {
                                    email: { type: 'string' },
                                    password: { type: 'string' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Logged in',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        user: { $ref: '#/components/schemas/User' },
                                        token: { type: 'string' },
                                    },
                                    required: ['user', 'token'],
                                },
                            },
                        },
                    },
                    401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
                },
            },
        },

        '/api/auth/me': {
            get: {
                tags: ['Auth'],
                summary: 'Get current user profile',
                security: [{ BearerAuth: [] }],
                responses: {
                    200: {
                        description: 'Current user',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { user: { $ref: '#/components/schemas/User' } },
                                    required: ['user'],
                                },
                            },
                        },
                    },
                    401: { description: 'Unauthorized' },
                },
            },
        },

        '/api/auth/verify': {
            post: {
                tags: ['Auth'],
                summary: 'Verify email via token',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['token'],
                                properties: { token: { type: 'string' } },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Verified',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        ok: { type: 'boolean' },
                                        userId: { type: 'string' },
                                    },
                                    required: ['ok', 'userId'],
                                },
                            },
                        },
                    },
                    400: { description: 'Invalid token', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
                },
            },
        },

        '/api/auth/verify/resend': {
            post: {
                tags: ['Auth'],
                summary: 'Resend verification email',
                security: [{ BearerAuth: [] }],
                responses: {
                    200: {
                        description: 'Resent',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { ok: { type: 'boolean' } },
                                    required: ['ok'],
                                },
                            },
                        },
                    },
                    400: { description: 'Already verified / bad state' },
                    401: { description: 'Unauthorized' },
                },
            },
        },

        /* ---------- Users ---------- */

        '/api/users/me': {
            patch: {
                tags: ['Users'],
                summary: 'Update current user profile & location',
                security: [{ BearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    firstName: { type: 'string' },
                                    lastName: { type: 'string' },
                                    fitnessLevel: { type: 'string' },
                                    interests: { type: 'array', items: {} },
                                    bio: { type: 'string' },
                                    profilePicture: { type: 'string' },
                                    location: {
                                        type: 'object',
                                        properties: {
                                            latitude: { type: 'number' },
                                            longitude: { type: 'number' },
                                            city: { type: 'string' },
                                            country: { type: 'string' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: 'Updated user',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { user: { $ref: '#/components/schemas/User' } },
                                    required: ['user'],
                                },
                            },
                        },
                    },
                    401: { description: 'Unauthorized' },
                },
            },
        },

        /* ---------- Activities ---------- */

        '/api/activities': {
            get: {
                tags: ['Activities'],
                summary: 'List activities (feed / mine / filters)',
                security: [{ BearerAuth: [] }],
                parameters: [
                    { name: 'page', in: 'query', schema: { type: 'integer' } },
                    { name: 'pageSize', in: 'query', schema: { type: 'integer' } },
                    { name: 'type', in: 'query', schema: { type: 'string' } },
                    { name: 'include', in: 'query', schema: { type: 'string', enum: ['all'] } },
                    { name: 'mine', in: 'query', schema: { type: 'boolean' } },
                    { name: 'ownerId', in: 'query', schema: { type: 'string' } },
                    { name: 'accepted', in: 'query', schema: { type: 'boolean' } },
                    { name: 'near', in: 'query', schema: { type: 'string' } },
                    { name: 'radiusKm', in: 'query', schema: { type: 'number' } },
                ],
                responses: {
                    200: {
                        description: 'Paged activities',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        activities: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Activity' },
                                        },
                                        page: { type: 'integer' },
                                        pageSize: { type: 'integer' },
                                        total: { type: 'integer' },
                                        totalPages: { type: 'integer' },
                                    },
                                },
                            },
                        },
                    },
                },
            },
            post: {
                tags: ['Activities'],
                summary: 'Create activity',
                security: [{ BearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: [
                                    'type',
                                    'title',
                                    'startsAt',
                                    'durationMin',
                                ],
                                properties: {
                                    type: { type: 'string' },
                                    title: { type: 'string' },
                                    notes: { type: 'string' },
                                    startsAt: { type: 'string' },
                                    durationMin: { type: 'integer' },
                                    intensity: { type: 'string' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    201: {
                        description: 'Created',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        activity: { $ref: '#/components/schemas/Activity' },
                                    },
                                    required: ['activity'],
                                },
                            },
                        },
                    },
                    401: { description: 'Unauthorized' },
                },
            },
        },

        '/api/activities/{id}/accept': {
            post: {
                tags: ['Activities'],
                summary: 'Accept (join) an activity',
                security: [{ BearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                    200: {
                        description: 'Accepted',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        activity: { $ref: '#/components/schemas/Activity' },
                                    },
                                    required: ['activity'],
                                },
                            },
                        },
                    },
                    400: { description: 'Errors / conflict' },
                },
            },
        },

        '/api/activities/{id}/cancel': {
            post: {
                tags: ['Activities'],
                summary: 'Cancel an activity (owner only)',
                security: [{ BearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
                ],
                responses: {
                    204: { description: 'Canceled' },
                },
            },
        },

        /* ---------- Messages ---------- */

        '/api/messages': {
            post: {
                tags: ['Messages'],
                summary: 'Send message in an activity chat',
                security: [{ BearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['activityId', 'body'],
                                properties: {
                                    activityId: { type: 'string' },
                                    body: { type: 'string' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    201: {
                        description: 'Created',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { $ref: '#/components/schemas/Message' },
                                    },
                                    required: ['message'],
                                },
                            },
                        },
                    },
                },
            },
        },

        '/api/messages/unread/count': {
            get: {
                tags: ['Messages'],
                summary: 'Unread counts for current user',
                security: [{ BearerAuth: [] }],
                responses: {
                    200: {
                        description: 'Unread counts',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        total: { type: 'integer' },
                                        byActivity: {
                                            type: 'object',
                                            additionalProperties: { type: 'integer' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },

        '/api/messages/{activityId}': {
            get: {
                tags: ['Messages'],
                summary: 'Get messages for an activity',
                security: [{ BearerAuth: [] }],
                parameters: [
                    {
                        name: 'activityId',
                        in: 'path',
                        required: true,
                        schema: { type: 'string' },
                    },
                ],
                responses: {
                    200: {
                        description: 'Messages',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        messages: {
                                            type: 'array',
                                            items: { $ref: '#/components/schemas/Message' },
                                        },
                                    },
                                    required: ['messages'],
                                },
                            },
                        },
                    },
                },
            },
        },

        '/api/messages/{activityId}/read': {
            post: {
                tags: ['Messages'],
                summary: 'Mark messages in an activity as read',
                security: [{ BearerAuth: [] }],
                parameters: [
                    {
                        name: 'activityId',
                        in: 'path',
                        required: true,
                        schema: { type: 'string' },
                    },
                ],
                responses: {
                    200: {
                        description: 'Marked read',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { updated: { type: 'integer' } },
                                    required: ['updated'],
                                },
                            },
                        },
                    },
                },
            },
        },

        /* ---------- Matches ---------- */

        '/api/matches/suggestions': {
            get: {
                tags: ['Matches'],
                summary: 'Get suggested nearby open activities',
                security: [{ BearerAuth: [] }],
                parameters: [
                    { name: 'radiusKm', in: 'query', schema: { type: 'number' } },
                ],
                responses: {
                    200: {
                        description: 'Suggestions plus discovery state context',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        suggestions: {
                                            type: 'array',
                                            items: {
                                                type: 'object',
                                                properties: {
                                                    activityId: { type: 'string', format: 'uuid' },
                                                    title: { type: 'string' },
                                                    type: { type: 'string' },
                                                    notes: { type: 'string', nullable: true },
                                                    startsAt: {
                                                        type: 'string',
                                                        format: 'date-time',
                                                    },
                                                    isFlexibleSchedule: {
                                                        type: 'boolean',
                                                    },
                                                    durationMin: { type: 'integer' },
                                                    intensity: {
                                                        type: 'string',
                                                        nullable: true,
                                                    },
                                                    distanceKm: { type: 'number' },
                                                    locationLabel: {
                                                        type: 'string',
                                                    },
                                                    creator: {
                                                        type: 'object',
                                                        properties: {
                                                            id: {
                                                                type: 'string',
                                                                format: 'uuid',
                                                            },
                                                            firstName: {
                                                                type: 'string',
                                                            },
                                                            lastName: {
                                                                type: 'string',
                                                            },
                                                            age: { type: 'integer' },
                                                            fitnessLevel: {
                                                                type: 'string',
                                                            },
                                                            bio: {
                                                                type: 'string',
                                                                nullable: true,
                                                            },
                                                            profilePicture: {
                                                                type: 'string',
                                                                nullable: true,
                                                            },
                                                            city: {
                                                                type: 'string',
                                                                nullable: true,
                                                            },
                                                            country: {
                                                                type: 'string',
                                                                nullable: true,
                                                            },
                                                        },
                                                        required: [
                                                            'id',
                                                            'firstName',
                                                            'lastName',
                                                            'age',
                                                            'fitnessLevel',
                                                        ],
                                                    },
                                                },
                                                required: [
                                                    'activityId',
                                                    'title',
                                                    'type',
                                                    'startsAt',
                                                    'isFlexibleSchedule',
                                                    'durationMin',
                                                    'distanceKm',
                                                    'locationLabel',
                                                    'creator',
                                                ],
                                            },
                                        },
                                        context: {
                                            type: 'object',
                                            properties: {
                                                state: {
                                                    type: 'string',
                                                    enum: [
                                                        'ready',
                                                        'needs_location',
                                                        'needs_verification',
                                                        'empty',
                                                    ],
                                                },
                                                requestedRadiusKm: {
                                                    type: 'number',
                                                },
                                                usedRadiusKm: {
                                                    type: 'number',
                                                },
                                                searchExpanded: {
                                                    type: 'boolean',
                                                },
                                                totalSuggestions: {
                                                    type: 'integer',
                                                },
                                                headline: { type: 'string' },
                                                message: { type: 'string' },
                                                action: {
                                                    type: 'string',
                                                    enum: [
                                                        'none',
                                                        'refresh',
                                                        'open_profile',
                                                        'clear_filters',
                                                    ],
                                                },
                                                nearestSuggestionDistanceKm: {
                                                    type: 'number',
                                                },
                                            },
                                            required: [
                                                'state',
                                                'requestedRadiusKm',
                                                'usedRadiusKm',
                                                'searchExpanded',
                                                'totalSuggestions',
                                                'headline',
                                                'message',
                                                'action',
                                            ],
                                        },
                                    },
                                    required: ['suggestions', 'context'],
                                },
                            },
                        },
                    },
                },
            },
        },

        /* ---------- Reviews ---------- */

        '/api/reviews': {
            post: {
                tags: ['Reviews'],
                summary: 'Create or update a review for a matched activity partner',
                security: [{ BearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['activityId', 'rating'],
                                properties: {
                                    activityId: { type: 'string' },
                                    rating: { type: 'integer', minimum: 1, maximum: 5 },
                                    comment: { type: 'string' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    201: {
                        description: 'Created/updated',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: { review: { $ref: '#/components/schemas/Review' } },
                                    required: ['review'],
                                },
                            },
                        },
                    },
                    400: { description: 'Validation error' },
                    403: { description: 'Not allowed' },
                    409: { description: 'Invalid activity state' },
                },
            },
        },

        '/api/reviews/me': {
            get: {
                tags: ['Reviews'],
                summary: 'Get rating stats + recent reviews about me',
                security: [{ BearerAuth: [] }],
                responses: {
                    200: {
                        description: 'Stats',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        averageRating: { type: 'number', nullable: true },
                                        receivedCount: { type: 'integer' },
                                        breakdown: {
                                            type: 'array',
                                            items: {
                                                type: 'object',
                                                properties: {
                                                    rating: { type: 'integer' },
                                                    count: { type: 'integer' },
                                                },
                                            },
                                        },
                                        recentReceived: { type: 'array', items: {} },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
    },
};

export const swaggerSpec = swaggerDoc;
