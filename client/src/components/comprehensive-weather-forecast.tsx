import { useState, useEffect } from 'react';
import { 
  Cloud, Sun, CloudRain, CloudSnow, CloudLightning, Wind, Loader2, 
  AlertTriangle, Star, Clock, Thermometer, Droplets, Eye, 
  MapPin, ChevronDown, ChevronUp, TrendingUp, TrendingDown
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';

interface ComprehensiveWeatherForecastProps {
  location: string;
  dayOfWeek: string;
  saleDate?: string; // ISO date string for the car boot sale
  latitude?: number | null; // Precise coordinates from the listing
  longitude?: number | null; // Precise coordinates from the listing
}

interface WeatherKitSummary {
  tempC: number;
  tempMaxC?: number;
  tempMinC?: number;
  feelsLikeC?: number;
  conditionCode: string;
  iconId: number;
  precipitationChance?: number;
  windSpeedMph?: number;
  humidity?: number;
  uvIndex?: number;
  visibility?: number;
  sunrise?: string;
  sunset?: string;
  forecast_meta: {
    is_forecast: boolean;
    target_day?: string;
    source: string;
    message?: string;
  };
}

interface HourlyForecast {
  time: string;
  tempC: number;
  feelsLikeC: number;
  conditionCode: string;
  iconId: number;
  precipitationMm: number;
  precipitationChance: number;
  windMph: number;
  windDirection: number;
  humidity: number;
  uvIndex: number;
}

interface HourlyResponse {
  hours: HourlyForecast[];
  meta: {
    source: string;
    timezone: string;
    count: number;
    message?: string;
  };
}

interface NextHourResponse {
  summary: string;
  minutes: Array<{
    time: string;
    precipitationChance: number;
    precipitationIntensity: number;
  }>;
  meta: {
    source: string;
    timezone: string;
    message?: string;
  };
}

// Helper function to get coordinates from location name
async function getCoordinatesFromLocation(location: string): Promise<{ lat: number; lon: number } | null> {
  try {
    const commonCities: { [key: string]: { lat: number; lon: number } } = {
      'london': { lat: 51.5074, lon: -0.1278 },
      'manchester': { lat: 53.4808, lon: -2.2426 },
      'birmingham': { lat: 52.4862, lon: -1.8904 },
      'leeds': { lat: 53.8008, lon: -1.5491 },
      'glasgow': { lat: 55.8642, lon: -4.2518 },
      'liverpool': { lat: 53.4084, lon: -2.9916 },
      'edinburgh': { lat: 55.9533, lon: -3.1883 },
      'bristol': { lat: 51.4545, lon: -2.5879 },
      'newcastle': { lat: 54.9783, lon: -1.6178 },
      'sheffield': { lat: 53.3811, lon: -1.4701 },
      'nottingham': { lat: 52.9548, lon: -1.1581 },
      'cardiff': { lat: 51.4816, lon: -3.1791 },
      'coventry': { lat: 52.4068, lon: -1.5197 },
      'leicester': { lat: 52.6369, lon: -1.1398 },
      'bradford': { lat: 53.7960, lon: -1.7594 },
      'belfast': { lat: 54.5973, lon: -5.9301 },
      'plymouth': { lat: 50.3755, lon: -4.1427 },
      'wakefield': { lat: 53.6833, lon: -1.5000 },
      'stoke': { lat: 53.0027, lon: -2.1794 },
      'derby': { lat: 52.9225, lon: -1.4746 }
    };

    const cityKey = location.toLowerCase().split(',')[0].trim();
    if (commonCities[cityKey]) {
      return commonCities[cityKey];
    }

    // Default to Leeds if location not found
    return { lat: 53.8008, lon: -1.5491 };
  } catch (error) {
    console.error('Error getting coordinates:', error);
    return { lat: 53.8008, lon: -1.5491 };
  }
}

export function ComprehensiveWeatherForecast({ location, dayOfWeek, saleDate, latitude, longitude }: ComprehensiveWeatherForecastProps) {
  const [coordinates, setCoordinates] = useState<{ lat: number; lon: number } | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  // Get coordinates when location or precise coordinates change
  useEffect(() => {
    // Prioritize precise coordinates if available
    if (latitude != null && longitude != null) {
      console.log(`Using precise coordinates for ${location}: ${latitude}, ${longitude}`);
      setCoordinates({ lat: latitude, lon: longitude });
    } else if (location && location.length > 2) {
      console.log(`Falling back to location lookup for: ${location}`);
      getCoordinatesFromLocation(location).then(setCoordinates);
    }
  }, [location, latitude, longitude]);

  // Fetch weather summary using WeatherKit
  const { data: summary, isLoading: summaryLoading } = useQuery<WeatherKitSummary>({
    queryKey: ['/api/weatherkit/summary', coordinates?.lat, coordinates?.lon, dayOfWeek],
    queryFn: async () => {
      if (!coordinates) throw new Error('No coordinates available');
      const response = await fetch(`/api/weatherkit/summary?lat=${coordinates.lat}&lon=${coordinates.lon}&dayOfWeek=${dayOfWeek}`);
      if (!response.ok) throw new Error('Failed to fetch weather summary');
      return response.json();
    },
    enabled: !!coordinates && !!dayOfWeek,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch hourly weather for detailed breakdown
  const { data: hourlyData, isLoading: hourlyLoading } = useQuery<HourlyResponse>({
    queryKey: ['/api/weatherkit/hourly', coordinates?.lat, coordinates?.lon],
    queryFn: async () => {
      if (!coordinates) throw new Error('No coordinates available');
      const response = await fetch(`/api/weatherkit/hourly?lat=${coordinates.lat}&lon=${coordinates.lon}`);
      if (!response.ok) throw new Error('Failed to fetch hourly weather');
      return response.json();
    },
    enabled: !!coordinates,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch next hour precipitation data when there's significant rain expected
  const shouldFetchNextHour = summary && summary.precipitationChance && summary.precipitationChance > 30;
  const { data: nextHourData, isLoading: nextHourLoading } = useQuery<NextHourResponse>({
    queryKey: ['/api/weatherkit/next-hour', coordinates?.lat, coordinates?.lon],
    queryFn: async () => {
      if (!coordinates) throw new Error('No coordinates available');
      const response = await fetch(`/api/weatherkit/next-hour?lat=${coordinates.lat}&lon=${coordinates.lon}`);
      if (!response.ok) throw new Error('Failed to fetch next hour weather');
      return response.json();
    },
    enabled: !!coordinates && !!shouldFetchNextHour,
    staleTime: 2 * 60 * 1000, // 2 minutes for precipitation data
  });

  const getWeatherIcon = (weatherId: number) => {
    const iconClass = "h-6 w-6";
    if (weatherId >= 200 && weatherId < 300) {
      return <CloudLightning className={`${iconClass} text-yellow-500`} />;
    } else if (weatherId >= 300 && weatherId < 600) {
      return <CloudRain className={`${iconClass} text-blue-500`} />;
    } else if (weatherId >= 600 && weatherId < 700) {
      return <CloudSnow className={`${iconClass} text-blue-300`} />;
    } else if (weatherId >= 700 && weatherId < 800) {
      return <Wind className={`${iconClass} text-gray-500`} />;
    } else if (weatherId === 800) {
      return <Sun className={`${iconClass} text-yellow-500`} />;
    } else {
      return <Cloud className={`${iconClass} text-gray-500`} />;
    }
  };

  const formatTime = (timeString: string) => {
    const date = new Date(timeString);
    return date.toLocaleTimeString('en-GB', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  const getWeatherConditionText = (iconId: number) => {
    if (iconId >= 200 && iconId < 300) return 'Thunderstorms';
    if (iconId >= 300 && iconId < 600) return 'Rain';
    if (iconId >= 600 && iconId < 700) return 'Snow';
    if (iconId >= 700 && iconId < 800) return 'Atmospheric';
    if (iconId === 800) return 'Clear';
    return 'Cloudy';
  };

  // Generate weather alerts and recommendations
  const generateWeatherAlerts = () => {
    if (!summary) return { alerts: [], recommendations: [] };

    const alerts: Array<{ type: 'warning' | 'info'; message: string }> = [];
    const recommendations: string[] = [];

    // Temperature alerts
    if (summary.tempC < 5) {
      alerts.push({ type: 'warning', message: 'Very cold conditions - dress warmly and consider hot drinks' });
    } else if (summary.tempC > 25) {
      alerts.push({ type: 'info', message: 'Warm weather - bring sun protection and stay hydrated' });
    }

    // Wind alerts
    if (summary.windSpeedMph && summary.windSpeedMph > 20) {
      alerts.push({ type: 'warning', message: 'Strong winds expected - secure loose items and consider wind protection' });
    }

    // Precipitation alerts
    if (summary.precipitationChance && summary.precipitationChance > 60) {
      alerts.push({ type: 'warning', message: 'High chance of rain - bring waterproof clothing and consider covered areas' });
    }

    // Generate time recommendations based on hourly data
    if (hourlyData && hourlyData.hours.length > 0) {
      const morningHours = hourlyData.hours.filter(h => {
        const hour = new Date(h.time).getHours();
        return hour >= 6 && hour <= 12;
      });

      const afternoonHours = hourlyData.hours.filter(h => {
        const hour = new Date(h.time).getHours();
        return hour >= 12 && hour <= 18;
      });

      // Find best times (low precipitation, moderate temperatures)
      const bestMorningHour = morningHours.reduce((best, current) => {
        const currentScore = (current.precipitationChance * -1) + (25 - Math.abs(current.tempC - 15));
        const bestScore = (best.precipitationChance * -1) + (25 - Math.abs(best.tempC - 15));
        return currentScore > bestScore ? current : best;
      });

      const bestAfternoonHour = afternoonHours.length > 0 ? afternoonHours.reduce((best, current) => {
        const currentScore = (current.precipitationChance * -1) + (25 - Math.abs(current.tempC - 15));
        const bestScore = (best.precipitationChance * -1) + (25 - Math.abs(best.tempC - 15));
        return currentScore > bestScore ? current : best;
      }) : null;

      if (bestMorningHour) {
        recommendations.push(`Best morning time: ${formatTime(bestMorningHour.time)} (${bestMorningHour.tempC}°C, ${bestMorningHour.precipitationChance}% rain chance)`);
      }

      if (bestAfternoonHour) {
        recommendations.push(`Best afternoon time: ${formatTime(bestAfternoonHour.time)} (${bestAfternoonHour.tempC}°C, ${bestAfternoonHour.precipitationChance}% rain chance)`);
      }
    }

    return { alerts, recommendations };
  };

  const { alerts, recommendations } = generateWeatherAlerts();

  if (!location) return null;

  const loading = summaryLoading || hourlyLoading;

  if (loading) {
    return (
      <Card className="w-full" data-testid="comprehensive-weather-loading">
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mr-3" />
            <span className="text-lg">Loading comprehensive weather forecast...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!summary) {
    return (
      <Card className="w-full border-red-200" data-testid="comprehensive-weather-error">
        <CardContent className="p-6">
          <div className="flex items-center text-red-600">
            <AlertTriangle className="h-6 w-6 mr-2" />
            <span>Weather data unavailable for this location</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full shadow-lg" data-testid="comprehensive-weather-forecast">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl font-bold flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            Weather Forecast for {dayOfWeek.charAt(0).toUpperCase() + dayOfWeek.slice(1)}
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
            data-testid="button-toggle-weather-details"
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Main Weather Summary */}
        <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4">
          <div className="flex items-center gap-4">
            <div className="text-primary">
              {getWeatherIcon(summary.iconId)}
            </div>
            <div>
              <div className="text-3xl font-bold text-gray-900">{summary.tempC}°C</div>
              <div className="text-sm text-gray-600">{getWeatherConditionText(summary.iconId)}</div>
              {summary.tempMaxC && summary.tempMinC && (
                <div className="text-sm text-gray-500">
                  High {summary.tempMaxC}° / Low {summary.tempMinC}°
                </div>
              )}
            </div>
          </div>
          <div className="text-right space-y-1 text-sm">
            {summary.feelsLikeC && (
              <div className="flex items-center gap-1">
                <Thermometer className="h-4 w-4 text-orange-500" />
                <span>Feels like {summary.feelsLikeC}°C</span>
              </div>
            )}
            {summary.precipitationChance !== undefined && (
              <div className="flex items-center gap-1">
                <Droplets className="h-4 w-4 text-blue-500" />
                <span>{summary.precipitationChance}% rain</span>
              </div>
            )}
            {summary.windSpeedMph && (
              <div className="flex items-center gap-1">
                <Wind className="h-4 w-4 text-gray-500" />
                <span>{summary.windSpeedMph} mph</span>
              </div>
            )}
          </div>
        </div>

        {/* Weather Service Fallback Notice */}
        {summary.forecast_meta?.message && (summary.forecast_meta.source.includes('fallback') || summary.forecast_meta.source.includes('error')) && (
          <Alert className="border-yellow-200 bg-yellow-50" data-testid="weather-service-fallback-notice">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              <div className="font-medium mb-1">Weather Service Notice</div>
              <div>{summary.forecast_meta.message}</div>
            </AlertDescription>
          </Alert>
        )}

        {/* Weather Alerts */}
        {alerts.length > 0 && (
          <div className="space-y-2">
            {alerts.map((alert, index) => (
              <Alert key={index} className={alert.type === 'warning' ? 'border-orange-200 bg-orange-50' : 'border-blue-200 bg-blue-50'}>
                <AlertTriangle className={`h-4 w-4 ${alert.type === 'warning' ? 'text-orange-600' : 'text-blue-600'}`} />
                <AlertDescription className={alert.type === 'warning' ? 'text-orange-800' : 'text-blue-800'}>
                  {alert.message}
                </AlertDescription>
              </Alert>
            ))}
          </div>
        )}

        {/* Best Time Recommendations */}
        {recommendations.length > 0 && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <h3 className="font-semibold text-green-800 mb-2 flex items-center gap-2">
              <Star className="h-4 w-4" />
              Best Times to Visit
            </h3>
            <div className="space-y-1">
              {recommendations.map((rec, index) => (
                <div key={index} className="text-sm text-green-700">{rec}</div>
              ))}
            </div>
          </div>
        )}

        {isExpanded && (
          <>
            <Separator />
            
            {/* Hourly Breakdown */}
            {hourlyData && hourlyData.hours.length > 0 && (
              <div>
                <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                  <Clock className="h-5 w-5 text-primary" />
                  Hourly Forecast (Next 12 Hours)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {hourlyData.hours.slice(0, 12).map((hour, index) => (
                    <div 
                      key={index}
                      className={`p-3 rounded-lg border transition-all cursor-pointer ${
                        selectedTime === hour.time 
                          ? 'border-primary bg-primary/5' 
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setSelectedTime(selectedTime === hour.time ? null : hour.time)}
                      data-testid={`hourly-forecast-${index}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm">{formatTime(hour.time)}</span>
                        <div className="text-primary">{getWeatherIcon(hour.iconId)}</div>
                      </div>
                      <div className="space-y-1 text-sm">
                        <div className="font-medium">{hour.tempC}°C</div>
                        <div className="text-gray-600 text-xs">Feels {hour.feelsLikeC}°</div>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <span>{hour.precipitationChance}% rain</span>
                          <span>{hour.windMph} mph</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {selectedTime && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg border">
                    {(() => {
                      const selectedHour = hourlyData.hours.find(h => h.time === selectedTime);
                      if (!selectedHour) return null;
                      
                      return (
                        <div>
                          <h4 className="font-medium mb-3">Detailed conditions for {formatTime(selectedTime)}</h4>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="text-gray-600">Temperature:</span>
                              <div className="font-medium">{selectedHour.tempC}°C (feels {selectedHour.feelsLikeC}°)</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Precipitation:</span>
                              <div className="font-medium">{selectedHour.precipitationChance}% ({selectedHour.precipitationMm}mm)</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Wind:</span>
                              <div className="font-medium">{selectedHour.windMph} mph ({selectedHour.windDirection}°)</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Humidity:</span>
                              <div className="font-medium">{selectedHour.humidity}% (UV: {selectedHour.uvIndex})</div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* Minute-by-Minute Precipitation (when relevant) */}
            {nextHourData && shouldFetchNextHour && (
              <>
                <Separator />
                <div>
                  <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                    <Droplets className="h-5 w-5 text-blue-500" />
                    Next Hour Precipitation
                  </h3>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-blue-800 mb-3">{nextHourData.summary}</p>
                    <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                      {nextHourData.minutes.slice(0, 12).map((minute, index) => (
                        <div key={index} className="text-center">
                          <div className="text-xs text-blue-600">{formatTime(minute.time)}</div>
                          <div className="text-xs font-medium">{minute.precipitationChance}%</div>
                          <div className="h-1 bg-blue-200 rounded mt-1">
                            <div 
                              className="h-full bg-blue-500 rounded"
                              style={{ width: `${minute.precipitationChance}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Additional Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t">
              {summary.humidity !== undefined && (
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{summary.humidity}%</div>
                  <div className="text-sm text-gray-600">Humidity</div>
                </div>
              )}
              {summary.uvIndex !== undefined && (
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">{summary.uvIndex}</div>
                  <div className="text-sm text-gray-600">UV Index</div>
                </div>
              )}
              {summary.visibility !== undefined && (
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-600">{summary.visibility}km</div>
                  <div className="text-sm text-gray-600">Visibility</div>
                </div>
              )}
              {summary.sunrise && (
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">{formatTime(summary.sunrise)}</div>
                  <div className="text-sm text-gray-600">Sunrise</div>
                </div>
              )}
            </div>

            {/* Apple Weather Attribution */}
            <div className="text-xs text-gray-500 text-center mt-6 pt-4 border-t border-gray-200">
              Weather data provided by <span className="font-medium">Apple Weather</span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}