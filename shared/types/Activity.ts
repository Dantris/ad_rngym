export enum ActivityType {
    GYM = 'GYM',
    RUNNING = 'RUNNING',
    CYCLING = 'CYCLING',
    YOGA = 'YOGA',
    HIKING = 'HIKING',
    SWIMMING = 'SWIMMING',
    WALKING = 'WALKING',
    TENNIS = 'TENNIS',
    BASKETBALL = 'BASKETBALL',
    FOOTBALL = 'FOOTBALL',
    CLIMBING = 'CLIMBING',
    OTHER = 'OTHER'
}

export enum ActivityStatus {
    UPCOMING = 'UPCOMING',
    IN_PROGRESS = 'IN_PROGRESS',
    COMPLETED = 'COMPLETED',
    CANCELLED = 'CANCELLED'
}

export enum ActivityInterestStatus {
    PENDING = 'PENDING',
    ACCEPTED = 'ACCEPTED',
    DECLINED = 'DECLINED',
    WAITLISTED = 'WAITLISTED',
    CANCELED = 'CANCELED'
}

export interface Activity {
    id: string;
    creatorId: string;
    title: string;
    description: string;
    type: ActivityType;
    location: {
        latitude: number;
        longitude: number;
        address: string;
    };
    dateTime: Date;
    duration: number;
    maxParticipants: number;
    currentParticipants: number;
    participantIds: string[];
    status: ActivityStatus;
    fitnessLevel: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface ActivityInterest {
    id: string;
    activityId: string;
    userId: string;
    message?: string | null;
    status: ActivityInterestStatus;
    decidedAt?: Date | null;
    decidedByUserId?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateActivityRequest {
    title: string;
    description: string;
    type: ActivityType;
    location: {
        latitude: number;
        longitude: number;
        address: string;
    };
    dateTime: string;
    duration: number;
    maxParticipants: number;
    fitnessLevel: string;
}

export interface ActivityWithCreator extends Activity {
    creator: {
        id: string;
        firstName: string;
        lastName: string;
        profilePicture?: string;
        rating?: number;
    };
}
