import React from 'react';
import { Habit, HabitIconType } from '../types';
import { CheckIcon, LeafIcon, WaterIcon, DumbbellIcon, BookIcon, SunIcon, MoonIcon, StarIcon, FireIcon } from './Icons';

interface HabitCardProps {
  habit: Habit;
  isTodayCompleted: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

const getIcon = (type: HabitIconType, className: string) => {
  switch (type) {
    case 'water': return <WaterIcon className={className} />;
    case 'dumbbell': return <DumbbellIcon className={className} />;
    case 'book': return <BookIcon className={className} />;
    case 'sun': return <SunIcon className={className} />;
    case 'moon': return <MoonIcon className={className} />;
    case 'star': return <StarIcon className={className} />;
    default: return <LeafIcon className={className} />;
  }
};

const HabitCard: React.FC<HabitCardProps> = ({ 
  habit, 
  isTodayCompleted, 
  onToggle, 
  onDelete
}) => {
  return (
    <div className={`
      relative group overflow-hidden rounded-2xl p-4 transition-all duration-300
      ${isTodayCompleted 
        ? 'bg-gradient-to-l from-primary-100/50 to-secondary-100/50 dark:from-primary-900/30 dark:to-secondary-900/30 border-2 border-primary-200 dark:border-primary-800' 
        : 'glass-card border border-white/60 dark:border-white/10'
      }
    `}>
      <div className="flex items-center gap-4 relative z-10">
        {/* Icon Container - Neumorphic Indent */}
        <div className={`
          w-12 h-12 rounded-xl flex items-center justify-center text-2xl transition-colors shadow-inner-soft
          ${isTodayCompleted 
            ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30' 
            : 'bg-gray-50/80 dark:bg-gray-800/80 text-gray-500 dark:text-gray-400'
          }
        `}>
          {getIcon(habit.icon, "w-6 h-6")}
        </div>

        {/* Text Info */}
        <div className="flex-grow min-w-0">
          <h3 className={`text-lg font-bold truncate ${isTodayCompleted ? 'text-gray-700 dark:text-gray-200 opacity-90' : 'text-gray-800 dark:text-white'}`}>
            {habit.title}
          </h3>
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
            <span className={`flex items-center gap-1 ${habit.streak > 0 ? 'text-orange-500' : 'text-gray-400'}`}>
               <FireIcon className="w-3.5 h-3.5" />
               {habit.streak} روز
            </span>
            {habit.reminderTime && (
                <span>• {habit.reminderTime}</span>
            )}
          </div>
        </div>

        {/* Action Button - New Animated Style */}
        <button
          onClick={() => onToggle(habit.id)}
          className={`
            w-11 h-11 rounded-xl flex items-center justify-center transition-all duration-300 ease-out
            ${isTodayCompleted 
              ? 'btn-primary' 
              : 'btn-secondary hover:bg-white dark:hover:bg-gray-700'
            }
          `}
          aria-label={isTodayCompleted ? "علامت‌گذاری به عنوان انجام نشده" : "تکمیل عادت"}
        >
          <CheckIcon className={`w-6 h-6 ${isTodayCompleted ? 'text-white' : 'text-gray-400'}`} />
        </button>
      </div>

      {/* Delete Overlay (Visible on Hover) */}
      <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity">
         <button 
           onClick={(e) => { e.stopPropagation(); onDelete(habit.id); }}
           className="p-1.5 bg-red-50 dark:bg-red-900/30 rounded-lg text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors"
           title="حذف عادت"
         >
           <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
           </svg>
         </button>
      </div>
    </div>
  );
};

export default HabitCard;