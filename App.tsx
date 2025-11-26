import React, { useState } from 'react';
import { Onboarding } from './components/Onboarding';
import { PlanView } from './components/PlanView';
import { UserPreferences, TripPlan, ChatMessage } from './types';
import { generateInitialPlan, chatWithTravelBuddy } from './services/geminiService';
import { Sparkles, CheckCircle2 } from 'lucide-react';

function App() {
  const [tripPlan, setTripPlan] = useState<TripPlan | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showUpdateToast, setShowUpdateToast] = useState(false);
  
  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const handleGeneratePlan = async (prefs: UserPreferences) => {
    setIsLoading(true);
    setLoadingMessage("Analyzing destination data...");
    setError(null);
    try {
      setTimeout(() => setLoadingMessage("Curating local favorites..."), 1500);
      setTimeout(() => setLoadingMessage("Structuring daily timeline..."), 3000);
      
      const plan = await generateInitialPlan(prefs);
      setTripPlan(plan);
      
      // Initial Welcome Message from Travel Buddy
      const welcomeMsg: ChatMessage = {
        id: 'init-1',
        role: 'assistant',
        text: `Hi! I'm Atlas, your personal Travel Buddy for ${prefs.destination}. 🌍✈️\n\nI've crafted this itinerary based on your interests in ${prefs.interests.join(', ')}. \n\nTo make future recommendations even better, tell me about your travel style: are you a "plan every minute" person or do you prefer to "go with the flow"?`
      };
      setMessages([welcomeMsg]);

    } catch (err: any) {
      setError(err.message || "Failed to generate plan. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleChat = async (text: string) => {
    if (!tripPlan) return;
    
    // Optimistic user message
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: text
    };
    
    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    
    setIsLoading(true);
    setLoadingMessage("Checking live data..."); 
    
    try {
      const response = await chatWithTravelBuddy(tripPlan, newHistory, text);
      
      // Handle Plan Update
      if (response.updatedTripPlan) {
        setTripPlan(response.updatedTripPlan);
        setShowUpdateToast(true);
        setTimeout(() => setShowUpdateToast(false), 3000);
      }

      // Add Assistant Response
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: response.textResponse,
        suggestions: response.suggestedActivities || [],
        isPlanUpdate: !!response.updatedTripPlan,
        sources: response.sources,
        reviews: response.reviews
      };
      
      setMessages(prev => [...prev, assistantMsg]);

    } catch (err: any) {
      console.error(err);
      // Add error message to chat
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        text: "I'm having trouble connecting right now. Please try again."
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen text-slate-900 font-sans bg-gradient-to-br from-indigo-50 via-slate-50 to-emerald-50 relative">
      
      {/* Background Blobs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-200/30 rounded-full blur-[100px]"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-200/30 rounded-full blur-[100px]"></div>
      </div>

      <div className="relative z-10">
        {/* Error Toast */}
        {error && (
            <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg z-50 flex items-center gap-2 animate-in slide-in-from-top-4">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2 font-bold hover:text-red-100">✕</button>
            </div>
        )}

        {/* Success Toast */}
        {showUpdateToast && (
            <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-emerald-600 text-white px-6 py-3 rounded-full shadow-lg z-50 flex items-center gap-2 animate-in slide-in-from-top-4 fade-in">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-medium">Itinerary Updated!</span>
            </div>
        )}

        {!tripPlan ? (
            <Onboarding onSubmit={handleGeneratePlan} isLoading={isLoading} />
        ) : (
            <PlanView 
            plan={tripPlan} 
            messages={messages}
            onSendMessage={handleChat}
            onUpdatePlan={setTripPlan}
            isUpdating={isLoading}
            />
        )}
        
        {/* Footer Branding */}
        <div className="fixed bottom-4 right-4 pointer-events-none z-0 hidden md:block">
            <div className="flex items-center gap-2 text-slate-400 font-semibold text-sm">
            <Sparkles className="w-4 h-4" />
            Powered by Gemini 2.5
            </div>
        </div>
      </div>
    </div>
  );
}

export default App;