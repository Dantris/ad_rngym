export enum FitnessLevel {
    BEGINNER = "BEGINNER",
    INTERMEDIATE = "INTERMEDIATE",
    ADVANCED = "ADVANCED",
    PROFESSIONAL = "PROFESSIONAL"
}

export enum Gender {
    MALE = "MALE",
    FEMALE = "FEMALE",
    OTHER = "OTHER",
    PREFER_NOT_TO_SAY = "PREFER_NOT_TO_SAY"
}

export interface Location {
    latitude: number;
    longitude: number;
    address?: string;
    city?: string;
    country?: string;
}

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    dateOfBirth: Date;
    gender: Gender;
    profilePicture?: string;
    profilePictures?: string[];
    bio?: string;
    fitnessLevel: FitnessLevel;
    interests: string[]; // Activity types they are interested in
    discoveryRadiusKm: number;
    location: Location;
    isVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface UserProfile extends Omit<User, "email"> {
    // Public profile (no email exposted)
    distance?: number; // Distance from current user
    rating?: number; // Average rating
    totalActivities: number;
}

// For registration
export interface CreateUserRequest {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    gender: Gender;
}

// For login
export interface LoginRequest {
    email: string;
    password: string;
}

// Auth response
export interface AuthResponse {
    user: User;
    token: string;
}
