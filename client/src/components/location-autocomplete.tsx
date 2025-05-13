import { useState, useEffect, useRef } from 'react';
import { useClickOutside } from '@mantine/hooks';
import { Input } from '@/components/ui/input';
import { MapPin } from 'lucide-react';

// List of UK cities and towns to autocomplete from
const UK_LOCATIONS = [
  'London', 'Manchester', 'Birmingham', 'Leeds', 'Glasgow', 'Sheffield', 
  'Liverpool', 'Edinburgh', 'Bristol', 'Cardiff', 'Newcastle', 'Belfast',
  'Leicester', 'Coventry', 'Nottingham', 'Wakefield', 'York', 'Bath',
  'Portsmouth', 'Southampton', 'Oxford', 'Cambridge', 'Brighton', 'Reading',
  'Plymouth', 'Exeter', 'Bournemouth', 'Swansea', 'Aberdeen', 'Dundee',
  'Sunderland', 'Norwich', 'Blackpool', 'Preston', 'Bradford', 'Chester',
  'Derby', 'Wolverhampton', 'Plymouth', 'Stoke-on-Trent', 'Middlesbrough',
  'Luton', 'Milton Keynes', 'Watford', 'Northampton', 'Canterbury',
  'Warrington', 'Huddersfield', 'Blackburn', 'Bolton', 'Peterborough'
];

interface LocationAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  name?: string;
  required?: boolean;
}

export function LocationAutocomplete({ 
  value, 
  onChange, 
  placeholder = "Enter a location", 
  name,
  required = false
}: LocationAutocompleteProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const ref = useClickOutside(() => setIsFocused(false));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value && isFocused) {
      const lowercaseValue = value.toLowerCase();
      const filtered = UK_LOCATIONS.filter(location => 
        location.toLowerCase().includes(lowercaseValue)
      ).slice(0, 5); // Limit to 5 suggestions
      setSuggestions(filtered);
    } else {
      setSuggestions([]);
    }
  }, [value, isFocused]);

  const handleSelect = (location: string) => {
    onChange(location);
    setSuggestions([]);
    setIsFocused(false);
  };

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
          <MapPin size={16} />
        </span>
        <Input
          ref={inputRef}
          type="text"
          name={name}
          value={value}
          placeholder={placeholder}
          className="pl-10"
          required={required}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
        />
      </div>
      
      {suggestions.length > 0 && isFocused && (
        <div className="absolute z-10 mt-1 w-full bg-white shadow-lg rounded-md border border-gray-200 py-1 max-h-60 overflow-auto">
          {suggestions.map((suggestion, index) => (
            <div
              key={index}
              className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-sm"
              onClick={() => handleSelect(suggestion)}
            >
              {suggestion}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}