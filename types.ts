export enum ActivityType {
  FOOD = 'FOOD',
  SIGHTSEEING = 'SIGHTSEEING',
  TRAVEL = 'TRAVEL',
  RELAXATION = 'RELAXATION',
  ADVENTURE = 'ADVENTURE',
  LODGING = 'LODGING',
  EVENT = 'EVENT', // New type for real-time events
  CULTURE = 'CULTURE',
  HISTORY = 'HISTORY',
  MUSIC = 'MUSIC',
  SHOPPING = 'SHOPPING'
}

export interface Activity {
  id: string; // Unique ID for keying
  time: string;
  title: string;
  description: string;
  location: string;
  type: ActivityType;
  durationMinutes: number;
  costEstimate?: string;
  openingHours?: string;
  travelTimeEstimate?: string;
  
  // Fields for Robust Dynamic Updates
  status?: 'confirmed' | 'modified' | 'replaced' | 'canceled';
  changeReason?: string; // e.g. "Moved indoors due to rain"

  // Field for Image Generation
  imagePrompt?: string; // e.g. "A photorealistic view of Shibuya Crossing at night"

  // New field for expandable rich details
  extendedDetails?: {
    about: string;
    tips: string;
    highlights: string[];
  };
}

export interface DayPlan {
  dayNumber: number;
  date: string; // ISO string or relative "Day 1"
  theme: string;
  activities: Activity[];
}

export interface TripPlan {
  tripName: string;
  destination: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  summary: string;
  days: DayPlan[];
}

export interface UserPreferences {
  destination: string;
  durationDays: number;
  budget: 'budget' | 'moderate' | 'luxury';
  interests: string[];
  travelers: string; // e.g., "Solo", "Couple", "Family"
}

export interface InterruptionEvent {
  type: 'missed_transport' | 'late_arrival' | 'weather_issue' | 'changed_mind' | 'other';
  description: string;
}

export interface Source {
  title: string;
  uri: string;
}

export interface Review {
  author?: string;
  text: string;
  sourceUri?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestions?: Activity[];
  isPlanUpdate?: boolean;
  sources?: Source[]; 
  reviews?: Review[];
}

export interface BuddyResponse {
  textResponse: string;
  updatedTripPlan?: TripPlan;
  suggestedActivities?: Activity[];
  sources?: Source[];
  reviews?: Review[];
}