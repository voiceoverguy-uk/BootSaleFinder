import { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, CloudSnow, CloudLightning, Wind, Loader2 } from 'lucide-react';
import { capitalizeFirstLetter } from '@/lib/utils';

interface WeatherForecastProps {
  location: string;
  dayOfWeek: string;
}

interface WeatherData {
  main: {
    temp: number;
    feels_like: number;
    humidity: number;
  };
  weather: Array<{
    id: number;
    main: string;
    description: string;
    icon: string;
  }>;
  wind: {
    speed: number;
  };
  name: string;
  // Forecast metadata fields (added by our server)
  forecast_meta?: {
    is_forecast: boolean;
    target_day?: string;
    target_date?: string;
    message: string;
  };
  // For 5-day forecast data
  dt_txt?: string;
}

export function WeatherForecast({ location, dayOfWeek }: WeatherForecastProps) {
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchWeather = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Get weather for the specific day of the week if provided
        const url = `/api/weather?location=${encodeURIComponent(location)}${
          dayOfWeek ? `&dayOfWeek=${encodeURIComponent(dayOfWeek)}` : ''
        }`;
        
        console.log('Fetching weather for:', location, dayOfWeek ? `on ${dayOfWeek}` : '');
        
        const response = await fetch(url);
        
        if (!response.ok) {
          throw new Error(`Weather API error: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Weather data received:', data);
        setWeatherData(data);
      } catch (err) {
        console.error('Error fetching weather data:', err);
        setError('Could not load weather data');
      } finally {
        setLoading(false);
      }
    };

    if (location) {
      fetchWeather();
    }
  }, [location, dayOfWeek]);

  const getWeatherIcon = (weatherId: number) => {
    // Weather condition codes: https://openweathermap.org/weather-conditions
    if (weatherId >= 200 && weatherId < 300) {
      return <CloudLightning className="h-10 w-10 text-blue-600" />;
    } else if (weatherId >= 300 && weatherId < 600) {
      return <CloudRain className="h-10 w-10 text-blue-600" />;
    } else if (weatherId >= 600 && weatherId < 700) {
      return <CloudSnow className="h-10 w-10 text-blue-600" />;
    } else if (weatherId >= 700 && weatherId < 800) {
      return <Wind className="h-10 w-10 text-blue-600" />;
    } else if (weatherId === 800) {
      return <Sun className="h-10 w-10 text-yellow-500" />;
    } else {
      return <Cloud className="h-10 w-10 text-blue-600" />;
    }
  };

  if (loading) {
    return (
      <div className="bg-blue-50 rounded-lg p-4 flex flex-col items-center justify-center min-h-[180px]">
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin mb-2" />
        <p className="text-blue-700 text-sm">Loading weather forecast...</p>
      </div>
    );
  }

  if (error || !weatherData) {
    return (
      <div className="bg-blue-50 rounded-lg p-4">
        <div className="flex items-center mb-2">
          <Cloud className="h-5 w-5 mr-2 text-blue-600" />
          <h2 className="font-heading text-lg font-semibold text-blue-700">Weather</h2>
        </div>
        <p className="text-sm text-blue-700">
          Weather data for {location} is currently unavailable.
        </p>
      </div>
    );
  }

  // Convert temperature from Kelvin to Celsius
  const tempInCelsius = Math.round(weatherData.main.temp - 273.15);
  const feelsLike = Math.round(weatherData.main.feels_like - 273.15);

  const weather = weatherData.weather[0];

  // Format date if we have one from forecast
  let formattedDate = '';
  if (weatherData.forecast_meta?.target_date) {
    const dateParts = weatherData.forecast_meta.target_date.split('-');
    if (dateParts.length === 3) {
      const date = new Date(
        parseInt(dateParts[0]), 
        parseInt(dateParts[1]) - 1, // Month is 0-indexed
        parseInt(dateParts[2])
      );
      formattedDate = date.toLocaleDateString('en-GB', { 
        weekday: 'long',
        day: 'numeric', 
        month: 'long' 
      });
    }
  }
  
  // Determine if this is an actual forecast or current weather
  const isForecast = weatherData.forecast_meta?.is_forecast === true;
  
  // Determine the title of the weather card
  const weatherTitle = isForecast 
    ? `Weather Forecast for ${capitalizeFirstLetter(dayOfWeek)}`
    : `Current Weather in ${weatherData.name}`;
    
  return (
    <div className="bg-blue-50 rounded-lg p-2 border border-blue-100">
      <div className="flex justify-between items-center">
        {/* Left side - weather icon and temperature */}
        <div className="flex items-center">
          <div className="mr-1 text-blue-600" style={{ width: '24px', height: '24px' }}>
            {getWeatherIcon(weather.id)}
          </div>
          <div>
            <p className="text-base font-bold text-blue-800 leading-tight">{tempInCelsius}°C</p>
            <p className="text-xs text-blue-700 capitalize leading-tight">{weather.description}</p>
          </div>
        </div>
        
        {/* Right side - compact details */}
        <div className="text-right text-xs text-blue-700 leading-tight space-y-0">
          <p><span className="font-medium">Feels:</span> {feelsLike}°C</p>
          <p><span className="font-medium">Wind:</span> {Math.round(weatherData.wind.speed * 3.6)} km/h</p>
          <p><span className="font-medium">Humidity:</span> {weatherData.main.humidity}%</p>
        </div>
      </div>
      
      {/* Date indicator and forecast info - single line if possible */}
      <div className="flex justify-between items-center text-xs mt-1">
        {isForecast && formattedDate && (
          <span className="font-medium text-blue-800">{formattedDate}</span>
        )}
        <span className="text-blue-600 text-xs">
          {weatherData.forecast_meta?.is_forecast ? 'Forecast' : 'Current weather'}
        </span>
      </div>
    </div>
  );
}