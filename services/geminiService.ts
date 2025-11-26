import { GoogleGenAI, Type, Schema } from "@google/genai";
import { UserPreferences, TripPlan, InterruptionEvent, BuddyResponse, Activity, ChatMessage, Source, Review } from "../types";

const apiKey = process.env.API_KEY;

if (!apiKey) {
  console.error("API_KEY is missing from environment variables.");
}

const ai = new GoogleGenAI({ apiKey: apiKey || '' });

// --- Schemas (Used for initial generation only) ---

const activitySchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: "Unique random ID" },
    time: { type: Type.STRING, description: "e.g., '09:00 AM'" },
    title: { type: Type.STRING },
    description: { type: Type.STRING },
    location: { type: Type.STRING },
    type: { 
      type: Type.STRING, 
      enum: ['FOOD', 'SIGHTSEEING', 'TRAVEL', 'RELAXATION', 'ADVENTURE', 'LODGING', 'EVENT', 'CULTURE', 'HISTORY', 'MUSIC', 'SHOPPING'] 
    },
    durationMinutes: { type: Type.INTEGER },
    costEstimate: { type: Type.STRING, description: "e.g., '$20', 'Free'" },
    openingHours: { type: Type.STRING, description: "e.g., '9 AM - 5 PM'" },
    travelTimeEstimate: { type: Type.STRING, description: "e.g., '15 min walk'" },
    imagePrompt: { type: Type.STRING, description: "A short, descriptive prompt to generate a photorealistic image of this activity. e.g. 'Delicious sushi plate in Tokyo' or 'Eiffel tower at sunset'" }
  },
  required: ["id", "time", "title", "description", "location", "type", "durationMinutes", "imagePrompt"]
};

const dayPlanSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    dayNumber: { type: Type.INTEGER },
    date: { type: Type.STRING, description: "Display date or 'Day X'" },
    theme: { type: Type.STRING, description: "Theme for the day, e.g., 'Historical Dive'" },
    activities: {
      type: Type.ARRAY,
      items: activitySchema
    }
  },
  required: ["dayNumber", "date", "theme", "activities"]
};

const tripPlanSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    tripName: { type: Type.STRING, description: "A catchy name for the trip" },
    destination: { type: Type.STRING },
    coordinates: {
        type: Type.OBJECT,
        properties: {
            lat: { type: Type.NUMBER, description: "Latitude of the destination" },
            lng: { type: Type.NUMBER, description: "Longitude of the destination" }
        },
        required: ["lat", "lng"]
    },
    summary: { type: Type.STRING, description: "A brief enthusiastic summary of the trip" },
    days: {
      type: Type.ARRAY,
      items: dayPlanSchema
    }
  },
  required: ["tripName", "destination", "coordinates", "summary", "days"]
};

// --- Helper Functions ---

const extractJsonFromText = (text: string): any => {
  try {
    // Try finding JSON block
    const match = text.match(/```json\n([\s\S]*?)\n```/);
    if (match && match[1]) {
      return JSON.parse(match[1]);
    }
    // Fallback: try parsing the whole text
    return JSON.parse(text);
  } catch (e) {
    console.warn("Failed to parse JSON from response", e);
    return { textResponse: text }; // Fallback
  }
};

const extractSourcesAndReviews = (candidate: any): { sources: Source[], reviews: Review[] } => {
  const sources: Source[] = [];
  const reviews: Review[] = [];
  
  const chunks = candidate?.groundingMetadata?.groundingChunks;
  
  if (chunks && Array.isArray(chunks)) {
    chunks.forEach((chunk: any) => {
      // Extract Web/Map Source URI
      if (chunk.web?.uri) {
        sources.push({
          title: chunk.web.title || 'Google Maps',
          uri: chunk.web.uri
        });
      }
      
      // Extract Review Snippets from Maps grounding
      if (chunk.maps?.placeAnswerSources?.reviewSnippets) {
         chunk.maps.placeAnswerSources.reviewSnippets.forEach((snippet: any) => {
            if (snippet.content) {
                reviews.push({
                    text: snippet.content,
                    author: snippet.author || 'Google User',
                    sourceUri: snippet.sourceUri
                });
            }
         });
      }
    });
  }
  
  return { sources, reviews };
};

// --- Functions ---

export const generateInitialPlan = async (prefs: UserPreferences): Promise<TripPlan> => {
  const prompt = `
    Create a detailed ${prefs.durationDays}-day trip itinerary for ${prefs.destination}.
    Traveler type: ${prefs.travelers}.
    Budget: ${prefs.budget}.
    Interests: ${prefs.interests.join(", ")}.
    
    IMPORTANT: Provide the accurate Latitude and Longitude for ${prefs.destination} in the 'coordinates' field.
    The itinerary should be realistic, accounting for travel time between locations.
    Provide specific restaurant names and real places.
    
    FOR EACH ACTIVITY, provide a 'imagePrompt'. This should be a visual description of the place or activity suitable for generating a photo.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: tripPlanSchema,
        systemInstruction: "You are an expert world-class travel agent. You plan efficient, exciting, and realistic trips."
      }
    });
    
    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    return JSON.parse(text) as TripPlan;
  } catch (error) {
    console.error("Error generating plan:", error);
    throw error;
  }
};

export const updatePlanWithInterruption = async (currentPlan: TripPlan, interruption: InterruptionEvent): Promise<TripPlan> => {
    const response = await chatWithTravelBuddy(currentPlan, [], `I have a problem: ${interruption.description}`);
    if (response.updatedTripPlan) {
        return response.updatedTripPlan;
    }
    return currentPlan;
};

export const chatWithTravelBuddy = async (
  currentPlan: TripPlan, 
  history: ChatMessage[], 
  newMessage: string
): Promise<BuddyResponse> => {
  
  const conversationContext = history.map(msg => `${msg.role}: ${msg.text}`).join('\n');
  
  const prompt = `
    Current Trip Plan (JSON):
    ${JSON.stringify(currentPlan)}

    Conversation History:
    ${conversationContext}

    User New Message:
    "${newMessage}"

    SYSTEM IDENTITY:
    You are 'Atlas', a friendly, knowledgeable Travel Buddy AI.
    
    TOOLS & GROUNDING:
    - You have access to **Google Maps**. USE IT to verify opening hours, check real-time data, and find reviews.
    - If the user asks about WEATHER, use the Google Search tool (via groundings) to check the real forecast.
    - When mentioning a specific place, check for its rating or reviews using the Maps tool.
    - If suggesting a place, ensure it is open and real.

    INSTRUCTIONS:
    1. **Format**: You MUST output valid JSON wrapped in a markdown code block (\`\`\`json ... \`\`\`).
       Structure:
       {
         "textResponse": "string",
         "updatedTripPlan": object (optional),
         "suggestedActivities": array (optional)
       }
    2. **Disruptions & Weather**: 
       - If the user reports an issue (missed train, late) OR Bad Weather (rain/snow), generate an 'updatedTripPlan'.
       - For Rain: REPLACE outdoor activities with indoor alternatives (Museums, Malls, Cafes, Aquariums).
       - Mark changed activities with "status": "replaced" or "modified" and add a "changeReason".
    
    3. **Robustness (CRITICAL)**:
       - When updating the plan, **PRESERVE THE IDs** of activities that are largely unchanged (just time shifted).
       - Only generate NEW IDs for completely new activities.
       - Include 'imagePrompt' for ANY new activities.
       - This ensures the UI is stable.

    4. **Realism**: Do not schedule things when places are closed. Compress flexible activities (eating, walking) to recover time.

    Answer the user's request now.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }, { googleSearch: {} }], // Added googleSearch for weather
        systemInstruction: "You are Atlas. Always use Google Maps to verify real-world travel data. Preserve existing IDs when updating plans to keep state stable."
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");

    const jsonResponse = extractJsonFromText(text);
    const { sources, reviews } = extractSourcesAndReviews(response.candidates?.[0]);

    return {
        ...jsonResponse,
        sources,
        reviews
    };

  } catch (error) {
    console.error("Error talking to travel buddy:", error);
    throw error;
  }
};

export const enrichActivityDetails = async (activity: Activity, destination: string): Promise<Activity['extendedDetails']> => {
  const prompt = `
    Provide a mini-guide for the activity "${activity.title}" located in or near ${activity.location} (${destination}).
    
    Return ONLY a JSON object with this structure:
    {
      "about": "2-3 engaging sentences about the history, significance, or vibe of this place.",
      "tips": "Practical advice (e.g., best photo spot, what to order, best time to visit).",
      "highlights": ["Key highlight 1", "Key highlight 2", "Key highlight 3"]
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }], 
        systemInstruction: "You are a local guide expert. Return valid JSON."
      }
    });

    const text = response.text;
    if (!text) return undefined;
    
    return extractJsonFromText(text);
  } catch (error) {
    console.error("Error enriching activity:", error);
    return undefined;
  }
};