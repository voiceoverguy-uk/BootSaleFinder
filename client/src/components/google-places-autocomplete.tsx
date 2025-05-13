import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GooglePlacesAutocompleteProps {
  value: string;
  onChange: (value: string, placeId?: string, location?: { lat: number; lng: number }) => void;
  placeholder?: string;
  name?: string;
  required?: boolean;
  className?: string;
}

// Define a type for place prediction results
interface PlacePrediction {
  description: string;
  place_id: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

declare global {
  interface Window {
    initGoogleMapsCallback: () => void;
    google: any;
  }
}

export function GooglePlacesAutocomplete({
  value,
  onChange,
  placeholder = "Enter location",
  required = false,
  name,
  className
}: GooglePlacesAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [googleLoaded, setGoogleLoaded] = useState(false);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteServiceRef = useRef<any>(null);
  const placesServiceRef = useRef<any>(null);
  const sessionTokenRef = useRef<any>(null);
  const attributionRef = useRef<HTMLDivElement | null>(null);

  // Load Google Maps API
  useEffect(() => {
    // Create a reference for callback
    window.initGoogleMapsCallback = () => {
      console.log("Google Maps API successfully loaded!");
      setGoogleLoaded(true);
    };

    // Check if script already loaded
    if (window.google && window.google.maps && window.google.maps.places) {
      console.log("Google Maps API already loaded, skipping script injection");
      setGoogleLoaded(true);
      return;
    }

    // First fetch the API key from our secure endpoint
    const fetchApiKey = async () => {
      try {
        console.log("Fetching Google API key from server...");
        const response = await fetch('/api/config');
        const data = await response.json();
        
        if (!data.googleApiKey) {
          console.error('Google API key not available');
          return;
        }
        
        console.log("API key received, loading Google Maps script...");

        // Create script element
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${data.googleApiKey}&libraries=places&callback=initGoogleMapsCallback`;
        script.async = true;
        script.defer = true;
        
        // Add error handler
        script.onerror = () => {
          console.error("Failed to load Google Maps script");
        };
        
        // Append to document
        document.head.appendChild(script);
        console.log("Google Maps script added to DOM");
      } catch (error) {
        console.error('Failed to load Google Maps API:', error);
      }
    };

    fetchApiKey();

    // Clean up function
    return () => {
      // Setting to undefined is safer than using delete in TypeScript
      window.initGoogleMapsCallback = undefined as any;
    };
  }, []);

  // Initialize services when Google is loaded
  useEffect(() => {
    if (!googleLoaded) {
      console.log("Google Maps not yet loaded, waiting to initialize services");
      return;
    }

    console.log("Google Maps loaded, initializing services...");
    
    try {
      // Initialize Google Maps services
      console.log("Creating AutocompleteService");
      autocompleteServiceRef.current = new window.google.maps.places.AutocompleteService();
      
      // Create hidden div for PlacesService (required)
      if (!attributionRef.current) {
        console.log("Creating PlacesService");
        const div = document.createElement('div');
        div.style.display = 'none';
        document.body.appendChild(div);
        attributionRef.current = div;
        
        placesServiceRef.current = new window.google.maps.places.PlacesService(div);
      }
      
      // Create a session token (improves quota usage)
      console.log("Creating AutocompleteSessionToken");
      sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
      
      console.log("All Google Maps services initialized successfully");
    } catch (error) {
      console.error("Error initializing Google Maps services:", error);
    }
  }, [googleLoaded]);

  // Update input value when prop changes
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Fetch place details to get coordinates
  const getPlaceDetails = (placeId: string) => {
    if (!placesServiceRef.current) return;
    
    setLoading(true);
    
    const request = {
      placeId,
      fields: ['geometry', 'formatted_address', 'name']
    };

    placesServiceRef.current.getDetails(request, (place: any, status: any) => {
      setLoading(false);
      
      if (status === window.google.maps.places.PlacesServiceStatus.OK && place) {
        if (place.geometry && place.geometry.location) {
          const location = {
            lat: place.geometry.location.lat(),
            lng: place.geometry.location.lng()
          };
          
          // Call onChange with the full formatted address and location
          const fullAddress = place.formatted_address || inputValue;
          onChange(fullAddress, placeId, location);
          setInputValue(fullAddress);
        } else {
          // Just use the description
          onChange(inputValue, placeId);
        }
      }
    });
  };

  // Fetch predictions when input changes
  const fetchPredictions = (input: string) => {
    if (!autocompleteServiceRef.current) {
      console.log("Autocomplete service not initialized yet");
      return;
    }
    
    if (!sessionTokenRef.current) {
      console.log("Session token not initialized yet");
      return;
    }
    
    if (input.length < 1) {
      console.log("Input too short for predictions");
      return;
    }
    
    if (!googleLoaded) {
      console.log("Google Maps not loaded yet");
      return;
    }
    
    console.log(`Fetching predictions for: "${input}"`);
    setLoading(true);

    const request = {
      input,
      sessionToken: sessionTokenRef.current,
      componentRestrictions: { country: 'uk' },
      types: ['geocode', 'establishment', '(regions)']
    };

    try {
      autocompleteServiceRef.current.getPlacePredictions(
        request,
        (results: any, status: any) => {
          setLoading(false);
          console.log("Prediction status:", status);
          
          if (status === window.google.maps.places.PlacesServiceStatus.OK && results) {
            console.log("Received predictions:", results);
            setPredictions(results);
            setOpen(true);
          } else {
            console.log("No predictions or error:", status);
            setPredictions([]);
            if (open) setOpen(false);
          }
        }
      );
    } catch (error) {
      console.error("Error fetching predictions:", error);
      setLoading(false);
    }
  };

  // Handle input change with debounce - disable this since we're now calling fetchPredictions directly
  // Keep this as a backup in case the direct approach doesn't work
  /*
  useEffect(() => {
    if (!googleLoaded) return;
    
    console.log("Debounce effect triggered");
    
    const timer = setTimeout(() => {
      if (inputValue.trim().length >= 1) {
        console.log("Calling fetchPredictions from debounce effect");
        fetchPredictions(inputValue);
      } else {
        setPredictions([]);
        setOpen(false);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(timer);
  }, [inputValue, googleLoaded]);
  */

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    onChange(value); // Send current text input value
    
    console.log(`Input changed to: "${value}"`);
    
    if (value.length < 1) {
      console.log("Clearing predictions due to empty input");
      setPredictions([]);
      setOpen(false);
      return;
    }
    
    // If Google is loaded and input is long enough, fetch immediately
    if (googleLoaded && autocompleteServiceRef.current && value.length >= 1) {
      console.log("Input changed, fetching predictions immediately");
      fetchPredictions(value);
    }
  };

  // Handle location selection
  const handleSelect = (prediction: PlacePrediction) => {
    setInputValue(prediction.description);
    onChange(prediction.description, prediction.place_id);
    getPlaceDetails(prediction.place_id);
    setOpen(false);
    
    // Create a new session token after selection for quota optimization
    if (window.google && window.google.maps && window.google.maps.places) {
      sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
    }
  };

  // Debug info
  console.log("Render state:", { 
    googleLoaded, 
    inputValue, 
    loading, 
    predictionsCount: predictions.length, 
    open,
    autocompleteService: !!autocompleteServiceRef.current,
    sessionToken: !!sessionTokenRef.current
  });

  return (
    <div className="relative w-full">
      <div className="relative">
        <Input
          ref={inputRef}
          value={inputValue}
          onChange={handleInputChange}
          placeholder={placeholder}
          className={cn("pl-9 text-gray-900", className)}
          autoComplete="off"
          name={name}
          required={required}
          onFocus={() => {
            if (inputValue.trim().length > 0 && predictions.length > 0) {
              setOpen(true);
            }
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
      
      {/* Show dropdown when open is true */}
      {open && (
        <div className="absolute z-50 w-full bg-white rounded-md border border-gray-200 shadow-lg mt-1 overflow-hidden max-h-[300px] overflow-y-auto">
          {predictions.length > 0 ? (
            <ul className="py-1">
              {predictions.map((prediction) => (
                <li
                  key={prediction.place_id}
                  onClick={() => handleSelect(prediction)}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                >
                  <div className="flex items-start">
                    <MapPin className="mr-2 h-4 w-4 mt-0.5 shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-medium">{prediction.structured_formatting.main_text}</span>
                      <span className="text-xs text-gray-500">{prediction.structured_formatting.secondary_text}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            inputValue.trim().length > 0 && !loading ? (
              <div className="p-4 text-center text-sm text-gray-500">
                No locations found
              </div>
            ) : null
          )}
          
          {!googleLoaded && (
            <div className="p-4 text-center text-sm text-gray-500">
              Loading Google Maps...
            </div>
          )}
        </div>
      )}
    </div>
  );
}