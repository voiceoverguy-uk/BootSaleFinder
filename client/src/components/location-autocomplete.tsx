import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// UK cities/towns to include in autocomplete
const UK_LOCATIONS = [
  'London', 'Manchester', 'Birmingham', 'Glasgow', 'Edinburgh', 
  'Liverpool', 'Leeds', 'Sheffield', 'Bristol', 'Newcastle',
  'Cardiff', 'Belfast', 'York', 'Oxford', 'Cambridge',
  'Nottingham', 'Leicester', 'Southampton', 'Reading', 'Brighton',
  'Bradford', 'Coventry', 'Plymouth', 'Sunderland', 'Portsmouth',
  'Aberdeen', 'Norwich', 'Derby', 'Swansea', 'Exeter',
  'Hull', 'Luton', 'Blackpool', 'Preston', 'Middlesbrough',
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
  placeholder = "Enter location", 
  required = false,
  name 
}: LocationAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const [filteredLocations, setFilteredLocations] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Update input value when prop changes
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Filter locations based on input
  useEffect(() => {
    const normalized = inputValue.toLowerCase().trim();
    if (normalized.length < 2) {
      setFilteredLocations([]);
      return;
    }

    const filtered = UK_LOCATIONS.filter(location => 
      location.toLowerCase().includes(normalized)
    ).sort((a, b) => {
      // Sort exact matches first, then by starts with, then alphabetically
      const aLower = a.toLowerCase();
      const bLower = b.toLowerCase();
      
      if (aLower === normalized && bLower !== normalized) return -1;
      if (aLower !== normalized && bLower === normalized) return 1;
      
      const aStartsWith = aLower.startsWith(normalized);
      const bStartsWith = bLower.startsWith(normalized);
      
      if (aStartsWith && !bStartsWith) return -1;
      if (!aStartsWith && bStartsWith) return 1;
      
      return a.localeCompare(b);
    });
    
    setFilteredLocations(filtered);
  }, [inputValue]);

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    onChange(value);
  };

  // Handle location selection
  const handleSelect = (location: string) => {
    setInputValue(location);
    onChange(location);
    setOpen(false);
    inputRef.current?.focus();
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
            className="pl-9 text-gray-900" // Add left padding for the icon and ensure text is visible
            onFocus={() => filteredLocations.length > 0 && setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 200)}
            name={name}
            required={required}
          />
        </div>
      </PopoverTrigger>
      
      {filteredLocations.length > 0 && (
        <PopoverContent className="p-0 w-full" align="start">
          <Command>
            <CommandList>
              <CommandGroup>
                {filteredLocations.map((location) => (
                  <CommandItem
                    key={location}
                    value={location}
                    onSelect={() => handleSelect(location)}
                    className="cursor-pointer"
                  >
                    {location}
                    {location.toLowerCase() === inputValue.toLowerCase() && (
                      <Check className="ml-auto h-4 w-4 text-green-600" />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      )}
    </Popover>
  );
}