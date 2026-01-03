import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Habit, HabitIconType, UserProfile, ViewState, HabitCategory, MoodType, Achievement } from './types';
import HabitCard from './components/TodoItem';
import { 
  HomeIcon, ChartIcon, UserIcon, PlusIcon, CalendarIcon, MoonIcon, SunIcon, 
  LeafIcon, WaterIcon, DumbbellIcon, BookIcon, StarIcon, TrophyIcon, PencilIcon, RefreshIcon,
  ClockIcon, CloudIcon, TagIcon, CameraIcon, SparklesIcon, ChevronLeftIcon, ChevronRightIcon,
  FireIcon, BellIcon, XIcon
} from './components/Icons';
import { getSmartMotivation } from './services/geminiService';

// Function to generate a pleasant "ding" sound using Web Audio API
// This is more reliable than playing base64 audio files which might be blocked or fail to load
const playNotificationSound = () => {
    try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;

        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        // Sound configuration: A pleasant high-pitched chime
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime); // High pitch (A5)
        osc.frequency.exponentialRampToValueAtTime(500, ctx.currentTime + 0.6); // Drop pitch slightly

        // Envelope: Attack -> Decay
        gain.gain.setValueAtTime(0, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05); // Quick fade in
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6); // Fade out

        osc.start();
        osc.stop(ctx.currentTime + 0.6);
    } catch (e) {
        console.error("Audio play error", e);
    }
};

const ACHIEVEMENT_DEFINITIONS: Achievement[] = [
    { id: 'first-step', title: 'قدم اول', description: 'اولین عادتت رو ساختی', unlocked: false, icon: '🚀' },
    { id: 'streak-7', title: 'روی دور برد', description: 'رسیدن به ۷ روز متوالی', unlocked: false, icon: '🔥' },
];

const DEFAULT_USER: UserProfile = {
  name: "کاربر",
  avatar: "https://api.dicebear.com/7.x/notionists/svg?seed=Felix",
  city: "تهران",
  xp: 0,
  level: 1,
  achievements: ACHIEVEMENT_DEFINITIONS
};

const POPULAR_CITIES = ['تهران', 'مشهد', 'اصفهان', 'شیراز', 'تبریز', 'رشت', 'یزد', 'اهواز'];

// --- Helper for Weather Codes ---
const getWeatherInfo = (code: number) => {
    if (code === 0) return { label: 'آسمان صاف', icon: '☀️', color: 'text-yellow-500' };
    if (code >= 1 && code <= 3) return { label: 'کمی ابری', icon: '⛅', color: 'text-blue-400' };
    if (code === 45 || code === 48) return { label: 'مه‌آلود', icon: '🌫️', color: 'text-gray-400' };
    if (code >= 51 && code <= 67) return { label: 'بارانی', icon: '🌧️', color: 'text-blue-600' };
    if (code >= 71 && code <= 77) return { label: 'برفی', icon: '❄️', color: 'text-cyan-200' };
    if (code >= 80 && code <= 82) return { label: 'رگبار', icon: '🌦️', color: 'text-blue-500' };
    if (code >= 95 && code <= 99) return { label: 'رعد و برق', icon: '⛈️', color: 'text-purple-500' };
    return { label: 'معتدل', icon: '🌡️', color: 'text-orange-400' };
};

// --- Components for Widgets ---

interface WeatherData {
    temp: number;
    label: string;
    icon: string;
    color: string;
}

const WeatherWidget = ({ 
    city, 
    onLocationClick, 
    weather, 
    loading 
}: { 
    city: string, 
    onLocationClick: () => void, 
    weather: WeatherData | null, 
    loading: boolean 
}) => (
    <div className="glass-card rounded-2xl p-4 flex flex-col justify-between h-32 relative overflow-hidden bg-gradient-to-br from-blue-400/20 to-cyan-300/20 border-white/40 group transition-all hover:shadow-glow-primary">
        <div className="absolute -right-4 -top-4 opacity-10 rotate-12 group-hover:scale-110 transition-transform duration-500">
            <CloudIcon className="w-32 h-32 text-white" />
        </div>
        
        <div className="flex justify-between items-start z-10">
            <div className="z-20">
                <button 
                  onClick={onLocationClick}
                  className="text-xs font-bold text-gray-500 dark:text-gray-300 flex items-center gap-1 hover:bg-white/30 px-2 py-1 rounded-lg transition-colors cursor-pointer -mr-2"
                >
                   📍 {city} <PencilIcon className="w-3 h-3 opacity-60" />
                </button>
                <div className="text-3xl font-bold text-gray-800 dark:text-white mt-1 h-9 flex items-center">
                    {loading ? (
                        <div className="w-16 h-8 bg-gray-200 dark:bg-gray-700 animate-pulse rounded-lg"></div>
                    ) : weather ? (
                        `${weather.temp}°`
                    ) : (
                        <span className="text-lg text-gray-400">--</span>
                    )}
                </div>
            </div>
            
            <div className={`text-4xl transition-all duration-500 ${loading ? 'opacity-50 grayscale' : 'opacity-100'}`}>
                {loading ? '⏳' : (weather?.icon || '🌤️')}
            </div>
        </div>
        
        <div className="text-xs font-medium text-gray-600 dark:text-gray-300 z-10 h-4">
            {loading ? 'در حال دریافت...' : (weather?.label || 'اطلاعات در دسترس نیست')}
        </div>
    </div>
);

const FocusTimerWidget = () => {
    const [timeLeft, setTimeLeft] = useState(25 * 60);
    const [isActive, setIsActive] = useState(false);
    const intervalRef = useRef<number | null>(null);

    const toggleTimer = () => {
        if (isActive) {
            if (intervalRef.current) clearInterval(intervalRef.current);
            setIsActive(false);
        } else {
            setIsActive(true);
            intervalRef.current = window.setInterval(() => {
                setTimeLeft(prev => {
                    if (prev <= 1) {
                        if (intervalRef.current) clearInterval(intervalRef.current);
                        setIsActive(false);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
    };

    const resetTimer = () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setIsActive(false);
        setTimeLeft(25 * 60);
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    return (
        <div className="glass-card rounded-2xl p-4 flex flex-col items-center justify-center h-32 bg-gradient-to-br from-orange-400/20 to-red-300/20 border-white/40 hover:shadow-lg transition-shadow">
            <div className="text-xs font-bold text-orange-600 dark:text-orange-300 mb-1 flex items-center gap-1">
                <ClockIcon className="w-3 h-3" /> تایمر تمرکز
            </div>
            <div className="text-3xl font-black text-gray-800 dark:text-white tabular-nums tracking-wider my-1">
                {formatTime(timeLeft)}
            </div>
            <div className="flex gap-2 mt-1">
                <button onClick={toggleTimer} className="text-xs px-3 py-1 bg-orange-500 text-white rounded-lg shadow-sm font-bold hover:bg-orange-600 transition">
                    {isActive ? 'توقف' : 'شروع'}
                </button>
                <button onClick={resetTimer} className="text-xs px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg font-bold">
                    ⟳
                </button>
            </div>
        </div>
    );
};

const MoodWidget = ({ currentMood, setMood }: { currentMood: MoodType | null, setMood: (m: MoodType) => void }) => {
    const moods: { type: MoodType, emoji: string, color: string }[] = [
        { type: 'happy', emoji: '😊', color: 'bg-green-100' },
        { type: 'energetic', emoji: '⚡', color: 'bg-yellow-100' },
        { type: 'neutral', emoji: '😐', color: 'bg-gray-100' },
        { type: 'tired', emoji: '😴', color: 'bg-blue-100' },
        { type: 'sad', emoji: '😔', color: 'bg-indigo-100' },
    ];

    return (
        <div className="glass-card rounded-2xl p-4 bg-gradient-to-br from-purple-400/20 to-indigo-300/20 border-white/40 hover:shadow-glow-secondary transition-shadow">
            <div className="text-xs font-bold text-indigo-600 dark:text-indigo-300 mb-3 text-center">
                حس و حال امروزت چطوره؟
            </div>
            <div className="flex justify-between px-2">
                {moods.map((m) => (
                    <button
                        key={m.type}
                        onClick={() => setMood(m.type)}
                        className={`text-2xl transition-all duration-300 hover:scale-125 p-1 rounded-full ${currentMood === m.type ? 'bg-white shadow-md scale-125' : 'grayscale hover:grayscale-0'}`}
                    >
                        {m.emoji}
                    </button>
                ))}
            </div>
        </div>
    );
};

const NotificationToast = ({ message, onClose }: { message: string, onClose: () => void }) => (
    <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] glass-card p-4 rounded-xl shadow-2xl flex items-center gap-4 min-w-[300px] border-l-4 border-l-primary-500 animate-[bounce_0.5s_ease-out]">
        <div className="p-2 bg-primary-100 dark:bg-primary-900 rounded-full text-primary-600 dark:text-primary-300">
            <BellIcon className="w-6 h-6 animate-pulse" />
        </div>
        <div className="flex-1">
            <h4 className="font-bold text-sm text-gray-800 dark:text-white">یادآور عادت</h4>
            <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{message}</p>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400">
            <XIcon className="w-5 h-5" />
        </button>
    </div>
);

// --- Main App ---

const App: React.FC = () => {
  // Helpers - Defined first for closure access
  // Updated to use LOCAL time instead of UTC to fix notification bugs
  const getTodayDate = useCallback(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  // State with Lazy Initialization (Fixes persistence issues)
  const [habits, setHabits] = useState<Habit[]>(() => {
    try {
        const saved = localStorage.getItem('zen-habits');
        return saved ? JSON.parse(saved) : [];
    } catch (e) {
        return [];
    }
  });

  const [user, setUser] = useState<UserProfile>(() => {
    try {
        const saved = localStorage.getItem('zen-user');
        if (saved) {
            const parsedUser = JSON.parse(saved);
            // Ensure data structure integrity
            if (!parsedUser.achievements || parsedUser.achievements.length === 0) {
                parsedUser.achievements = ACHIEVEMENT_DEFINITIONS;
            }
            if (!parsedUser.city) {
                parsedUser.city = "تهران";
            }
            return parsedUser;
        }
        return DEFAULT_USER;
    } catch (e) {
        return DEFAULT_USER;
    }
  });

  const [view, setView] = useState<ViewState>('dashboard');
  
  const [darkMode, setDarkMode] = useState(() => {
     return localStorage.getItem('zen-dark') === 'true';
  });

  const [mood, setMood] = useState<MoodType | null>(() => {
      const savedMood = localStorage.getItem('zen-mood');
      const savedMoodDate = localStorage.getItem('zen-mood-date');
      const today = new Date().toISOString().split('T')[0]; // This is fine for unique keys
      if (savedMood && savedMoodDate === today) {
          return savedMood as MoodType;
      }
      return null;
  });

  const [calendarViewDate, setCalendarViewDate] = useState(new Date());
  
  // Weather State
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // New Habit Modal State
  const [showNewHabitModal, setShowNewHabitModal] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitIcon, setNewHabitIcon] = useState<HabitIconType>('leaf');
  const [newHabitCategory, setNewHabitCategory] = useState<HabitCategory>('health');
  const [newHabitTime, setNewHabitTime] = useState('');

  // Edit Profile Modal State
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editingName, setEditingName] = useState('');
  const [editingCity, setEditingCity] = useState('');
  const [editingAvatarPreview, setEditingAvatarPreview] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // City Selection Modal State
  const [showCityModal, setShowCityModal] = useState(false);
  const [tempCity, setTempCity] = useState('');

  // AI Message
  const [aiMessage, setAiMessage] = useState<string>('');

  // Notification State
  const [activeNotification, setActiveNotification] = useState<string | null>(null);
  
  // Initialization - Dark Mode Class
  useEffect(() => {
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [darkMode]);

  // Request Notification Permissions
  useEffect(() => {
    if ("Notification" in window && Notification.permission !== "granted" && Notification.permission !== "denied") {
        Notification.requestPermission();
    }
  }, []);

  // Weather Fetching Effect
  useEffect(() => {
    const fetchWeather = async () => {
        if(!user.city) return;
        setWeatherLoading(true);
        try {
            // 1. Geocoding: Get Lat/Lon for the city name
            const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${user.city}&count=1&language=fa&format=json`);
            const geoData = await geoRes.json();
            
            if(geoData.results && geoData.results.length > 0) {
                const { latitude, longitude } = geoData.results[0];
                
                // 2. Weather Forecast: Get current weather using Lat/Lon
                const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
                const weatherData = await weatherRes.json();
                
                const info = getWeatherInfo(weatherData.current_weather.weathercode);
                setWeather({
                    temp: Math.round(weatherData.current_weather.temperature),
                    ...info
                });
            } else {
                 setWeather(null); // City not found
                 console.log("City not found in geocoding API");
            }
        } catch(e) {
            console.error("Weather fetch failed", e);
            setWeather(null);
        } finally {
            setWeatherLoading(false);
        }
    };
    
    fetchWeather();
  }, [user.city]); // Re-run when city changes

  // Persist Data Effects
  useEffect(() => {
    localStorage.setItem('zen-habits', JSON.stringify(habits));
  }, [habits]);

  useEffect(() => {
    localStorage.setItem('zen-user', JSON.stringify(user));
  }, [user]);

  useEffect(() => {
      if (mood) {
          localStorage.setItem('zen-mood', mood);
          localStorage.setItem('zen-mood-date', new Date().toISOString().split('T')[0]);
      }
  }, [mood]);

  useEffect(() => {
    localStorage.setItem('zen-dark', String(darkMode));
  }, [darkMode]);

  // AI Motivation Trigger
  useEffect(() => {
    const fetchMotivation = async () => {
      const streakHabit = habits.find(h => h.streak > 3);
      const msg = await getSmartMotivation({
        userName: user.name,
        missedDays: 0,
        streak: streakHabit ? streakHabit.streak : 0,
        habitName: streakHabit ? streakHabit.title : undefined
      });
      setAiMessage(msg);
    };
    if (habits.length > 0 && !aiMessage) fetchMotivation();
  }, [habits.length]);

  // Notification Logic (Sound + Toast + Native)
  useEffect(() => {
    const checkReminders = () => {
       const now = new Date();
       const hours = String(now.getHours()).padStart(2, '0');
       const minutes = String(now.getMinutes()).padStart(2, '0');
       const currentTime = `${hours}:${minutes}`;
       const today = getTodayDate(); // Use local date

       habits.forEach(habit => {
          if (habit.reminderTime === currentTime) {
             // Check if completed specifically for THIS LOCAL DAY
             if (!habit.completedDates.includes(today)) {
                const key = `notif-${habit.id}-${today}-${currentTime}`;
                if (!sessionStorage.getItem(key)) {
                   // 1. Play Sound (Synthesized)
                   playNotificationSound();

                   // 2. Show In-App Toast
                   setActiveNotification(`وقت انجام: ${habit.title}`);
                   setTimeout(() => setActiveNotification(null), 8000); // 8 seconds visibility

                   // 3. Native Browser Notification
                   if ("Notification" in window && Notification.permission === 'granted') {
                        new Notification("⏰ وقت انجام عادته!", {
                            body: `یادت نره: ${habit.title}`,
                            icon: "https://cdn-icons-png.flaticon.com/512/2693/2693507.png",
                            dir: 'rtl',
                            lang: 'fa'
                        });
                   }
                   
                   sessionStorage.setItem(key, 'true');
                }
             }
          }
       });
    };

    const interval = setInterval(checkReminders, 5000); // Check every 5s for better precision
    return () => clearInterval(interval);
  }, [habits, getTodayDate]);

  const requestNotificationPermission = () => {
    if ("Notification" in window && Notification.permission !== "granted") {
      Notification.requestPermission();
    }
  };

  
  const unlockAchievement = (id: string) => {
      setUser(prev => {
          // Check if already unlocked
          const alreadyUnlocked = prev.achievements.find(a => a.id === id && a.unlocked);
          if (alreadyUnlocked) return prev;

          // Unlock
          const updatedAchievements = prev.achievements.map(a => 
              a.id === id ? { ...a, unlocked: true } : a
          );
          
          return { ...prev, achievements: updatedAchievements };
      });
  };

  const toggleHabit = (id: string) => {
    const today = getTodayDate();
    setHabits(prev => prev.map(h => {
      if (h.id !== id) return h;

      const isCompletedToday = h.completedDates.includes(today);
      let newDates, newStreak;

      if (isCompletedToday) {
        newDates = h.completedDates.filter(d => d !== today);
        newStreak = Math.max(0, h.streak - 1);
        updateXP(-10);
      } else {
        newDates = [...h.completedDates, today];
        newStreak = h.streak + 1;
        updateXP(10); // Reward
        
        // Check for Winning Streak Achievement
        if (newStreak >= 7) {
            unlockAchievement('streak-7');
        }
      }

      return { ...h, completedDates: newDates, streak: newStreak };
    }));
  };

  const updateXP = (amount: number) => {
    setUser(prev => {
      const newXP = Math.max(0, prev.xp + amount);
      const newLevel = Math.floor(newXP / 100) + 1;
      return { ...prev, xp: newXP, level: newLevel };
    });
  };

  const deleteHabit = (id: string) => {
    if(confirm("آیا از حذف این عادت اطمینان دارید؟")) {
        setHabits(prev => prev.filter(h => h.id !== id));
    }
  };

  const createHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;

    if (newHabitTime) {
        requestNotificationPermission();
    }

    const habit: Habit = {
      id: uuidv4(),
      title: newHabitTitle,
      icon: newHabitIcon,
      category: newHabitCategory,
      color: 'blue',
      frequency: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      streak: 0,
      completedDates: [],
      reminderTime: newHabitTime || undefined
    };

    setHabits([habit, ...habits]);
    setShowNewHabitModal(false);
    setNewHabitTitle('');
    setNewHabitTime('');
    updateXP(20);

    // Unlock First Step Achievement
    unlockAchievement('first-step');
  };

  // Profile Editing Logic
  const openEditProfile = () => {
    setEditingName(user.name);
    setEditingCity(user.city || 'تهران');
    setEditingAvatarPreview(user.avatar);
    setShowEditProfileModal(true);
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingName.trim()) return;

    setUser(prev => ({
      ...prev,
      name: editingName,
      city: editingCity.trim() || 'تهران',
      avatar: editingAvatarPreview
    }));
    setShowEditProfileModal(false);
  };

  // City Selection Logic
  const openCitySelection = () => {
      setTempCity(user.city || 'تهران');
      setShowCityModal(true);
  }

  const selectCity = (city: string) => {
      setUser(prev => ({ ...prev, city }));
      setShowCityModal(false);
  }

  const saveCustomCity = (e: React.FormEvent) => {
      e.preventDefault();
      if (!tempCity.trim()) return;
      setUser(prev => ({ ...prev, city: tempCity.trim() }));
      setShowCityModal(false);
  }

  const refreshAvatar = () => {
    const newSeed = Math.random().toString(36).substring(7);
    setEditingAvatarPreview(`https://api.dicebear.com/7.x/notionists/svg?seed=${newSeed}`);
  };

  const generateGirlyAvatar = () => {
      const newSeed = Math.random().toString(36).substring(7);
      setEditingAvatarPreview(`https://api.dicebear.com/7.x/lorelei/svg?seed=${newSeed}`);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setEditingAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Analytics Calculation
  const progressPercentage = useMemo(() => {
    if (habits.length === 0) return 0;
    const today = getTodayDate();
    const completedCount = habits.filter(h => h.completedDates.includes(today)).length;
    return Math.round((completedCount / habits.length) * 100);
  }, [habits, getTodayDate]);

  // Views
  const renderDashboard = () => (
    <div className="space-y-6 animate-fade-in pb-24">
       {/* Greeting */}
       <div className="flex justify-between items-center mb-4">
         <div>
            <h2 className="text-3xl font-extrabold text-gray-800 dark:text-white tracking-tight">
              سلام، {user.name}
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-1 font-medium">
              امروز {new Intl.DateTimeFormat('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
            </p>
         </div>
         <div onClick={openEditProfile} className="cursor-pointer">
             <img src={user.avatar} alt="Profile" className="w-12 h-12 rounded-full border-2 border-white shadow-md hover:scale-105 transition-transform" />
         </div>
       </div>

       {/* Widget Grid */}
       <div className="grid grid-cols-2 gap-4">
            <WeatherWidget 
                city={user.city || 'تهران'} 
                onLocationClick={openCitySelection} 
                weather={weather}
                loading={weatherLoading}
            />
            <FocusTimerWidget />
            <div className="col-span-2">
                <MoodWidget currentMood={mood} setMood={setMood} />
            </div>
       </div>

       {/* AI Smart Motivation */}
       {aiMessage && (
         <div className="glass-card p-4 rounded-xl flex items-start gap-3 border-r-4 border-r-primary-500 border-t-white/80 border-b-white/50 border-l-white/50 hover:shadow-glow-secondary transition-shadow duration-500">
            <StarIcon className="w-6 h-6 text-yellow-400 flex-shrink-0 drop-shadow-sm" />
            <p className="text-sm text-gray-700 dark:text-gray-300 italic font-medium">"{aiMessage}"</p>
         </div>
       )}

        {/* Progress Section */}
        <div className="glass-card p-5 rounded-2xl">
            <div className="flex justify-between items-center mb-2">
                <span className="font-bold text-gray-700 dark:text-gray-200">پیشرفت روزانه</span>
                <span className="text-primary-600 font-bold">{progressPercentage}٪</span>
            </div>
            <div className="h-4 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden shadow-inner-soft">
                <div 
                    className="h-full bg-gradient-to-l from-primary-400 to-secondary-400 shadow-[0_2px_10px_rgba(20,184,166,0.5)] transition-all duration-1000 ease-out"
                    style={{ width: `${progressPercentage}%` }}
                ></div>
            </div>
        </div>

       {/* Habits List Grid */}
       <div className="space-y-4">
         <h3 className="text-xl font-bold text-gray-800 dark:text-white mt-6 mb-2">عادت‌های من</h3>
         {habits.length === 0 ? (
           <div className="text-center py-10 opacity-50">
             <LeafIcon className="w-16 h-16 mx-auto text-gray-300 mb-2" />
             <p className="font-medium text-gray-500">هنوز عادتی ثبت نشده. شروع کن!</p>
           </div>
         ) : (
            <div className="grid grid-cols-1 gap-4">
                {habits.map(h => (
                    <HabitCard 
                        key={h.id}
                        habit={h}
                        isTodayCompleted={h.completedDates.includes(getTodayDate())}
                        onToggle={toggleHabit}
                        onDelete={deleteHabit}
                    />
                ))}
            </div>
         )}
       </div>
    </div>
  );

  const renderAnalytics = () => {
    // Generate data for the last 7 days
    const last7Days = Array.from({length: 7}, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i)); // 6 days ago to today
        return d;
    });

    const chartData = last7Days.map(date => {
        // Use local time for analytics date matching too for consistency
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;

        if (habits.length === 0) return 0;
        const completedCount = habits.filter(h => h.completedDates.includes(dateStr)).length;
        return Math.round((completedCount / habits.length) * 100);
    });

    const weekDaysShort = last7Days.map(d => 
        new Intl.DateTimeFormat('fa-IR', { weekday: 'short' }).format(d).charAt(0)
    );

    return (
     <div className="space-y-6 pt-4 pb-24">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white">آمار</h2>
        
        {/* Weekly Chart */}
        <div className="glass-card p-6 rounded-2xl">
           <h3 className="text-lg font-semibold mb-4 text-gray-700 dark:text-gray-200">عملکرد ۷ روز گذشته</h3>
           <div className="flex items-end justify-between h-40 gap-2">
              {chartData.map((percentage, i) => (
                <div key={i} className="flex flex-col items-center gap-2 w-full group">
                   <div className="relative w-full h-full flex items-end">
                       <div 
                         className="w-full bg-gradient-to-t from-primary-500 to-primary-300 rounded-t-lg shadow-lg transition-all duration-1000 ease-out group-hover:from-secondary-500 group-hover:to-secondary-300 group-hover:shadow-glow-secondary" 
                         style={{ height: `${Math.max(5, percentage)}%` }} // Min height 5% for visibility
                       ></div>
                   </div>
                   <span className="text-xs font-bold text-gray-400">
                     {weekDaysShort[i]}
                   </span>
                </div>
              ))}
           </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4">
           <div className="glass-card p-4 rounded-xl text-center shadow-sm hover:shadow-glow-primary transition-shadow">
              <div className="text-3xl font-bold text-secondary-500 drop-shadow-sm">{habits.length}</div>
              <div className="text-xs font-bold text-gray-500 mt-1">عادت‌های فعال</div>
           </div>
           <div className="glass-card p-4 rounded-xl text-center shadow-sm hover:shadow-glow-primary transition-shadow">
              <div className="text-3xl font-bold text-orange-500 drop-shadow-sm flex items-center justify-center gap-1">
                <FireIcon className="w-6 h-6" />
                {habits.reduce((acc, h) => Math.max(acc, h.streak), 0)}
              </div>
              <div className="text-xs font-bold text-gray-500 mt-1">بهترین رکورد</div>
           </div>
        </div>
     </div>
    );
  };

  const renderCalendar = () => {
    const today = new Date();
    // Use calendarViewDate instead of today for rendering the grid
    const currentYear = calendarViewDate.getFullYear();
    const currentMonth = calendarViewDate.getMonth(); // 0-indexed
    
    // Navigation handlers
    const nextMonth = () => {
        setCalendarViewDate(new Date(currentYear, currentMonth + 1, 1));
    }
    const prevMonth = () => {
        setCalendarViewDate(new Date(currentYear, currentMonth - 1, 1));
    }
    const goToday = () => {
        setCalendarViewDate(new Date());
    }

    // Helper to convert to Persian digits
    const toPersianDigits = (n: number) => n.toLocaleString('fa-IR');

    // Days in current Gregorian month
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    // First day of the month (0=Sun, ... 6=Sat)
    const firstDayObj = new Date(currentYear, currentMonth, 1);
    const firstDay = firstDayObj.getDay();
    
    // Persian week starts Saturday (6 in JS Date). 
    // Map: Sat(6)->0, Sun(0)->1, Mon(1)->2, ... Fri(5)->6
    const startOffset = (firstDay + 1) % 7;
    
    const weekDays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

    return (
        <div className="space-y-6 pt-4 pb-24 animate-fade-in">
             <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white">تقویم</h2>
                
                {/* Navigation Controls */}
                <div className="flex items-center gap-2 bg-white/50 p-1 rounded-xl shadow-sm">
                    <button onClick={nextMonth} className="p-1 hover:bg-white/50 rounded-lg text-gray-600 dark:text-gray-300">
                        <ChevronLeftIcon className="w-5 h-5" />
                    </button>
                    <span className="text-sm text-gray-700 dark:text-gray-200 font-bold dir-ltr min-w-[100px] text-center">
                        {new Intl.DateTimeFormat('fa-IR', { month: 'long', year: 'numeric', calendar: 'gregory' }).format(calendarViewDate)}
                    </span>
                    <button onClick={prevMonth} className="p-1 hover:bg-white/50 rounded-lg text-gray-600 dark:text-gray-300">
                        <ChevronRightIcon className="w-5 h-5" />
                    </button>
                </div>
             </div>

             <div className="flex justify-end mb-2">
                 <button onClick={goToday} className="text-xs font-bold text-primary-600 hover:text-primary-700 bg-primary-50 px-3 py-1 rounded-full">
                     برو به امروز
                 </button>
             </div>

             <div className="glass-card p-4 rounded-2xl">
                {/* Week Header */}
                <div className="grid grid-cols-7 mb-4">
                    {weekDays.map(d => (
                        <div key={d} className="text-center text-xs font-bold text-gray-400">{d}</div>
                    ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-2">
                    {/* Empty slots for start offset */}
                    {Array.from({ length: startOffset }).map((_, i) => (
                        <div key={`empty-${i}`} />
                    ))}
                    
                    {/* Days */}
                    {Array.from({ length: daysInMonth }).map((_, i) => {
                        const day = i + 1;
                        
                        // Construct ISO date for this specific day to match stored data
                        // Using UTC to match the getTodayDate logic (which uses toISOString)
                        // Fix for calendar coloring: ensure date construction matches storage format
                        const dateObj = new Date(currentYear, currentMonth, day);
                        const y = dateObj.getFullYear();
                        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
                        const d = String(dateObj.getDate()).padStart(2, '0');
                        const dateStr = `${y}-${m}-${d}`;
                        
                        const completedCount = habits.filter(h => h.completedDates.includes(dateStr)).length;
                        const isAll = habits.length > 0 && completedCount === habits.length;
                        const isSome = completedCount > 0;
                        const isToday = day === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear();
                        
                        return (
                            <div key={day} className="flex flex-col items-center gap-1">
                                <div className={`
                                    w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-all relative font-medium
                                    ${isToday 
                                        ? 'bg-gradient-to-br from-primary-400 to-primary-600 text-white shadow-lg shadow-primary-500/30 z-10 scale-110' 
                                        : 'text-gray-700 dark:text-gray-300 hover:bg-white/50'
                                    }
                                    ${isAll && !isToday ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800' : ''}
                                    ${!isToday && !isAll ? 'glass shadow-sm' : ''}
                                `}>
                                    {toPersianDigits(day)}
                                    
                                    {/* Dots for status */}
                                    {!isToday && isSome && (
                                        <div className={`absolute -bottom-1 w-1 h-1 rounded-full ${isAll ? 'bg-green-500' : 'bg-green-300'}`}></div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
             </div>
        </div>
    );
  };

  const renderProfile = () => (
     <div className="space-y-6 pt-4 pb-24">
        {/* Avatar Section */}
        <div className="flex flex-col items-center relative">
           <div className="relative group">
               <div className="w-24 h-24 rounded-full border-4 border-white shadow-xl overflow-hidden mb-4 ring-4 ring-primary-100 dark:ring-primary-900/20">
                  <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
               </div>
               <button 
                onClick={openEditProfile}
                className="absolute bottom-4 -left-2 w-8 h-8 rounded-full btn-primary flex items-center justify-center shadow-lg hover:scale-110 transition-transform"
               >
                 <PencilIcon className="w-4 h-4 text-white" />
               </button>
           </div>
           
           <h2 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
             {user.name}
           </h2>
           <p className="text-gray-500 dark:text-gray-400 text-sm mb-1">{user.city}</p>
           <p className="text-primary-600 dark:text-primary-400 font-bold bg-primary-100 dark:bg-primary-900/30 px-3 py-0.5 rounded-full text-sm">سطح {user.level}</p>
        </div>

        {/* Level Progress */}
        <div className="glass-card p-6 rounded-2xl">
           <div className="flex justify-between text-sm mb-2 font-bold">
              <span className="text-gray-500">پیشرفت تجربه</span>
              <span className="text-gray-700 dark:text-gray-300">{user.xp % 100} / 100</span>
           </div>
           <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden shadow-inner-soft">
              <div className="h-full bg-gradient-to-r from-yellow-300 to-yellow-500 shadow-lg shadow-yellow-400/30" style={{ width: `${user.xp % 100}%` }}></div>
           </div>
        </div>

        {/* Achievements */}
        <div className="glass-card p-6 rounded-2xl">
           <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-gray-800 dark:text-white">
              <TrophyIcon className="w-5 h-5 text-yellow-500" /> دستاوردها
           </h3>
           <div className="space-y-4">
              {user.achievements.map((achievement) => (
                  <div 
                    key={achievement.id}
                    className={`flex items-center gap-4 p-3 rounded-xl border transition-all ${
                        achievement.unlocked 
                        ? 'bg-white/50 dark:bg-black/20 border-white/40 scale-100 hover:shadow-md' 
                        : 'opacity-50 grayscale border-transparent bg-gray-50/50 dark:bg-white/5'
                    }`}
                  >
                     <div className={`w-10 h-10 rounded-full flex items-center justify-center text-2xl shadow-sm ${
                         achievement.unlocked ? 'bg-yellow-100' : 'bg-gray-200 dark:bg-gray-700'
                     }`}>
                         {achievement.icon}
                     </div>
                     <div>
                        <h4 className={`font-bold text-sm ${achievement.unlocked ? 'text-gray-800 dark:text-gray-200' : 'text-gray-500'}`}>
                            {achievement.title}
                        </h4>
                        <p className="text-xs text-gray-500 font-medium">{achievement.description}</p>
                     </div>
                  </div>
              ))}
           </div>
        </div>
     </div>
  );

  return (
    <div className="min-h-screen text-gray-800 dark:text-gray-100 font-sans transition-colors duration-300">
      
      {/* Top Bar */}
      <header className="fixed top-0 left-0 right-0 z-20 glass px-6 py-4 flex justify-between items-center shadow-sm">
        <h1 className="text-xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-l from-primary-600 to-secondary-500">
          عادت‌های من
        </h1>
        <button 
          onClick={() => setDarkMode(!darkMode)}
          className="p-2 rounded-xl btn-secondary transition-colors"
        >
          {darkMode ? <SunIcon className="w-5 h-5 text-yellow-400" /> : <MoonIcon className="w-5 h-5 text-gray-600" />}
        </button>
      </header>

      {/* Main Content Area */}
      <main className="max-w-lg mx-auto pt-24 px-6">
         {view === 'dashboard' && renderDashboard()}
         {view === 'analytics' && renderAnalytics()}
         {view === 'calendar' && renderCalendar()}
         {view === 'profile' && renderProfile()}
      </main>

      {/* In-App Notification Toast */}
      {activeNotification && (
          <NotificationToast 
            message={activeNotification} 
            onClose={() => setActiveNotification(null)} 
          />
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 glass border-t border-white/50 pb-safe pt-2 px-6 z-30 shadow-[0_-5px_20px_rgba(0,0,0,0.02)]">
        <div className="max-w-lg mx-auto flex justify-between items-center h-16 relative">
           <button 
             onClick={() => setView('dashboard')}
             className={`flex flex-col items-center gap-1 transition-all duration-300 ${view === 'dashboard' ? 'text-primary-600 -translate-y-1 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
           >
             <HomeIcon className={`w-6 h-6 ${view === 'dashboard' ? 'fill-primary-100' : ''}`} />
             <span className="text-[10px] font-bold">خانه</span>
           </button>

           <button 
             onClick={() => setView('analytics')}
             className={`flex flex-col items-center gap-1 transition-all duration-300 ${view === 'analytics' ? 'text-primary-600 -translate-y-1 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
           >
             <ChartIcon className={`w-6 h-6 ${view === 'analytics' ? 'fill-primary-100' : ''}`} />
             <span className="text-[10px] font-bold">آمار</span>
           </button>

           <div className="relative -top-8">
              <button 
                onClick={() => setShowNewHabitModal(true)}
                className="w-16 h-16 rounded-full flex items-center justify-center text-white transition-all transform hover:scale-105 active:scale-95 shadow-glow-primary bg-gradient-to-tr from-primary-600 to-primary-400 border-2 border-primary-300"
              >
                <PlusIcon className="w-8 h-8 drop-shadow-md" />
              </button>
           </div>

           <button 
             onClick={() => setView('calendar')} 
             className={`flex flex-col items-center gap-1 transition-all duration-300 ${view === 'calendar' ? 'text-primary-600 -translate-y-1 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
           >
             <CalendarIcon className={`w-6 h-6 ${view === 'calendar' ? 'fill-primary-100' : ''}`} />
             <span className="text-[10px] font-bold">تقویم</span>
           </button>

           <button 
             onClick={() => setView('profile')}
             className={`flex flex-col items-center gap-1 transition-all duration-300 ${view === 'profile' ? 'text-primary-600 -translate-y-1 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
           >
             <UserIcon className={`w-6 h-6 ${view === 'profile' ? 'fill-primary-100' : ''}`} />
             <span className="text-[10px] font-bold">پروفایل</span>
           </button>
        </div>
      </nav>

      {/* New Habit Modal */}
      {showNewHabitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-fade-in">
           <div className="bg-white/90 dark:bg-gray-900/90 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-white/50 dark:border-gray-700 backdrop-blur-xl max-h-[90vh] overflow-y-auto">
              <h3 className="text-xl font-extrabold mb-6 text-gray-800 dark:text-white text-center">ساخت عادت جدید</h3>
              <form onSubmit={createHabit} className="space-y-5">
                 <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">نام عادت</label>
                    <input 
                      type="text" 
                      value={newHabitTitle}
                      onChange={e => setNewHabitTitle(e.target.value)}
                      placeholder="مثلا: ۱۰ صفحه کتاب بخونم"
                      className="w-full p-4 bg-gray-50 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-400 dark:text-white shadow-inner-soft border border-gray-100 dark:border-gray-700 font-medium"
                      autoFocus
                    />
                 </div>

                 <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">دسته‌بندی</label>
                    <div className="grid grid-cols-3 gap-2">
                        {(['health', 'learning', 'mindfulness', 'creativity', 'work'] as HabitCategory[]).map(cat => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setNewHabitCategory(cat)}
                                className={`text-xs font-bold py-2 rounded-lg border-2 transition-all ${newHabitCategory === cat ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-transparent bg-gray-100 text-gray-500'}`}
                            >
                                {cat === 'health' && 'سلامتی'}
                                {cat === 'learning' && 'یادگیری'}
                                {cat === 'mindfulness' && 'ذهن‌آگاهی'}
                                {cat === 'creativity' && 'خلاقیت'}
                                {cat === 'work' && 'کار'}
                            </button>
                        ))}
                    </div>
                 </div>

                 <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">آیکون</label>
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                       {(['leaf', 'water', 'dumbbell', 'book', 'sun', 'moon', 'star'] as HabitIconType[]).map(icon => (
                          <button
                            key={icon}
                            type="button"
                            onClick={() => setNewHabitIcon(icon)}
                            className={`p-3 rounded-xl border-2 transition-all duration-200 flex-shrink-0 ${newHabitIcon === icon ? 'border-primary-500 bg-primary-50 dark:bg-gray-800 scale-110 shadow-sm' : 'border-transparent bg-gray-50 dark:bg-gray-800 text-gray-400 hover:bg-gray-100'}`}
                          >
                            {icon === 'leaf' && <LeafIcon className="w-5 h-5" />}
                            {icon === 'water' && <WaterIcon className="w-5 h-5" />}
                            {icon === 'dumbbell' && <DumbbellIcon className="w-5 h-5" />}
                            {icon === 'book' && <BookIcon className="w-5 h-5" />}
                            {icon === 'sun' && <SunIcon className="w-5 h-5" />}
                            {icon === 'moon' && <MoonIcon className="w-5 h-5" />}
                            {icon === 'star' && <StarIcon className="w-5 h-5" />}
                          </button>
                       ))}
                    </div>
                 </div>

                 <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">یادآور (اختیاری)</label>
                    <input 
                      type="time" 
                      value={newHabitTime}
                      onChange={e => setNewHabitTime(e.target.value)}
                      className="w-full p-4 bg-gray-50 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-400 dark:text-white shadow-inner-soft border border-gray-100 dark:border-gray-700 font-medium"
                    />
                 </div>

                 <div className="flex gap-3 pt-4">
                    <button 
                      type="button" 
                      onClick={() => setShowNewHabitModal(false)}
                      className="flex-1 py-3.5 font-bold btn-secondary"
                    >
                      لغو
                    </button>
                    <button 
                      type="submit" 
                      className="flex-1 py-3.5 font-bold btn-primary"
                    >
                      ایجاد
                    </button>
                 </div>
              </form>
           </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEditProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-fade-in">
           <div className="bg-white/90 dark:bg-gray-900/90 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-white/50 dark:border-gray-700 backdrop-blur-xl">
              <h3 className="text-xl font-extrabold mb-6 text-gray-800 dark:text-white text-center">ویرایش پروفایل</h3>
              <form onSubmit={saveProfile} className="space-y-5">
                 
                 <div className="flex flex-col items-center justify-center mb-6">
                    <div className="w-32 h-32 rounded-full border-4 border-white shadow-lg overflow-hidden mb-4 bg-gray-100 relative group">
                         <img 
                           src={editingAvatarPreview} 
                           alt="Preview" 
                           className="w-full h-full object-cover" 
                         />
                    </div>
                    
                    <div className="flex flex-wrap justify-center gap-2">
                         <input 
                            type="file" 
                            accept="image/*" 
                            ref={fileInputRef} 
                            onChange={handleFileUpload} 
                            className="hidden" 
                         />
                        <button 
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1 hover:bg-gray-300"
                        >
                            <CameraIcon className="w-4 h-4" />
                            گالری
                        </button>
                        <button 
                            type="button"
                            onClick={refreshAvatar}
                            className="px-3 py-1.5 bg-gray-200 dark:bg-gray-700 rounded-lg text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1 hover:bg-gray-300"
                        >
                            <RefreshIcon className="w-4 h-4" />
                            تصادفی
                        </button>
                        <button 
                            type="button"
                            onClick={generateGirlyAvatar}
                            className="px-3 py-1.5 bg-pink-100 dark:bg-pink-900/30 rounded-lg text-xs font-bold text-pink-700 dark:text-pink-300 flex items-center gap-1 hover:bg-pink-200"
                        >
                            <SparklesIcon className="w-4 h-4" />
                            دخترونه
                        </button>
                    </div>
                 </div>

                 <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">نام نمایشی</label>
                    <input 
                      type="text" 
                      value={editingName}
                      onChange={e => setEditingName(e.target.value)}
                      placeholder="نام خود را وارد کنید"
                      className="w-full p-4 bg-gray-50 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-400 dark:text-white shadow-inner-soft border border-gray-100 dark:border-gray-700 font-medium"
                    />
                 </div>

                 <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">شهر</label>
                    <input 
                      type="text" 
                      value={editingCity}
                      onChange={e => setEditingCity(e.target.value)}
                      placeholder="نام شهر خود را وارد کنید (مثلا: شیراز)"
                      className="w-full p-4 bg-gray-50 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-400 dark:text-white shadow-inner-soft border border-gray-100 dark:border-gray-700 font-medium"
                    />
                 </div>

                 <div className="flex gap-3 pt-4">
                    <button 
                      type="button" 
                      onClick={() => setShowEditProfileModal(false)}
                      className="flex-1 py-3.5 font-bold btn-secondary"
                    >
                      لغو
                    </button>
                    <button 
                      type="submit" 
                      className="flex-1 py-3.5 font-bold btn-primary"
                    >
                      ذخیره
                    </button>
                 </div>
              </form>
           </div>
        </div>
      )}

      {/* City Selection Modal */}
      {showCityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md animate-fade-in">
           <div className="bg-white/90 dark:bg-gray-900/90 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-white/50 dark:border-gray-700 backdrop-blur-xl">
              <h3 className="text-xl font-extrabold mb-4 text-gray-800 dark:text-white text-center">انتخاب شهر</h3>
              
              <div className="grid grid-cols-2 gap-2 mb-4">
                  {POPULAR_CITIES.map(city => (
                      <button
                        key={city}
                        onClick={() => selectCity(city)}
                        className={`p-3 rounded-xl font-bold transition-all text-sm ${
                            user.city === city 
                            ? 'bg-primary-500 text-white shadow-lg' 
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                        }`}
                      >
                          {city}
                      </button>
                  ))}
              </div>

              <form onSubmit={saveCustomCity}>
                  <div className="relative mb-4">
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-2">یا نام شهر را وارد کنید</label>
                    <input 
                      type="text" 
                      value={tempCity}
                      onChange={e => setTempCity(e.target.value)}
                      placeholder="نام شهر..."
                      className="w-full p-4 bg-gray-50 dark:bg-gray-800 rounded-xl outline-none focus:ring-2 focus:ring-primary-400 dark:text-white shadow-inner-soft border border-gray-100 dark:border-gray-700 font-medium"
                    />
                  </div>
                  
                  <div className="flex gap-3">
                     <button 
                       type="button"
                       onClick={() => setShowCityModal(false)}
                       className="flex-1 py-3 font-bold btn-secondary"
                     >
                       انصراف
                     </button>
                     <button 
                       type="submit"
                       className="flex-1 py-3 font-bold btn-primary"
                     >
                       تایید
                     </button>
                  </div>
              </form>
           </div>
        </div>
      )}

    </div>
  );
};

export default App;