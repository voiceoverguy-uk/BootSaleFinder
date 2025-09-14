import { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, CloudSnow, CloudLightning, Wind, Loader2 } from 'lucide-react';

interface WeekendWeatherProps {
  location: string;
}

interface WeatherData {
  main: {
    temp: number;
  };
  weather: Array<{
    id: number;
    main: string;
    description: string;
  }>;
  forecast_meta?: {
    target_day?: string;
    target_date?: string;
  };
}

// Compact single-line version for homepage
export function CompactWeekendWeather({ location }: WeekendWeatherProps) {
  const [saturdayWeather, setSaturdayWeather] = useState<WeatherData | null>(null);
  const [sundayWeather, setSundayWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchWeekendWeather = async () => {
      if (!location) return;
      
      setLoading(true);
      setSaturdayWeather(null);
      setSundayWeather(null);
      
      try {
        const [satResponse, sunResponse] = await Promise.all([
          fetch(`/api/weather?location=${encodeURIComponent(location)}&dayOfWeek=saturday`),
          fetch(`/api/weather?location=${encodeURIComponent(location)}&dayOfWeek=sunday`)
        ]);
        
        if (satResponse.ok) {
          const satData = await satResponse.json();
          setSaturdayWeather(satData);
        }
        
        if (sunResponse.ok) {
          const sunData = await sunResponse.json();
          setSundayWeather(sunData);
        }
      } catch (err) {
        console.error('Error fetching weekend weather:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchWeekendWeather();
  }, [location]);

  const getWeatherIcon = (weatherId: number) => {
    const iconClass = "h-5 w-5";
    if (weatherId >= 200 && weatherId < 300) {
      return <CloudLightning className={`${iconClass} text-blue-200`} />;
    } else if (weatherId >= 300 && weatherId < 600) {
      return <CloudRain className={`${iconClass} text-blue-200`} />;
    } else if (weatherId >= 600 && weatherId < 700) {
      return <CloudSnow className={`${iconClass} text-blue-200`} />;
    } else if (weatherId >= 700 && weatherId < 800) {
      return <Wind className={`${iconClass} text-blue-200`} />;
    } else if (weatherId === 800) {
      return <Sun className={`${iconClass} text-yellow-300`} />;
    } else {
      return <Cloud className={`${iconClass} text-blue-200`} />;
    }
  };

  if (!location) return null;

  if (loading) {
    return (
      <div className="flex items-center justify-center text-white/80 text-sm mb-2" data-testid="weekend-weather-loading">
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        <span>Loading weekend weather...</span>
      </div>
    );
  }

  // Only show if we have at least one day of weather data
  if (!saturdayWeather && !sundayWeather) {
    return null;
  }

  return (
    <div className="flex items-center justify-center text-white text-base font-semibold mb-3 bg-white/10 rounded-lg px-4 py-2 border border-red-400/60 backdrop-blur-sm" data-testid="compact-weekend-weather">
      <span className="mr-4 text-white/90">Weekend weather:</span>
      
      {saturdayWeather && (
        <div className="flex items-center mr-5" data-testid="compact-saturday-weather">
          {getWeatherIcon(saturdayWeather.weather[0].id)}
          <span className="ml-2 font-bold">Sat {Math.round(saturdayWeather.main.temp - 273.15)}°C</span>
        </div>
      )}

      {sundayWeather && (
        <div className="flex items-center" data-testid="compact-sunday-weather">
          {getWeatherIcon(sundayWeather.weather[0].id)}
          <span className="ml-2 font-bold">Sun {Math.round(sundayWeather.main.temp - 273.15)}°C</span>
        </div>
      )}
    </div>
  );
}

// Original card-based version for search results
export function WeekendWeather({ location }: WeekendWeatherProps) {
  const [saturdayWeather, setSaturdayWeather] = useState<WeatherData | null>(null);
  const [sundayWeather, setSundayWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchWeekendWeather = async () => {
      if (!location) return;
      
      setLoading(true);
      setError(null);
      // Clear previous weather data to avoid stale data
      setSaturdayWeather(null);
      setSundayWeather(null);
      
      try {
        const [satResponse, sunResponse] = await Promise.all([
          fetch(`/api/weather?location=${encodeURIComponent(location)}&dayOfWeek=saturday`),
          fetch(`/api/weather?location=${encodeURIComponent(location)}&dayOfWeek=sunday`)
        ]);
        
        // Handle each day independently
        if (satResponse.ok) {
          const satData = await satResponse.json();
          setSaturdayWeather(satData);
        }
        
        if (sunResponse.ok) {
          const sunData = await sunResponse.json();
          setSundayWeather(sunData);
        }
      } catch (err) {
        console.error('Error fetching weekend weather:', err);
        setError('Could not load weekend weather');
      } finally {
        setLoading(false);
      }
    };

    fetchWeekendWeather();
  }, [location]);

  const getWeatherIcon = (weatherId: number) => {
    const iconClass = "h-6 w-6";
    if (weatherId >= 200 && weatherId < 300) {
      return <CloudLightning className={`${iconClass} text-blue-600`} />;
    } else if (weatherId >= 300 && weatherId < 600) {
      return <CloudRain className={`${iconClass} text-blue-600`} />;
    } else if (weatherId >= 600 && weatherId < 700) {
      return <CloudSnow className={`${iconClass} text-blue-600`} />;
    } else if (weatherId >= 700 && weatherId < 800) {
      return <Wind className={`${iconClass} text-blue-600`} />;
    } else if (weatherId === 800) {
      return <Sun className={`${iconClass} text-yellow-500`} />;
    } else {
      return <Cloud className={`${iconClass} text-blue-600`} />;
    }
  };

  if (!location) return null;

  if (loading) {
    return (
      <div className="mt-4 bg-gray-50 rounded-lg p-4 border border-gray-200">
        <div className="flex items-center justify-center">
          <Loader2 className="h-5 w-5 text-gray-500 animate-spin mr-2" />
          <p className="text-sm text-gray-600">Loading weekend weather...</p>
        </div>
      </div>
    );
  }

  // Only show if we have at least one day of weather data
  if (!saturdayWeather && !sundayWeather) {
    return null;
  }

  return (
    <div className="mt-4 bg-gray-50 rounded-lg p-4 border border-gray-200" data-testid="weekend-weather">
      <h3 className="text-sm font-medium text-gray-700 mb-3">Weekend Weather for {location}</h3>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Saturday */}
        {saturdayWeather && (
          <div className="flex items-center space-x-3 bg-white rounded-lg p-3 border border-gray-100" data-testid="saturday-weather">
            <div className="flex-shrink-0">
              {getWeatherIcon(saturdayWeather.weather[0].id)}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">Saturday</p>
              <p className="text-lg font-bold text-gray-900">{Math.round(saturdayWeather.main.temp - 273.15)}°C</p>
              <p className="text-xs text-gray-600 capitalize">{saturdayWeather.weather[0].description}</p>
            </div>
          </div>
        )}

        {/* Sunday */}
        {sundayWeather && (
          <div className="flex items-center space-x-3 bg-white rounded-lg p-3 border border-gray-100" data-testid="sunday-weather">
            <div className="flex-shrink-0">
              {getWeatherIcon(sundayWeather.weather[0].id)}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-900">Sunday</p>
              <p className="text-lg font-bold text-gray-900">{Math.round(sundayWeather.main.temp - 273.15)}°C</p>
              <p className="text-xs text-gray-600 capitalize">{sundayWeather.weather[0].description}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}