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
        <div className="absolute z-50 w-full bg-white rounded-md shadow-lg border border-gray-100 overflow-hidden">
          {/* Section Header: Listings */}
          {suggestions.listings.length > 0 && (
            <div>
              <div className="px-3 py-2 font-semibold text-sm">Listings</div>
              {suggestions.listings.map((listing) => (
                <div 
                  key={listing.id}
                  className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 flex items-start"
                  onClick={() => navigateToListing(listing.id)}
                >
                  {/* Thumbnail */}
                  <div className="flex-shrink-0 mr-2">
                    {listing.images && listing.images.length > 0 ? (
                      <img 
                        src={listing.images[0]} 
                        alt={listing.name}
                        className="w-12 h-12 object-cover rounded"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-gray-200 rounded flex items-center justify-center">
                        <Calendar className="h-6 w-6 text-gray-400" />
                      </div>
                    )}
                  </div>
                  
                  {/* Content */}
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-900">{listing.name}</div>
                    <div className="text-xs text-gray-500">
                      {listing.dayOfWeek}s in {listing.location}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {/* Search all button - after listings, before locations */}
          <div 
            className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 flex items-center"
            onClick={() => handleSearch()}
          >
            <Search className="h-4 w-4 mr-2 text-primary" />
            <span className="text-sm text-primary">Search "{value}" in all car boot sales</span>
          </div>
          
          {/* Section Header: Locations */}
          {suggestions.locations.length > 0 && (
            <div>
              <div className="px-3 py-2 font-semibold text-sm">Locations</div>
              {suggestions.locations.map((location, index) => (
                <div 
                  key={`location-${index}`}
                  className="px-3 py-2 hover:bg-gray-50 cursor-pointer flex items-center border-b border-gray-100"
                  onClick={() => handleLocationSelected(location)}
                >
                  <div className="flex items-center">
                    <MapPin className="h-4 w-4 mr-2 text-gray-400" />
                    <span className="text-sm text-gray-900">{location}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}