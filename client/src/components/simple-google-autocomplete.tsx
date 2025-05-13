import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SimpleGoogleAutocompleteProps {
  value: string;
  onChange: (value: string, placeId?: string, location?: { lat: number; lng: number }) => void;
  placeholder?: string;
  name?: string;
  required?: boolean;
  className?: string;
}

interface GooglePrediction {
  description: string;
  place_id: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
  terms: Array<{
    offset: number;
    value: string;
  }>;
}

// Create a Google Places Autocomplete with custom UI
export function SimpleGoogleAutocomplete({
  value,
  onChange,
  placeholder = "Enter location",
  required = false,
  name,
  className
}: SimpleGoogleAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [scriptLoaded, setScriptLoaded] = useState(false);
  const [predictions, setPredictions] = useState<GooglePrediction[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const autocompleteServiceRef = useRef<any>(null);
  const placesServiceRef = useRef<any>(null);
  const [inputValue, setInputValue] = useState(value);

  // Load the Google Maps API script
  useEffect(() => {
    // Skip if already loaded
    if (window.google?.maps?.places) {
      setScriptLoaded(true);
      return;
    }

    const loadScript = async () => {
      try {
        setLoading(true);
        // Fetch the API key from our backend
        const response = await fetch('/api/config');
        const data = await response.json();
        
        if (!data.googleApiKey) {
          console.error('Google API key not available');
          setLoading(false);
          return;
        }

        // Create callback function
        window.initAutocompleteCallback = () => {
          setScriptLoaded(true);
          setLoading(false);
        };

        // Create the script tag
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${data.googleApiKey}&libraries=places&callback=initAutocompleteCallback`;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      } catch (error) {
        console.error('Error loading Google Maps script:', error);
        setLoading(false);
      }
    };

    loadScript();

    // Cleanup function
    return () => {
      window.initAutocompleteCallback = undefined as any;
    };
  }, []);

  // Initialize Google Maps services
  useEffect(() => {
    if (!scriptLoaded) return;

    try {
      autocompleteServiceRef.current = new window.google.maps.places.AutocompleteService();
      placesServiceRef.current = new window.google.maps.places.PlacesService(document.createElement('div'));
    } catch (error) {
      console.error('Error initializing Google Maps services:', error);
    }
  }, [scriptLoaded]);

  // Handle input change and fetch predictions
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    onChange(value); // Update parent component with raw input

    if (!scriptLoaded || !autocompleteServiceRef.current || value.length < 2) {
      setPredictions([]);
      setShowPredictions(false);
      return;
    }

    autocompleteServiceRef.current.getPlacePredictions(
      {
        input: value,
        componentRestrictions: { country: 'uk' },
        types: ['geocode', 'establishment', 'address']
      },
      (predictions: GooglePrediction[] | null, status: string) => {
        if (status === window.google.maps.places.PlacesServiceStatus.OK && predictions) {
          setPredictions(predictions);
          setShowPredictions(true);
        } else {
          setPredictions([]);
          setShowPredictions(false);
        }
      }
    );
  };

  // Handle prediction selection
  const handleSelect = (prediction: GooglePrediction) => {
    setInputValue(prediction.description);
    setShowPredictions(false);
    
    // Get place details
    placesServiceRef.current.getDetails(
      { 
        placeId: prediction.place_id,
        fields: ['geometry', 'formatted_address', 'name']
      },
      (place: any, status: string) => {
        if (status === window.google.maps.places.PlacesServiceStatus.OK && place) {
          // Extract location data
          const location = place.geometry?.location ? {
            lat: place.geometry.location.lat(),
            lng: place.geometry.location.lng()
          } : undefined;
          
          // Call onChange with all details
          onChange(prediction.description, prediction.place_id, location);
        } else {
          // Just use the prediction text if details unavailable
          onChange(prediction.description, prediction.place_id);
        }
      }
    );
  };

  // Handle clicking outside to close predictions
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setShowPredictions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <div className="relative" ref={inputRef}>
      <Input
        value={inputValue}
        onChange={handleInputChange}
        placeholder={placeholder}
        className={cn("pl-9 text-gray-900", className)}
        autoComplete="off"
        name={name}
        required={required}
        onFocus={() => {
          if (predictions.length > 0) {
            setShowPredictions(true);
          }
        }}
      />
      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
        <MapPin className="h-4 w-4" />
      </div>
      
      {/* Loading indicator */}
      {loading && (
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
          <svg className="animate-spin h-4 w-4 text-gray-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
        </div>
      )}
      
      {/* Predictions dropdown */}
      {showPredictions && predictions.length > 0 && (
        <div className="absolute z-50 mt-1 w-full bg-white shadow-lg rounded-md border border-gray-200 max-h-60 overflow-auto">
          {predictions.map((prediction) => (
            <div
              key={prediction.place_id}
              className="p-2 hover:bg-gray-100 cursor-pointer flex items-start"
              onClick={() => handleSelect(prediction)}
            >
              <MapPin className="h-4 w-4 mr-2 mt-0.5 shrink-0 text-gray-500" />
              <div>
                <div className="font-medium">{prediction.structured_formatting.main_text}</div>
                <div className="text-sm text-gray-500">{prediction.structured_formatting.secondary_text}</div>
              </div>
            </div>
          ))}
          <div className="p-1 text-right text-xs text-gray-400 border-t">
            powered by Google
          </div>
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