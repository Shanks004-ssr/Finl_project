import React, { useState, useRef, useEffect } from 'react';
import { TripPlan, DayPlan, ChatMessage, Activity } from '../types';
import { ActivityCard } from './ActivityCard';
import { Calendar, Share2, MessageCircle, Send, Plus, MapPin, Clock, Zap, AlertTriangle, X, Umbrella, Train, Timer, Ban, ArrowRight, CheckCircle2, Star, CloudRain, Sun, Cloud, Wind, Droplets, AlertCircle } from 'lucide-react';

interface PlanViewProps {
  plan: TripPlan;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onUpdatePlan: (plan: TripPlan) => void;
  isUpdating: boolean;
}

// Weather API Response Types
interface WeatherData {
  temperature: number;
  weatherCode: number;
  isDay: number;
  humidity: number;
  windSpeed: number;
}

export const PlanView: React.FC<PlanViewProps> = ({ plan, messages, onSendMessage, onUpdatePlan, isUpdating }) => {
  const [selectedDay, setSelectedDay] = useState<number>(0);
  const [inputText, setInputText] = useState('');
  
  // Real Weather State
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherError, setWeatherError] = useState(false);
  const [hasWarnedWeather, setHasWarnedWeather] = useState(false);
  
  // Modal State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportType, setReportType] = useState<'transit' | 'late' | 'weather' | 'cancel' | null>(null);
  const [reportDetails, setReportDetails] = useState('');
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const activeDay: DayPlan = plan.days[selectedDay];

  // Fetch Weather on Mount
  useEffect(() => {
    const fetchWeather = async () => {
        setWeatherError(false);
        try {
            let lat = plan.coordinates?.lat;
            let lng = plan.coordinates?.lng;

            // 1. Fallback Geocoding: If AI didn't provide coordinates, fetch them using destination name
            if (!lat || !lng) {
                try {
                    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(plan.destination)}&count=1&language=en&format=json`);
                    const geoData = await geoRes.json();
                    if (geoData.results && geoData.results.length > 0) {
                        lat = geoData.results[0].latitude;
                        lng = geoData.results[0].longitude;
                    } else {
                        throw new Error("Location not found");
                    }
                } catch (geoError) {
                    console.warn("Geocoding failed:", geoError);
                    setWeatherError(true);
                    return;
                }
            }

            // 2. Fetch Weather Data
            if (lat && lng) {
                const res = await fetch(
                    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,is_day,relative_humidity_2m,wind_speed_10m`
                );
                const data = await res.json();
                
                if (data.current) {
                    const weatherData = {
                        temperature: data.current.temperature_2m,
                        weatherCode: data.current.weather_code,
                        isDay: data.current.is_day,
                        humidity: data.current.relative_humidity_2m,
                        windSpeed: data.current.wind_speed_10m
                    };
                    setWeather(weatherData);

                    // Proactive Warning Logic
                    const badWeatherCodes = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 95, 96, 99];
                    
                    if (badWeatherCodes.includes(weatherData.weatherCode) && !hasWarnedWeather) {
                        setHasWarnedWeather(true);
                        setTimeout(() => {
                            onSendMessage(`System Alert: The current weather is unfavorable (Code ${weatherData.weatherCode}, ${weatherData.temperature}°C). Please analyze the itinerary and proactively warn me if outdoor activities should be rescheduled.`);
                        }, 1500);
                    }
                } else {
                    setWeatherError(true);
                }
            }
        } catch (e) {
            console.error("Failed to fetch weather", e);
            setWeatherError(true);
        }
    };

    fetchWeather();
  }, [plan.destination, plan.coordinates, hasWarnedWeather, onSendMessage]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleDayChange = (index: number) => {
    setSelectedDay(index);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSend = () => {
    if (inputText.trim() && !isUpdating) {
      onSendMessage(inputText);
      setInputText('');
    }
  };

  const handleSuggestionClick = (text: string) => {
    onSendMessage(text);
  };

  const handleActivityUpdate = (updatedActivity: Activity) => {
    const newPlan = { ...plan };
    const dayIndex = newPlan.days.findIndex(d => d.dayNumber === activeDay.dayNumber);
    if (dayIndex === -1) return;

    const activityIndex = newPlan.days[dayIndex].activities.findIndex(a => a.id === updatedActivity.id);
    if (activityIndex === -1) return;

    newPlan.days[dayIndex].activities[activityIndex] = updatedActivity;
    onUpdatePlan(newPlan);
  };

  // Helper to interpret WMO Weather Codes
  const getWeatherIcon = (code: number) => {
      if (code <= 1) return <Sun className="w-6 h-6 text-amber-500" />;
      if (code <= 3) return <Cloud className="w-6 h-6 text-slate-500" />;
      if (code <= 67) return <CloudRain className="w-6 h-6 text-blue-500" />;
      if (code <= 77) return <Wind className="w-6 h-6 text-cyan-500" />;
      return <CloudRain className="w-6 h-6 text-blue-600" />;
  };

  const getWeatherLabel = (code: number) => {
    if (code <= 1) return 'Sunny';
    if (code <= 3) return 'Cloudy';
    if (code <= 67) return 'Rainy';
    if (code <= 77) return 'Snowy';
    return 'Stormy';
  };

  const applyIndoorMode = () => {
      onSendMessage(`It is raining in ${plan.destination}. Please switch to "Indoor Mode". Replace outdoor activities for today with museums, malls, or cozy cafes. Keep lunch/dinner but move them if the walk is too long.`);
  };

  // --- Disruption Modal Logic ---

  const openReportModal = () => {
    setIsReportModalOpen(true);
    setReportType(null);
    setReportDetails('');
    setSelectedActivityId('');
  };

  const closeReportModal = () => {
    setIsReportModalOpen(false);
    setReportType(null);
    setSelectedActivityId('');
  };

  const submitDisruption = () => {
    const activity = activeDay.activities.find(a => a.id === selectedActivityId);
    const actTitle = activity ? `"${activity.title}" (${activity.time})` : 'my current scheduled activity';
    
    let query = '';
    const baseInstruction = "Please shift the schedule. IMPORTANT: Keep fixed constraints (like opening hours or show times) strict, but you MAY reduce the duration of flexible activities (like food, walking, relaxation) to catch up if needed. PRESERVE IDs of unchanged events.";

    switch (reportType) {
        case 'transit':
            query = `I missed my transport for ${actTitle}. ${reportDetails ? 'Details: ' + reportDetails : ''}. ${baseInstruction}`;
            break;
        case 'late':
            query = `I am running late for ${actTitle}. ${reportDetails ? 'Details: ' + reportDetails : ''}. ${baseInstruction}`;
            break;
        case 'weather':
            query = `The weather is bad (${reportDetails || 'raining'}). Please replace any outdoor activities (specifically ${actTitle !== 'my current scheduled activity' ? actTitle : 'current outdoor ones'}) with indoor alternatives.`;
            break;
        case 'cancel':
            query = `I want to cancel ${actTitle}. ${reportDetails ? 'Reason: ' + reportDetails : ''}. Please remove it and optimize the remaining schedule (fill gap or relax pace).`;
            break;
        default:
            query = reportDetails;
    }
    
    if (query.trim()) {
        onSendMessage(query);
        closeReportModal();
    }
  };

  return (
    <div className="flex flex-col min-h-screen max-w-7xl mx-auto px-4 py-6 md:px-8 relative">
      
      {/* --- Disruption Modal --- */}
      {isReportModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white/95 backdrop-blur-xl rounded-3xl w-full max-w-lg shadow-2xl border border-white/50 overflow-hidden flex flex-col max-h-[90vh]">
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 p-5 border-b border-amber-100 flex justify-between items-center">
                    <h3 className="font-bold text-xl text-amber-900 flex items-center gap-2">
                        <AlertTriangle className="w-6 h-6 text-amber-600" />
                        Travel Control Center
                    </h3>
                    <button onClick={closeReportModal} className="p-2 hover:bg-white/50 rounded-full text-amber-800 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto">
                    {!reportType ? (
                        <div className="space-y-4">
                            <p className="text-slate-600 font-medium">Select an issue to auto-recalculate your itinerary:</p>
                            <div className="grid grid-cols-2 gap-3">
                                <button onClick={() => setReportType('transit')} className="p-4 rounded-2xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-all text-left flex flex-col gap-2 group">
                                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <Train className="w-5 h-5" />
                                    </div>
                                    <span className="font-semibold text-slate-800">Missed Transport</span>
                                </button>
                                <button onClick={() => setReportType('late')} className="p-4 rounded-2xl border border-slate-200 hover:border-orange-400 hover:bg-orange-50 transition-all text-left flex flex-col gap-2 group">
                                    <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <Timer className="w-5 h-5" />
                                    </div>
                                    <span className="font-semibold text-slate-800">Running Late</span>
                                </button>
                                <button onClick={() => setReportType('weather')} className="p-4 rounded-2xl border border-slate-200 hover:border-cyan-400 hover:bg-cyan-50 transition-all text-left flex flex-col gap-2 group">
                                    <div className="w-10 h-10 rounded-full bg-cyan-100 text-cyan-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <Umbrella className="w-5 h-5" />
                                    </div>
                                    <span className="font-semibold text-slate-800">Bad Weather</span>
                                </button>
                                <button onClick={() => setReportType('cancel')} className="p-4 rounded-2xl border border-slate-200 hover:border-red-400 hover:bg-red-50 transition-all text-left flex flex-col gap-2 group">
                                    <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <Ban className="w-5 h-5" />
                                    </div>
                                    <span className="font-semibold text-slate-800">Cancel Activity</span>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-5 animate-in slide-in-from-right-8 duration-300">
                            <button onClick={() => setReportType(null)} className="text-sm font-medium text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-2">
                                <ArrowRight className="w-4 h-4 rotate-180" /> Back to options
                            </button>
                            
                            <div className="flex items-center gap-3 mb-6">
                                {reportType === 'transit' && <div className="p-3 bg-blue-100 rounded-xl"><Train className="w-6 h-6 text-blue-600" /></div>}
                                {reportType === 'late' && <div className="p-3 bg-orange-100 rounded-xl"><Timer className="w-6 h-6 text-orange-600" /></div>}
                                {reportType === 'weather' && <div className="p-3 bg-cyan-100 rounded-xl"><Umbrella className="w-6 h-6 text-cyan-600" /></div>}
                                {reportType === 'cancel' && <div className="p-3 bg-red-100 rounded-xl"><Ban className="w-6 h-6 text-red-600" /></div>}
                                <h4 className="text-xl font-bold text-slate-900 capitalize">{reportType === 'transit' ? 'Missed Transport' : reportType}</h4>
                            </div>

                            {/* Activity Selector */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">
                                    Which activity is affected?
                                </label>
                                <select 
                                    value={selectedActivityId} 
                                    onChange={(e) => setSelectedActivityId(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none bg-slate-50/50"
                                >
                                    <option value="">-- General / Whole Day --</option>
                                    {activeDay.activities.map((act) => (
                                        <option key={act.id} value={act.id}>
                                            {act.time} - {act.title}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Details Input */}
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">
                                    {reportType === 'transit' && "When is the next available option?"}
                                    {reportType === 'late' && "How late will you be arriving?"}
                                    {reportType === 'weather' && "What is the weather like?"}
                                    {reportType === 'cancel' && "Reason for cancellation?"}
                                </label>
                                <input 
                                    autoFocus
                                    type="text" 
                                    value={reportDetails}
                                    onChange={(e) => setReportDetails(e.target.value)}
                                    placeholder={
                                        reportType === 'transit' ? "e.g., The next train is at 5:30 PM" :
                                        reportType === 'late' ? "e.g., About 45 minutes" :
                                        reportType === 'weather' ? "e.g., Heavy rain" :
                                        "e.g., Changed my mind"
                                    }
                                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                                    onKeyDown={(e) => e.key === 'Enter' && submitDisruption()}
                                />
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-5 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
                    <button onClick={closeReportModal} className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition-colors">
                        Cancel
                    </button>
                    <button 
                        disabled={!!reportType && (!reportDetails && reportType !== 'weather' && !selectedActivityId)} 
                        onClick={submitDisruption} 
                        className="px-6 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 text-white font-semibold rounded-xl hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        <Zap className="w-4 h-4" />
                        Fix My Schedule
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Header Area */}
      <div className="mb-8 flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-3 tracking-tight">
            {plan.tripName}
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl font-medium leading-relaxed">{plan.summary}</p>
        </div>
        
        <div className="flex flex-col gap-3 self-start min-w-[240px]">
            {/* Weather Widget */}
            <div className="bg-white/60 backdrop-blur-md border border-white/50 p-4 rounded-2xl shadow-sm flex flex-col gap-3 transition-all hover:bg-white/80">
                {weather ? (
                    <>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center bg-slate-100 shadow-inner`}>
                                    {getWeatherIcon(weather.weatherCode)}
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Current Weather</p>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-2xl font-bold text-slate-800">{Math.round(weather.temperature)}°</span>
                                        <span className="text-sm font-medium text-slate-500">{getWeatherLabel(weather.weatherCode)}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2 border-t border-slate-200/50 pt-3">
                            <div className="flex items-center gap-2">
                                <Droplets className="w-4 h-4 text-blue-400" />
                                <div className="flex flex-col">
                                    <span className="text-[10px] text-slate-400 font-bold uppercase">Humidity</span>
                                    <span className="text-sm font-semibold text-slate-700">{weather.humidity}%</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Wind className="w-4 h-4 text-slate-400" />
                                <div className="flex flex-col">
                                    <span className="text-[10px] text-slate-400 font-bold uppercase">Wind</span>
                                    <span className="text-sm font-semibold text-slate-700">{Math.round(weather.windSpeed)} km/h</span>
                                </div>
                            </div>
                        </div>
                    </>
                ) : weatherError ? (
                    <div className="flex items-center gap-2 text-slate-400 p-2 text-xs">
                         <AlertCircle className="w-5 h-5" /> Weather unavailable
                    </div>
                ) : (
                    <div className="flex items-center gap-2 text-slate-400 animate-pulse p-2">
                        <Cloud className="w-5 h-5" />
                        <span className="text-sm">Loading forecast...</span>
                    </div>
                )}
            </div>

            {weather && weather.weatherCode >= 51 && (
                <button 
                    onClick={applyIndoorMode}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium shadow-md hover:bg-blue-700 transition-all animate-in zoom-in"
                >
                    <Umbrella className="w-4 h-4" />
                    Switch to Indoor Mode
                </button>
            )}

            <div className="flex gap-2">
                <button 
                    onClick={openReportModal}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-800 transition-all font-semibold text-sm shadow-sm"
                >
                    <AlertTriangle className="w-4 h-4" />
                    Issues?
                </button>
                <button className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors shadow-sm">
                <Share2 className="w-5 h-5" />
                </button>
            </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start relative pb-10">
        
        {/* Left Column: Itinerary */}
        <div className="lg:w-2/3 flex flex-col w-full">
          {/* Day Selector */}
          <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur-sm py-4 -mx-4 px-4 md:mx-0 md:px-0 flex gap-3 overflow-x-auto scrollbar-hide flex-shrink-0 border-b border-slate-200/50 mb-6 transition-all">
            {plan.days.map((day, index) => (
              <button
                key={day.dayNumber}
                onClick={() => handleDayChange(index)}
                className={`flex-shrink-0 px-5 py-3 rounded-2xl transition-all duration-300 border ${
                  selectedDay === index
                    ? 'bg-slate-800 text-white border-slate-800 shadow-xl scale-105'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 shadow-sm'
                }`}
              >
                <div className="text-xs font-bold opacity-60 uppercase tracking-wider">Day {day.dayNumber}</div>
                <div className="font-bold text-lg whitespace-nowrap">{day.date}</div>
              </button>
            ))}
          </div>

          {/* Main Card Area - Flowing Naturally */}
          <div className="glass-card rounded-3xl p-1 shadow-xl border border-white/50 flex flex-col">
            <div className="bg-slate-50/50 p-6 border-b border-slate-100 backdrop-blur-sm rounded-t-3xl">
                <div className="flex items-center gap-4">
                    <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-3 rounded-2xl text-white shadow-lg shadow-blue-200">
                        <Calendar className="w-6 h-6" />
                    </div>
                    <div>
                        <h2 className="font-bold text-2xl text-slate-800">{activeDay.theme}</h2>
                        <p className="text-slate-500 font-medium">Day {activeDay.dayNumber} Itinerary</p>
                    </div>
                </div>
            </div>

            <div className="p-6 space-y-6">
              {activeDay.activities.map((activity, index) => (
                <ActivityCard 
                  key={activity.id} 
                  activity={activity} 
                  isLast={index === activeDay.activities.length - 1} 
                  destination={plan.destination}
                  onUpdate={handleActivityUpdate}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Travel Buddy Chat - Sticky Sidebar */}
        <div className="lg:w-1/3 w-full flex flex-col h-[85vh] lg:sticky lg:top-6 glass-panel rounded-3xl overflow-hidden shadow-2xl">
          
          {/* Chat Header */}
          <div className="bg-white/80 backdrop-blur-md p-5 border-b border-slate-100 flex items-center justify-between z-10">
            <div className="flex items-center gap-4">
                <div className="relative">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl shadow-lg ring-2 ring-white">
                        A
                    </div>
                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-white rounded-full"></div>
                </div>
                <div>
                    <h3 className="font-bold text-slate-900 text-lg">Atlas</h3>
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Travel Companion</p>
                </div>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-grow overflow-y-auto p-5 space-y-6 bg-gradient-to-b from-slate-50/50 to-white/50">
            {messages.length === 0 && (
               <div className="flex flex-col items-center justify-center h-full text-center text-slate-400 space-y-4">
                 <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                    <MessageCircle className="w-8 h-8 opacity-30" />
                 </div>
                 <div>
                    <p className="font-medium text-slate-600">I'm ready to help!</p>
                    <p className="text-sm mt-1">Try: "Find a jazz bar nearby"</p>
                 </div>
               </div>
            )}
            
            {messages.map((msg) => (
              <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} animate-in fade-in slide-in-from-bottom-2`}>
                <div 
                  className={`max-w-[90%] px-5 py-3.5 rounded-2xl text-[15px] leading-relaxed shadow-sm ${
                    msg.role === 'user' 
                      ? 'bg-blue-600 text-white rounded-tr-sm' 
                      : 'bg-white text-slate-700 border border-slate-100 rounded-tl-sm'
                  }`}
                >
                   <div className="whitespace-pre-line">{msg.text}</div>
                </div>

                {/* --- RENDER MAP SOURCES --- */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2 max-w-[90%]">
                    {msg.sources.map((source, idx) => (
                      <a 
                        key={idx} 
                        href={source.uri} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors shadow-sm"
                      >
                        <MapPin className="w-3 h-3" />
                        {source.title || 'View on Map'}
                      </a>
                    ))}
                  </div>
                )}

                {/* --- RENDER REVIEWS --- */}
                {msg.reviews && msg.reviews.length > 0 && (
                  <div className="mt-3 w-full max-w-[95%] bg-white/80 rounded-2xl border border-slate-100 p-4 shadow-sm backdrop-blur-sm">
                    <p className="text-xs font-bold text-amber-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      What travelers say
                    </p>
                    <div className="space-y-3">
                      {msg.reviews.slice(0, 2).map((review, rIdx) => (
                        <div key={rIdx} className="text-xs text-slate-600 relative pl-3 border-l-2 border-slate-200">
                           <span className="font-bold text-slate-800 block mb-1">{review.author || 'Google Reviewer'}</span>
                           <span className="italic opacity-90">"{review.text.length > 120 ? review.text.substring(0, 120) + '...' : review.text}"</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* --- RENDER SUGGESTIONS --- */}
                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-3 space-y-2 w-full max-w-[95%]">
                    {msg.suggestions.map(suggestion => (
                      <div key={suggestion.id} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-2 hover:shadow-md transition-shadow group cursor-pointer">
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-slate-800 text-sm group-hover:text-blue-600 transition-colors">{suggestion.title}</h4>
                          <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-wide">
                            {suggestion.type}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-2">{suggestion.description}</p>
                        <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1 font-medium">
                           <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {suggestion.openingHours || 'Check times'}
                            </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {msg.isPlanUpdate && (
                   <div className="mt-2 text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-100 flex items-center gap-2 shadow-sm animate-pulse">
                     <CheckCircle2 className="w-4 h-4" /> Itinerary Successfully Updated
                   </div>
                )}
              </div>
            ))}
            
            {isUpdating && (
               <div className="flex items-start">
                  <div className="bg-white px-5 py-4 rounded-2xl rounded-tl-sm border border-slate-100 shadow-sm">
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                      <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                    </div>
                  </div>
               </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Actions */}
          <div className="bg-white/50 backdrop-blur-sm border-t border-slate-200/50">
             <div className="px-5 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
               Ask about...
             </div>
             
             <div className="px-5 pb-3 overflow-x-auto whitespace-nowrap scrollbar-hide flex gap-2">
                <button onClick={() => handleSuggestionClick("Any historical events nearby?")} className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-100 transition-colors shadow-sm">
                  🏛️ History
                </button>
                <button onClick={() => handleSuggestionClick("Live music tonight?")} className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-600 hover:bg-pink-50 hover:text-pink-600 hover:border-pink-100 transition-colors shadow-sm">
                  🎸 Music
                </button>
                <button onClick={() => handleSuggestionClick("Dinner recommendations?")} className="px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-600 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-100 transition-colors shadow-sm">
                  🍽️ Food
                </button>
             </div>
          </div>

          {/* Input Area */}
          <div className="p-4 bg-white border-t border-slate-200">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Message Atlas..."
                disabled={isUpdating}
                className="flex-grow px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 bg-slate-50 text-slate-900 text-sm font-medium transition-all shadow-inner"
              />
              <button
                onClick={handleSend}
                disabled={!inputText.trim() || isUpdating}
                className="p-3 bg-gradient-to-br from-indigo-600 to-blue-600 text-white rounded-xl hover:shadow-lg hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100 transition-all"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};