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
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteServiceRef = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesServiceRef = useRef<google.maps.places.PlacesService | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const loadingRef = useRef<boolean>(false);

  // Initialize Google Maps API
  useEffect(() => {
    // Function to fetch the Google API key
    const fetchAndLoadGoogleMaps = async () => {
      try {
        // Check if script is already loaded
        if (window.google && window.google.maps && window.google.maps.places) {
          initializeServices();
          return;
        }
        
        // Get API key from server
        const response = await fetch('/api/config');
        const config = await response.json();
        
        if (!config.googleApiKey) {
          console.error('Google API key not available');
          return;
        }
        
        // Create the script
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${config.googleApiKey}&libraries=places`;
        script.async = true;
        script.defer = true;
        script.onload = initializeServices;
        document.head.appendChild(script);
      } catch (error) {
        console.error('Error loading Google Maps API:', error);
      }
    };
    
    fetchAndLoadGoogleMaps();
    
    return () => {
      // Nothing to clean up here as we're using an async function
    };
  }, []);

  // Initialize Google Maps services
  const initializeServices = () => {
    if (window.google && window.google.maps && window.google.maps.places) {
      autocompleteServiceRef.current = new google.maps.places.AutocompleteService();
      
      // Create a dummy div for PlacesService (required but not used for our purpose)
      const attributionsElement = document.createElement('div');
      attributionsElement.style.display = 'none';
      document.body.appendChild(attributionsElement);
      placesServiceRef.current = new google.maps.places.PlacesService(attributionsElement);
      
      // Create a new session token
      sessionTokenRef.current = new google.maps.places.AutocompleteSessionToken();
    }
  };

  // Fetch place details to get coordinates
  const getPlaceDetails = (placeId: string) => {
    if (!placesServiceRef.current) return;

    const request = {
      placeId,
      fields: ['geometry', 'formatted_address', 'name']
    };

    placesServiceRef.current.getDetails(request, (place, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK && place && place.geometry && place.geometry.location) {
        const location = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng()
        };
        
        // Call onChange with the full formatted address and location
        const fullAddress = place.formatted_address || inputValue;
        onChange(fullAddress, placeId, location);
        setInputValue(fullAddress);
      }
    });
  };

  // Update input value when prop changes
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Fetch predictions when input changes
  const fetchPredictions = (input: string) => {
    if (!autocompleteServiceRef.current || !sessionTokenRef.current || input.length < 1 || loadingRef.current) {
      return;
    }
    
    loadingRef.current = true;

    const request = {
      input,
      sessionToken: sessionTokenRef.current,
      componentRestrictions: { country: 'uk' },
      types: ['geocode', 'establishment', '(regions)']
    };

    autocompleteServiceRef.current.getPlacePredictions(
      request,
      (results, status) => {
        loadingRef.current = false;
        
        if (status === google.maps.places.PlacesServiceStatus.OK && results) {
          setPredictions(results);
          setOpen(true);
        } else {
          setPredictions([]);
          if (open) setOpen(false);
        }
      }
    );
  };

  // Handle input change with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (inputValue.trim().length >= 1) {
        fetchPredictions(inputValue);
      } else {
        setPredictions([]);
        setOpen(false);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(timer);
  }, [inputValue]);

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    onChange(value); // Send current text input value
    
    if (value.length < 1) {
      setPredictions([]);
      setOpen(false);
    }
  };

  // Handle location selection
  const handleSelect = (prediction: PlacePrediction) => {
    setInputValue(prediction.description);
    onChange(prediction.description, prediction.place_id);
    getPlaceDetails(prediction.place_id);
    setOpen(false);
    
    // Create a new session token after selection
    if (window.google && window.google.maps && window.google.maps.places) {
      sessionTokenRef.current = new google.maps.places.AutocompleteSessionToken();
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div className="relative">
          <Input
            ref={inputRef}
            value={inputValue}
            onChange={handleInputChange}
            placeholder={placeholder}
            className={cn("pl-9 text-gray-900", className)} // Left padding for the icon
            autoComplete="off" // Disable browser's native autocomplete
            name={name}
            required={required}
          />
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
            <MapPin className="h-4 w-4" />
          </div>
        </div>
      </PopoverTrigger>
      
      <PopoverContent className="p-0 w-full min-w-[300px] max-h-[300px] overflow-auto" align="start" sideOffset={4}>
        <Command>
          <CommandList>
            <CommandGroup>
              {predictions.map((prediction) => (
                <CommandItem
                  key={prediction.place_id}
                  value={prediction.description}
                  onSelect={() => handleSelect(prediction)}
                  className="cursor-pointer"
                >
                  <div className="flex items-start">
                    <MapPin className="mr-2 h-4 w-4 mt-0.5 shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-medium">{prediction.structured_formatting.main_text}</span>
                      <span className="text-xs text-gray-500">{prediction.structured_formatting.secondary_text}</span>
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
            
            {predictions.length === 0 && inputValue.trim().length > 0 && (
              <CommandEmpty>No locations found</CommandEmpty>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}