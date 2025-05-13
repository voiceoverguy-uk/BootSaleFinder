import { useState, useEffect } from 'react';
import { Cloud, Sun, CloudRain, CloudSnow, CloudLightning, Wind, Loader2 } from 'lucide-react';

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

  return (
    <div className="bg-blue-50 rounded-lg p-4">
      <div className="flex items-center mb-3">
        <Cloud className="h-5 w-5 mr-2 text-blue-600" />
        <h2 className="font-heading text-lg font-semibold text-blue-700">Weather Forecast</h2>
      </div>
      
      <div className="flex items-center mb-3">
        {getWeatherIcon(weather.id)}
        <div className="ml-3">
          <p className="text-lg font-bold text-blue-800">{tempInCelsius}°C</p>
          <p className="text-sm text-blue-700 capitalize">{weather.description}</p>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-2 text-xs text-blue-700">
        <div>
          <span className="font-medium">Feels like:</span> {feelsLike}°C
        </div>
        <div>
          <span className="font-medium">Humidity:</span> {weatherData.main.humidity}%
        </div>
        <div>
          <span className="font-medium">Wind:</span> {Math.round(weatherData.wind.speed * 3.6)} km/h
        </div>
        <div>
          <span className="font-medium">Location:</span> {weatherData.name}
        </div>
      </div>
      
      <p className="mt-3 text-xs text-blue-600 border-t border-blue-100 pt-2">
        Current weather for {location}. 
        Check forecast for {dayOfWeek} before heading out.
      </p>
    </div>
  );
}