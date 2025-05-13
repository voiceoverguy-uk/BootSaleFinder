import { useRef, useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GoogleMapsAutocompleteProps {
  value: string;
  onChange: (value: string, placeId?: string, location?: { lat: number; lng: number }) => void;
  placeholder?: string;
  name?: string;
  required?: boolean;
  className?: string;
}

// Declare the Window interface with Google Maps globally
declare global {
  interface Window {
    google: any;
    initGoogleMapsScript: () => void;
  }
}

export function GoogleMapsAutocomplete({
  value,
  onChange,
  placeholder = "Enter location",
  required = false,
  name,
  className
}: GoogleMapsAutocompleteProps) {
  // Refs
  const inputRef = useRef<HTMLInputElement>(null);
  
  // State
  const [inputValue, setInputValue] = useState(value || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Load Google Maps Script
  useEffect(() => {
    // Skip if already loaded
    if (window.google?.maps?.places) {
      return;
    }
    
    setLoading(true);
    
    // Get API key from server
    const getApiKeyAndLoadScript = async () => {
      try {
        const response = await fetch('/api/config');
        const data = await response.json();
        
        if (!data.googleApiKey) {
          setError('Google API key not found');
          setLoading(false);
          return;
        }
        
        // Define callback function
        window.initGoogleMapsScript = () => {
          console.log('Google Maps script loaded successfully');
          setLoading(false);
        };
        
        // Create script
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${data.googleApiKey}&libraries=places&callback=initGoogleMapsScript`;
        script.async = true;
        script.defer = true;
        script.onerror = () => {
          setError('Failed to load Google Maps');
          setLoading(false);
        };
        
        // Add to document
        document.head.appendChild(script);
      } catch (err) {
        setError('Error fetching API key');
        setLoading(false);
      }
    };
    
    getApiKeyAndLoadScript();
    
    // Cleanup
    return () => {
      window.initGoogleMapsScript = undefined as any;
    };
  }, []);
  
  // Initialize autocomplete after input and Google script are available
  useEffect(() => {
    // Only proceed if Google Maps is loaded and input exists
    if (!window.google?.maps?.places || !inputRef.current) {
      return;
    }
    
    try {
      // Create new autocomplete instance
      const autocomplete = new window.google.maps.places.Autocomplete(inputRef.current, {
        componentRestrictions: { country: 'uk' },
        fields: ['place_id', 'geometry', 'formatted_address', 'name'],
        types: ['geocode', 'establishment', 'address']
      });
      
      // Add listener for place changed
      const listener = autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        
        if (!place.geometry) {
          return;
        }
        
        const placeId = place.place_id;
        const location = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng()
        };
        
        const address = place.formatted_address || place.name || '';
        
        // Update state and notify parent
        setInputValue(address);
        onChange(address, placeId, location);
      });
      
      // Cleanup
      return () => {
        window.google?.maps?.event?.removeListener(listener);
      };
    } catch (error) {
      console.error('Error initializing Google Autocomplete:', error);
      setError('Error initializing autocomplete');
    }
  }, [onChange]);
  
  // Update local state when prop changes
  useEffect(() => {
    if (value !== inputValue) {
      setInputValue(value);
    }
  }, [value, inputValue]);
  
  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    onChange(e.target.value);
  };
  
  return (
    <div className="relative">
      <Input
        ref={inputRef}
        value={inputValue}
        onChange={handleInputChange}
        placeholder={placeholder}
        name={name}
        required={required}
        className={cn("pl-9 text-gray-900", className)}
        autoComplete="off"
      />
      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
        <MapPin className="h-4 w-4" />
      </div>
      
      {loading && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          <svg className="animate-spin h-4 w-4 text-gray-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
      )}
      
      {error && (
        <div className="text-xs text-red-500 mt-1">{error}</div>
      )}
    </div>
  );
}