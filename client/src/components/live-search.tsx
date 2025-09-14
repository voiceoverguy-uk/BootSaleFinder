import { useState } from 'react';
import { useLocation } from 'wouter';
import { LiveSearchInput } from './live-search-input';
import { Slider } from '@/components/ui/slider';
import { WeekendWeather } from './weekend-weather';

export function LiveSearch() {
  const [location, setLocation] = useState('');
  const [radius, setRadius] = useState(10);
  const [, navigate] = useLocation();

  const handleSearch = (searchLocation: string, searchRadius: number) => {
    const searchParams = new URLSearchParams();
    searchParams.append("location", searchLocation);
    searchParams.append("radius", searchRadius.toString());
    
    navigate(`/search?${searchParams.toString()}`);
  };

  return (
    <div className="space-y-4">
      <LiveSearchInput 
        value={location}
        onChange={setLocation}
        placeholder="Where would you like to go Car Boot?"
        onSearch={handleSearch}
        radius={radius}
      />
      
      <div className="pt-2">
        <Slider
          min={1}
          max={150}
          step={1}
          value={[radius]}
          onValueChange={(values) => setRadius(values[0])}
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>1 mile</span>
          <span>{radius} miles</span>
          <span>150 miles</span>
        </div>
      </div>
      
      {/* Show weekend weather when user has entered a location */}
      {location && location.length > 2 && (
        <WeekendWeather location={location} />
      )}
    </div>
  );
}