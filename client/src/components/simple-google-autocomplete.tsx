import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin } from 'lucide-react';

interface SimpleGoogleAutocompleteProps {
  value: string;
  onChange: (value: string, placeId?: string, location?: { lat: number; lng: number }) => void;
  placeholder?: string;
  name?: string;
  required?: boolean;
  className?: string;
}

// Create a simple wrapper for the Google Maps Autocomplete
export function SimpleGoogleAutocomplete({
  value,
  onChange,
  placeholder = "Enter location",
  required = false,
  name,
  className
}: SimpleGoogleAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<any>(null);
  const [loading, setLoading] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  // Load the Google Maps API script
  useEffect(() => {
    // Skip if already loaded
    if (window.google?.maps?.places) {
      setScriptLoaded(true);
      return;
    }

    const loadScript = async () => {
      try {
        // Fetch the API key from our backend
        const response = await fetch('/api/config');
        const data = await response.json();
        
        if (!data.googleApiKey) {
          console.error('Google API key not available');
          return;
        }

        // Create callback function
        window.initAutocompleteCallback = () => {
          setScriptLoaded(true);
        };

        // Create the script tag
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${data.googleApiKey}&libraries=places&callback=initAutocompleteCallback`;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      } catch (error) {
        console.error('Error loading Google Maps script:', error);
      }
    };

    loadScript();

    // Cleanup function
    return () => {
      window.initAutocompleteCallback = undefined as any;
    };
  }, []);

  // Initialize Google Maps Autocomplete after script is loaded
  useEffect(() => {
    if (!scriptLoaded || !inputRef.current) return;

    try {
      // Create the autocomplete instance
      autocompleteRef.current = new window.google.maps.places.Autocomplete(inputRef.current, {
        componentRestrictions: { country: 'uk' },
        fields: ['place_id', 'geometry', 'formatted_address', 'name'],
        types: ['geocode', 'establishment']
      });

      // Add listener for place selection
      autocompleteRef.current.addListener('place_changed', () => {
        const place = autocompleteRef.current.getPlace();
        
        if (!place.geometry) {
          // User entered the name of a place that was not suggested
          onChange(inputRef.current?.value || '');
          return;
        }

        // Get the place details
        const placeId = place.place_id;
        const location = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng()
        };
        
        // Get the formatted address
        const address = place.formatted_address || place.name || inputRef.current?.value || '';
        
        // Call the onChange handler with all the details
        onChange(address, placeId, location);
      });
    } catch (error) {
      console.error('Error initializing Google Maps Autocomplete:', error);
    }
  }, [scriptLoaded, onChange]);

  return (
    <div className="relative">
      <Input
        ref={inputRef}
        defaultValue={value}
        placeholder={placeholder}
        className={`pl-9 text-gray-900 ${className || ''}`}
        autoComplete="off"
        name={name}
        required={required}
        onChange={(e) => {
          // Just pass the value back without triggering Google Maps API
          // The actual place selection is handled by the Google Autocomplete listener
          onChange(e.target.value);
        }}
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
    </div>
  );
}

// Add this to the global namespace for TypeScript
declare global {
  interface Window {
    google: any;
    initAutocompleteCallback: () => void;
  }
}