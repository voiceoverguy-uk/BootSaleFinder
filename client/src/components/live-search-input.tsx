import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { Search, MapPin, Calendar } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CarBootSale } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { GooglePlacesAutocomplete } from './google-places-autocomplete';

interface LiveSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSearch?: (location: string, radius: number) => void;
  radius?: number;
}

type SearchSuggestions = {
  listings: CarBootSale[];
  locations: string[];
};

export function LiveSearchInput({
  value,
  onChange,
  placeholder = "Where would you like to go Car Boot?",
  onSearch,
  radius = 10
}: LiveSearchInputProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestions>({ listings: [], locations: [] });
  const [isLoading, setIsLoading] = useState(false);
  const [, navigate] = useLocation();
  const wrapperRef = useRef<HTMLDivElement>(null);
  
  // Function to fetch suggestions
  const fetchSuggestions = async (query: string) => {
    if (!query || query.length < 2) {
      setSuggestions({ listings: [], locations: [] });
      return;
    }
    
    try {
      setIsLoading(true);
      const response = await fetch(`/api/search-suggestions?q=${encodeURIComponent(query)}`);
      if (response.ok) {
        const data = await response.json();
        setSuggestions(data);
      } else {
        setSuggestions({ listings: [], locations: [] });
      }
    } catch (error) {
      console.error('Error fetching search suggestions:', error);
      setSuggestions({ listings: [], locations: [] });
    } finally {
      setIsLoading(false);
    }
  };
  
  // Debounced fetch suggestions
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuggestions(value);
    }, 300);
    
    return () => clearTimeout(timer);
  }, [value]);
  
  // Handle click outside to close suggestions
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [wrapperRef]);
  
  // Handle search
  const handleSearch = (searchLocation?: string) => {
    const locationToSearch = searchLocation || value;
    
    if (!locationToSearch) return;
    
    if (onSearch) {
      onSearch(locationToSearch, radius);
    } else {
      const searchParams = new URLSearchParams();
      searchParams.append("location", locationToSearch);
      searchParams.append("radius", radius.toString());
      navigate(`/search?${searchParams.toString()}`);
    }
    
    setShowSuggestions(false);
  };
  
  // Navigate to a specific listing
  const navigateToListing = (listingId: number) => {
    setShowSuggestions(false);
    navigate(`/car-boot-sales/${listingId}`);
  };
  
  // Handle location selection
  const handleLocationSelected = (newLocation: string) => {
    onChange(newLocation);
    setShowSuggestions(false);
  };
  
  // Calculate if we should show suggestions
  const hasSuggestions = suggestions.listings.length > 0 || suggestions.locations.length > 0;
  const shouldShowSuggestions = showSuggestions && hasSuggestions;
  
  return (
    <div className="relative w-full" ref={wrapperRef}>
      {/* Location Search Input */}
      <GooglePlacesAutocomplete
        value={value}
        onChange={(newValue) => {
          onChange(newValue);
          setShowSuggestions(true);
        }}
        placeholder={placeholder}
        required={true}
        searchMode="locality"
      />
      
      {/* Suggestions Dropdown */}
      {shouldShowSuggestions && (
        <div className="absolute z-50 w-full mt-1 bg-white rounded-md shadow-lg border border-gray-200 overflow-hidden">
          {suggestions.listings.length > 0 && (
            <div className="p-2">
              <h3 className="text-sm font-semibold text-gray-600 mb-2 px-2">Listings</h3>
              <ul>
                {suggestions.listings.map((listing) => (
                  <li 
                    key={listing.id}
                    className="px-2 py-2 hover:bg-gray-100 rounded cursor-pointer flex items-start"
                    onClick={() => navigateToListing(listing.id)}
                  >
                    <div className="flex-shrink-0 text-gray-400 mr-2 mt-0.5">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{listing.name}</p>
                      <p className="text-xs text-gray-500">
                        {listing.dayOfWeek}s in {listing.location}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          
          {suggestions.locations.length > 0 && (
            <div className={`p-2 ${suggestions.listings.length > 0 ? 'border-t border-gray-200' : ''}`}>
              <h3 className="text-sm font-semibold text-gray-600 mb-2 px-2">Locations</h3>
              <ul>
                {suggestions.locations.map((location, index) => (
                  <li 
                    key={`location-${index}`}
                    className="px-2 py-2 hover:bg-gray-100 rounded cursor-pointer flex items-center"
                    onClick={() => handleLocationSelected(location)}
                  >
                    <MapPin className="h-4 w-4 mr-2 text-gray-400" />
                    <span className="text-sm text-gray-900">{location}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          
          <div className="p-2 border-t border-gray-200">
            <Button 
              type="button" 
              variant="ghost" 
              className="w-full text-primary justify-start px-2 py-2 h-auto text-sm font-medium"
              onClick={() => handleSearch()}
            >
              <Search className="h-4 w-4 mr-2" />
              Search "{value}" in all car boot sales
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}