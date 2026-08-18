// src/api/fitpartnerClient.ts
import { API_BASE_URL } from '../constants/config';

// If you have @fitpartner/shared in the app too, you can import
// ActivityType, FitnessLevel, etc. For now we'll keep these inline / loose.

export interface UserLocation {
    latitude: number;
    longitude: number;
    city?: string | null;
    country?: string | null;
}

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: string;
    fitnessLevel: string;
    interests: string[];
    discoveryRadiusKm: number;
    location?: UserLocation;
    profilePicture?: string | null;
    bio?: string | null;
    isVerified: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface AuthResponse {
    user: User;
    token: string;
}

export interface Activity {
    id: string;
    userId: string;
    type: string;
    title: string;
    notes?: string | null;
    startsAt: string;
    visibilityRadiusKm: number;
    durationMin: number;
    intensity?: string | null;
    createdAt: string;
    updatedAt: string;
    acceptedByUserId?: string | null;
    canceledAt?: string | null;
}

export interface PaginatedActivities {
    activities: Activity[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
}

export interface Message {
    id: string;
    activityId: string;
    senderId: string;
    recipientId: string;
    body: string;
    createdAt: string;
    readAt?: string | null;
}

export interface UnreadCountResponse {
    total: number;
    byActivity: Record<string, number>;
}

export interface Review {
    id: string;
    activityId: string;
    reviewerId: string;
    targetUserId: string;
    rating: number;
    comment?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ReviewsMeResponse {
    averageRating: number | null;
    receivedCount: number;
    breakdown: { rating: number; count: number }[];
    recentReceived: {
        id: string;
        rating: number;
        comment?: string | null;
        createdAt: string;
        reviewer: {
            id: string;
            firstName: string;
            lastName: string;
            profilePicture?: string | null;
        };
        activity: {
            id: string;
            title: string;
            startsAt: string;
        };
    }[];
}

export interface ApiErrorShape {
    error: string;
    // optional validation details if present
    details?: any;
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface FitpartnerClientOptions {
    baseUrl?: string; // default from env or localhost
}

/**
 * Tiny fetch wrapper with:
 * - base URL
 * - bearer token support
 * - consistent error handling
 */
export class FitpartnerClient {
    private baseUrl: string;
    private token: string | null = null;

    constructor(opts: FitpartnerClientOptions = {}) {
        this.baseUrl =
            opts.baseUrl ||
            API_BASE_URL ||
            'http://localhost:3000/api';
    }

    setToken(token: string | null) {
        this.token = token;
    }

    clearToken() {
        this.token = null;
    }

    // --- Internal HTTP helper ---

    private async request<T>(
        path: string,
        method: HttpMethod,
        body?: unknown,
        opts?: { auth?: boolean }
    ): Promise<T> {
        const url =
            path.startsWith('http') || path.startsWith('/')
                ? path
                : `${this.baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };

        if (opts?.auth) {
            if (!this.token) {
                throw new Error('Not authenticated');
            }
            headers.Authorization = `Bearer ${this.token}`;
        }

        const res = await fetch(url, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });

        // No content
        if (res.status === 204) {
            return {} as T;
        }

        let data: any = null;
        const text = await res.text();
        if (text) {
            try {
                data = JSON.parse(text);
            } catch {
                // non-JSON fallback
                data = text;
            }
        }

        if (!res.ok) {
            const apiErr: ApiErrorShape =
                data && typeof data === 'object' && 'error' in data
                    ? data
                    : { error: `Request failed with status ${res.status}` };
            const err = new Error(apiErr.error) as Error & { details?: any; status?: number };
            err.details = apiErr.details;
            err.status = res.status;
            throw err;
        }

        return data as T;
    }

    // ========== AUTH ==========

    async register(input: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
        dateOfBirth: string; // ISO date
        gender: string;
    }): Promise<AuthResponse> {
        const res = await this.request<AuthResponse>('/auth/register', 'POST', input);
        this.setToken(res.token);
        return res;
    }

    async login(input: {
        email: string;
        password: string;
    }): Promise<AuthResponse> {
        const res = await this.request<AuthResponse>('/auth/login', 'POST', input);
        this.setToken(res.token);
        return res;
    }

    async me(): Promise<{ user: User }> {
        return this.request<{ user: User }>('/auth/me', 'GET', undefined, {
            auth: true,
        });
    }

    async verifyEmail(token: string): Promise<{ ok: boolean; userId: string }> {
        return this.request<{ ok: boolean; userId: string }>(
            '/auth/verify',
            'POST',
            { token }
        );
    }

    async resendVerification(): Promise<{ ok: boolean }> {
        return this.request<{ ok: boolean }>(
            '/auth/verify/resend',
            'POST',
            {},
            { auth: true }
        );
    }

    // ========== USER PROFILE ==========

    async updateMe(input: {
        firstName?: string;
        lastName?: string;
        fitnessLevel?: string;
        interests?: string[];
        bio?: string;
        profilePicture?: string | null;
        location?: {
            latitude: number;
            longitude: number;
            city?: string;
            country?: string;
        };
    }): Promise<{ user: User }> {
        return this.request<{ user: User }>(
            '/users/me',
            'PATCH',
            input,
            { auth: true }
        );
    }

    // ========== ACTIVITIES ==========

    async createActivity(input: {
        type: string;
        title: string;
        notes?: string;
        startsAt: string; // ISO
        durationMin: number;
        intensity?: string;
    }): Promise<{ activity: Activity }> {
        return this.request<{ activity: Activity }>(
            '/activities',
            'POST',
            input,
            { auth: true }
        );
    }

    async listActivities(params?: {
        page?: number;
        pageSize?: number;
        type?: string;
        include?: 'all';
        mine?: boolean;
        ownerId?: string;
        accepted?: boolean;
        from?: string;
        to?: string;
        near?: string; // "lat,lng"
        radiusKm?: number;
    }): Promise<PaginatedActivities> {
        const search = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                if (
                    v !== undefined &&
                    v !== null &&
                    v !== '' &&
                    !(typeof v === 'boolean' && v === false)
                ) {
                    search.append(k, String(v));
                }
            });
        }
        const qs = search.toString();
        const path = qs ? `/activities?${qs}` : '/activities';
        return this.request<PaginatedActivities>(
            path,
            'GET',
            undefined,
            { auth: true }
        );
    }

    async getMyUpcoming(): Promise<{
        created: Activity[];
        joined: Activity[];
    }> {
        return this.request<{ created: Activity[]; joined: Activity[] }>(
            '/activities/me/upcoming',
            'GET',
            undefined,
            { auth: true }
        );
    }

    async acceptActivity(activityId: string): Promise<{ activity: Activity }> {
        return this.request<{ activity: Activity }>(
            `/activities/${activityId}/accept`,
            'POST',
            {},
            { auth: true }
        );
    }

    async unacceptActivity(activityId: string): Promise<{ activity: Activity }> {
        return this.request<{ activity: Activity }>(
            `/activities/${activityId}/unaccept`,
            'POST',
            {},
            { auth: true }
        );
    }

    async cancelActivity(activityId: string): Promise<void> {
        await this.request<{}>(
            `/activities/${activityId}/cancel`,
            'POST',
            {},
            { auth: true }
        );
    }

    async deleteActivity(activityId: string): Promise<void> {
        await this.request<{}>(
            `/activities/${activityId}`,
            'DELETE',
            undefined,
            { auth: true }
        );
    }

    // ========== MATCHES (DISCOVERY) ==========

    async getSuggestions(params?: {
        radiusKm?: number;
    }): Promise<{ suggestions: Activity[] }> {
        const search = new URLSearchParams();
        if (params?.radiusKm) search.append('radiusKm', String(params.radiusKm));
        const qs = search.toString();
        const path = qs
            ? `/matches/suggestions?${qs}`
            : '/matches/suggestions';
        return this.request<{ suggestions: Activity[] }>(
            path,
            'GET',
            undefined,
            { auth: true }
        );
    }

    // ========== MESSAGES ==========

    async sendMessage(input: {
        activityId: string;
        body: string;
    }): Promise<{ message: Message }> {
        return this.request<{ message: Message }>(
            '/messages',
            'POST',
            input,
            { auth: true }
        );
    }

    async getMessages(activityId: string): Promise<{ messages: Message[] }> {
        return this.request<{ messages: Message[] }>(
            `/messages/${activityId}`,
            'GET',
            undefined,
            { auth: true }
        );
    }

    async getUnreadCounts(): Promise<UnreadCountResponse> {
        return this.request<UnreadCountResponse>(
            '/messages/unread/count',
            'GET',
            undefined,
            { auth: true }
        );
    }

    async markMessagesRead(activityId: string): Promise<{ updated: number }> {
        return this.request<{ updated: number }>(
            `/messages/${activityId}/read`,
            'POST',
            {},
            { auth: true }
        );
    }

    // ========== REVIEWS ==========

    async createOrUpdateReview(input: {
        activityId: string;
        rating: number; // 1-5
        comment?: string;
    }): Promise<{ review: Review }> {
        return this.request<{ review: Review }>(
            '/reviews',
            'POST',
            input,
            { auth: true }
        );
    }

    async getMyReviewsSummary(): Promise<ReviewsMeResponse> {
        return this.request<ReviewsMeResponse>(
            '/reviews/me',
            'GET',
            undefined,
            { auth: true }
        );
    }

    // ========== DEBUG (DEV ONLY; guard in app if needed) ==========

    async debugInfo(): Promise<any> {
        return this.request<any>(
            '/debug/info',
            'GET',
            undefined,
            { auth: true }
        );
    }

    async debugTimeTravelActivity(activityId: string, startsAt: string) {
        return this.request<{ activity: { id: string; startsAt: string } }>(
            `/debug/activities/${activityId}/time-travel`,
            'POST',
            { startsAt },
            { auth: true }
        );
    }
}

// Convenience singleton for app use:
export const api = new FitpartnerClient();
