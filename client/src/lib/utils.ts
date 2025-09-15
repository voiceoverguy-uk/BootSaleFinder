import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Capitalize the first letter of a string
export function capitalizeFirstLetter(string: string): string {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

// Format date to display in a readable format
export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-UK', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

// Format time to display in 12-hour format
export function formatTime(timeString: string): string {
  // Handle time in HH:MM format
  const [hours, minutes] = timeString.split(':').map(Number);
  
  // Convert to 12-hour format
  const period = hours >= 12 ? 'PM' : 'AM';
  const hours12 = hours % 12 || 12;
  
  return `${hours12}:${minutes.toString().padStart(2, '0')} ${period}`;
}

// Calculate distance between two coordinates in miles
export function calculateDistance(
  lat1: number, 
  lon1: number, 
  lat2: number, 
  lon2: number
): number {
  const R = 3958.8; // Earth's radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
}

// Convert degrees to radians
function toRad(degrees: number): number {
  return degrees * Math.PI / 180;
}

// Weekend status for recurring events
export interface WeekendStatus {
  isThisWeekend: boolean;
  status: 'happening-this-weekend' | 'next-weekend' | 'none';
  message: string;
  emoji: string;
}

export function getWeekendStatus(dayOfWeek: string): WeekendStatus {
  const dayMapping = {
    'sunday': 0, 'monday': 1, 'tuesday': 2, 'wednesday': 3, 
    'thursday': 4, 'friday': 5, 'saturday': 6
  };
  
  const normalizedDay = dayOfWeek.toLowerCase();
  const eventDay = dayMapping[normalizedDay as keyof typeof dayMapping];
  
  // If invalid day, return none
  if (eventDay === undefined) {
    return {
      isThisWeekend: false,
      status: 'none',
      message: '',
      emoji: ''
    };
  }
  
  // Get current UK time (Europe/London timezone)
  const now = new Date();
  const ukTime = new Date(now.toLocaleString("en-US", {timeZone: "Europe/London"}));
  const today = ukTime.getDay(); // 0 = Sunday, 6 = Saturday
  const currentHour = ukTime.getHours();
  
  // Saturday (6) and Sunday (0) are weekend days
  const isWeekendEvent = eventDay === 0 || eventDay === 6;
  
  if (!isWeekendEvent) {
    return {
      isThisWeekend: false,
      status: 'none',
      message: '',
      emoji: ''
    };
  }
  
  // Check if it's happening this weekend
  if (eventDay === 6) { // Saturday event
    if (today < 6) {
      // It's before Saturday this week - happening this weekend
      return {
        isThisWeekend: true,
        status: 'happening-this-weekend',
        message: 'Happening this Saturday',
        emoji: '✅'
      };
    } else if (today === 6) {
      // It's Saturday - check if event might still be running
      if (currentHour < 16) { // Before 4 PM, likely still on
        return {
          isThisWeekend: true,
          status: 'happening-this-weekend',
          message: 'Happening today',
          emoji: '🔥'
        };
      } else {
        // Late Saturday, probably over - next weekend
        return {
          isThisWeekend: false,
          status: 'next-weekend',
          message: 'Next Saturday',
          emoji: '🕓'
        };
      }
    } else {
      // It's Sunday, so Saturday was yesterday - next weekend
      return {
        isThisWeekend: false,
        status: 'next-weekend',
        message: 'Next Saturday',
        emoji: '🕓'
      };
    }
  } else { // Sunday event (eventDay === 0)
    if (today === 0) {
      // It's Sunday - check if event might still be running
      if (currentHour < 16) { // Before 4 PM, likely still on
        return {
          isThisWeekend: true,
          status: 'happening-this-weekend',
          message: 'Happening today',
          emoji: '🔥'
        };
      } else {
        // Late Sunday, probably over - next weekend
        return {
          isThisWeekend: false,
          status: 'next-weekend',
          message: 'Next Sunday',
          emoji: '🕓'
        };
      }
    } else if (today < 7) {
      // It's Monday through Saturday, so Sunday is coming this weekend
      if (today === 6) {
        // It's Saturday, Sunday is tomorrow
        return {
          isThisWeekend: true,
          status: 'happening-this-weekend',
          message: 'Happening tomorrow',
          emoji: '⭐'
        };
      } else {
        // It's Monday-Friday, Sunday is this weekend
        return {
          isThisWeekend: true,
          status: 'happening-this-weekend',
          message: 'Happening this Sunday',
          emoji: '✅'
        };
      }
    }
  }
  
  // Fallback
  return {
    isThisWeekend: false,
    status: 'none',
    message: '',
    emoji: ''
  };
}
