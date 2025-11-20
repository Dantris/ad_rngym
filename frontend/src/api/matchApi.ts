// frontend/src/api/matchApi.ts
import { api } from './client';

export type MatchSuggestion = {
    id: number;
    name: string;
    age?: number;
    bio?: string;
    location?: string;
    avatarUrl?: string;
    mainActivity?: string;
    distance?: string;
    followers?: number;
    posts?: number;
    following?: number;
};

export async function getMatchSuggestions(): Promise<MatchSuggestion[]> {
    // baseURL = http://.../api, so just "/matches/suggestions"
    const res = await api.get<MatchSuggestion[]>('/matches/suggestions');
    return res.data;
}
