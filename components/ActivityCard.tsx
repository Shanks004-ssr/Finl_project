import React, { useState } from 'react';
import { Activity, ActivityType } from '../types';
import { Utensils, MapPin, Train, Camera, Moon, Sun, Clock, DollarSign, Music, ShoppingBag, Landmark, ChevronDown, ChevronUp, Lightbulb, Info, Star, AlertCircle, ImageIcon } from 'lucide-react';
import { enrichActivityDetails } from '../services/geminiService';

interface ActivityCardProps {
  activity: Activity;
  isLast: boolean;
  destination: string;
  onUpdate: (updatedActivity: Activity) => void;
}

const getActivityIcon = (type: ActivityType) => {
  switch (type) {
    case ActivityType.FOOD: return <Utensils className="w-5 h-5 text-orange-500" />;
    case ActivityType.TRAVEL: return <Train className="w-5 h-5 text-blue-500" />;
    case ActivityType.LODGING: return <Moon className="w-5 h-5 text-indigo-500" />;
    case ActivityType.RELAXATION: return <Sun className="w-5 h-5 text-yellow-500" />;
    case ActivityType.ADVENTURE: return <MapPin className="w-5 h-5 text-red-500" />;
    case ActivityType.MUSIC: return <Music className="w-5 h-5 text-pink-500" />;
    case ActivityType.SHOPPING: return <ShoppingBag className="w-5 h-5 text-purple-500" />;
    case ActivityType.HISTORY: return <Landmark className="w-5 h-5 text-amber-600" />;
    case ActivityType.CULTURE: return <Landmark className="w-5 h-5 text-amber-600" />;
    default: return <Camera className="w-5 h-5 text-emerald-500" />;
  }
};

export const ActivityCard: React.FC<ActivityCardProps> = ({ activity, isLast, destination, onUpdate }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  const toggleExpand = async () => {
    const willExpand = !isExpanded;
    setIsExpanded(willExpand);

    // Fetch details if expanding and they don't exist yet
    if (willExpand && !activity.extendedDetails && !isLoading) {
      setIsLoading(true);
      try {
        const details = await enrichActivityDetails(activity, destination);
        if (details) {
          onUpdate({
            ...activity,
            extendedDetails: details
          });
        }
      } catch (error) {
        console.error("Failed to load details", error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Determine border/bg based on status
  const isModified = activity.status === 'modified' || activity.status === 'replaced';
  const borderColor = isExpanded ? 'border-blue-400' : isModified ? 'border-amber-200' : 'border-white/40';
  const shadow = isExpanded ? 'shadow-xl ring-1 ring-blue-100' : 'shadow-md';

  // Construct Image URL using Pollinations.ai (Free, reliable AI image generation)
  // We use the imagePrompt from Gemini, or fallback to title + location
  const prompt = activity.imagePrompt || `${activity.title} in ${destination} photorealistic`;
  const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=800&height=600&nologo=true`;

  return (
    <div className="relative flex gap-6 group">
      {/* Timeline Line */}
      {!isLast && (
        <div className="absolute left-[20px] top-12 bottom-[-16px] w-[2px] border-l-2 border-dashed border-slate-300 group-hover:border-blue-300 transition-colors"></div>
      )}
      
      {/* Time Column */}
      <div className="flex-shrink-0 w-16 pt-3 text-right">
        <span className="text-sm font-bold text-slate-700">{activity.time}</span>
        {isModified && (
            <span className="block text-[10px] font-medium text-amber-600 mt-1 flex items-center justify-end gap-1">
                <Clock className="w-3 h-3" /> Changed
            </span>
        )}
      </div>

      {/* Icon Bubble */}
      <div className={`relative z-10 flex-shrink-0 w-11 h-11 rounded-full border-2 flex items-center justify-center shadow-lg transition-all duration-300 ${isExpanded ? 'bg-blue-600 border-blue-500 text-white scale-110' : 'bg-white border-slate-100'}`}>
        <div className={isExpanded ? 'text-white' : ''}>
           {getActivityIcon(activity.type)}
        </div>
      </div>

      {/* Content Card */}
      <div className="flex-grow pb-8 min-w-0">
        <div 
          onClick={toggleExpand}
          className={`bg-white rounded-2xl ${shadow} border ${borderColor} transition-all duration-300 cursor-pointer hover:shadow-xl hover:-translate-y-1 overflow-hidden flex flex-col md:flex-row`}
        >
          {/* Image Section (Left/Top) */}
          <div className="md:w-1/3 h-48 md:h-auto relative overflow-hidden bg-slate-200">
             {!imageError ? (
                <img 
                    src={imageUrl} 
                    alt={activity.title}
                    className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
                    onError={() => setImageError(true)}
                    loading="lazy"
                />
             ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                    <ImageIcon className="w-10 h-10 opacity-50" />
                </div>
             )}
             {/* Type Badge on Image */}
             <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-lg text-xs font-bold text-slate-800 shadow-sm border border-white/50">
                {activity.type}
             </div>
          </div>

          {/* Details Section */}
          <div className="p-5 md:w-2/3 flex flex-col">
            <div className="flex justify-between items-start mb-2">
              <div className="pr-4">
                  <h3 className={`font-bold text-xl transition-colors ${isExpanded ? 'text-blue-700' : 'text-slate-900'}`}>
                    {activity.title}
                  </h3>
                  {/* Robustness Reason Display */}
                  {activity.changeReason && (
                    <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 text-xs font-medium border border-amber-100">
                        <AlertCircle className="w-3 h-3" />
                        {activity.changeReason}
                    </div>
                  )}
              </div>
              
              <div className="p-1.5 rounded-full hover:bg-slate-100 transition-colors flex-shrink-0">
                {isExpanded ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
              </div>
            </div>
            
            <p className="text-slate-600 text-sm mb-4 leading-relaxed line-clamp-2">
              {activity.description}
            </p>

            <div className="mt-auto flex flex-wrap gap-3 text-xs text-slate-500 font-medium">
              <div className="flex items-center bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                <MapPin className="w-3.5 h-3.5 mr-1.5 text-blue-500" />
                <span className="truncate max-w-[150px]">{activity.location}</span>
              </div>
              {activity.costEstimate && (
                <div className="flex items-center bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                  <DollarSign className="w-3.5 h-3.5 mr-1 text-emerald-500" />
                  {activity.costEstimate}
                </div>
              )}
              <div className="flex items-center bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                <Clock className="w-3.5 h-3.5 mr-1.5 text-orange-500" />
                {activity.durationMinutes} min
              </div>
            </div>
          </div>
        </div>

        {/* Expanded Content Panel (Full Width below card) */}
        {isExpanded && (
            <div className="mt-2 ml-1 md:ml-0 bg-white rounded-xl border border-slate-200 shadow-inner animate-in slide-in-from-top-2 duration-300 overflow-hidden relative">
              <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
              <div className="p-6">
                {isLoading ? (
                  <div className="flex flex-col items-center justify-center py-8 gap-4 text-slate-500">
                    <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-sm font-medium text-blue-600 animate-pulse">Atlas is writing your guide...</span>
                  </div>
                ) : activity.extendedDetails ? (
                  <div className="space-y-6">
                    {/* About */}
                    <div className="flex gap-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0 border border-indigo-100">
                        <Info className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">The Experience</h4>
                        <p className="text-sm text-slate-600 leading-relaxed">{activity.extendedDetails.about}</p>
                      </div>
                    </div>

                    {/* Highlights */}
                    <div className="flex gap-4">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0 border border-amber-100">
                        <Star className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Highlights</h4>
                        <div className="flex flex-wrap gap-2">
                          {activity.extendedDetails.highlights.map((h, i) => (
                            <span key={i} className="text-xs font-medium bg-white text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
                              {h}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Tips */}
                    <div className="flex gap-4 bg-emerald-50/50 p-4 rounded-xl border border-emerald-100/50">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                        <Lightbulb className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1">Local's Secret</h4>
                        <p className="text-sm text-emerald-700 font-medium italic">"{activity.extendedDetails.tips}"</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-slate-400 italic text-center py-4">No extra details available right now.</div>
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
};