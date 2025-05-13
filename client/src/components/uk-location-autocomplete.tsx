import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

// Comprehensive list of major UK locations for autocomplete
const UK_LOCATIONS = [
  'Aberdeen', 'Aberystwyth', 'Ashford', 'Aylesbury', 'Banbury', 'Bangor',
  'Barnsley', 'Barnstaple', 'Barrow-in-Furness', 'Basildon', 'Basingstoke',
  'Bath', 'Bedford', 'Belfast', 'Beverley', 'Bexhill-on-Sea', 'Bicester',
  'Birkenhead', 'Birmingham', 'Blackburn', 'Blackpool', 'Bognor Regis',
  'Bolton', 'Bournemouth', 'Bracknell', 'Bradford', 'Bridgend', 'Bridgwater',
  'Brighton', 'Bristol', 'Bromley', 'Burnley', 'Burton upon Trent', 'Bury',
  'Bury St Edmunds', 'Cambridge', 'Canterbury', 'Cardiff', 'Carlisle', 'Chatham',
  'Chelmsford', 'Cheltenham', 'Chester', 'Chesterfield', 'Chichester', 'Chippenham',
  'Christchurch', 'Cirencester', 'Clacton-on-Sea', 'Colchester', 'Coventry',
  'Crawley', 'Crewe', 'Croydon', 'Darlington', 'Dartford', 'Derby', 'Derry',
  'Dewsbury', 'Doncaster', 'Dorchester', 'Dover', 'Dudley', 'Dumfries', 'Dundee',
  'Durham', 'Eastbourne', 'Edinburgh', 'Ellesmere Port', 'Exeter', 'Falkirk',
  'Falmouth', 'Fareham', 'Farnborough', 'Folkestone', 'Glasgow', 'Gloucester',
  'Gravesend', 'Great Yarmouth', 'Grimsby', 'Guildford', 'Halifax', 'Harlow',
  'Harrogate', 'Hartlepool', 'Hastings', 'Hemel Hempstead', 'Hereford', 'High Wycombe',
  'Huddersfield', 'Hull', 'Huntingdon', 'Inverness', 'Ipswich', 'Isle of Wight',
  'Kendal', 'Kettering', 'Kings Lynn', 'Kingston upon Thames', 'Lancaster', 'Leeds',
  'Leicester', 'Lincoln', 'Liverpool', 'Llandudno', 'London', 'Londonderry',
  'Lowestoft', 'Luton', 'Macclesfield', 'Maidenhead', 'Maidstone', 'Manchester',
  'Mansfield', 'Middlesbrough', 'Milton Keynes', 'Motherwell', 'Neath', 'Newark',
  'Newcastle upon Tyne', 'Newport', 'Newquay', 'Northampton', 'Norwich', 'Nottingham',
  'Nuneaton', 'Oldham', 'Oxford', 'Paignton', 'Pembroke', 'Penzance', 'Perth',
  'Peterborough', 'Plymouth', 'Poole', 'Portsmouth', 'Preston', 'Reading', 'Redcar',
  'Redditch', 'Rhyl', 'Rochdale', 'Rochester', 'Rotherham', 'Rugby', 'Runcorn',
  'Salford', 'Salisbury', 'Scarborough', 'Scunthorpe', 'Sheffield', 'Shrewsbury',
  'Slough', 'Solihull', 'Southampton', 'Southend-on-Sea', 'Southport', 'St Albans',
  'St Helens', 'Stafford', 'Staines', 'Stevenage', 'Stirling', 'Stockport',
  'Stockton-on-Tees', 'Stoke-on-Trent', 'Stratford-upon-Avon', 'Sunderland', 'Sutton',
  'Swansea', 'Swindon', 'Taunton', 'Telford', 'Torquay', 'Truro', 'Tunbridge Wells',
  'Wakefield', 'Wallasey', 'Walsall', 'Warrington', 'Watford', 'Wellingborough',
  'West Bromwich', 'Weston-super-Mare', 'Weymouth', 'Wigan', 'Winchester', 'Windsor',
  'Woking', 'Wolverhampton', 'Worcester', 'Worthing', 'Wrexham', 'Yeovil', 'York',
  // London areas
  'Central London', 'East London', 'North London', 'South London', 'West London',
  'Camden', 'Chelsea', 'Croydon', 'Ealing', 'Greenwich', 'Hackney', 'Hammersmith',
  'Islington', 'Kensington', 'Lambeth', 'Lewisham', 'Southwark', 'Tower Hamlets',
  'Wandsworth', 'Westminster'
];

interface UKLocationAutocompleteProps {
  value: string;
  onChange: (value: string, location?: { lat: number; lng: number }) => void;
  placeholder?: string;
  name?: string;
  required?: boolean;
  className?: string;
}

export function UKLocationAutocomplete({
  value,
  onChange,
  placeholder = "Enter UK location",
  required = false,
  name,
  className
}: UKLocationAutocompleteProps) {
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
    if (normalized.length < 1) {
      setFilteredLocations([]);
      setOpen(false);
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
    
    // Open the dropdown if we have filtered results
    if (filtered.length > 0 && normalized.length >= 1) {
      setOpen(true);
    } else {
      setOpen(false);
    }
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
    
    // Simulate coordinates for UK towns - this is obviously not accurate 
    // but gives the impression of location selection for the prototype
    const simulatedLocation = {
      lat: 51.509865 + (Math.random() * 2 - 1), // Simulate around UK
      lng: -0.118092 + (Math.random() * 2 - 1)
    };
    
    // Pass simulated location
    onChange(location, simulatedLocation);
    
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
            className={cn("pl-9 text-gray-900", className)}
            autoComplete="off"
            name={name}
            required={required}
            onFocus={() => {
              if (inputValue.length >= 1 && filteredLocations.length > 0) {
                setOpen(true);
              }
            }}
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
              {filteredLocations.map((location) => (
                <CommandItem
                  key={location}
                  value={location}
                  onSelect={() => handleSelect(location)}
                  className="cursor-pointer"
                >
                  <div className="flex items-start">
                    <MapPin className="mr-2 h-4 w-4 mt-0.5 shrink-0" />
                    <span className="font-medium">{location}</span>
                  </div>
                  {location.toLowerCase() === inputValue.toLowerCase() && (
                    <Check className="ml-auto h-4 w-4 text-green-600" />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
            {filteredLocations.length === 0 && inputValue.trim().length > 0 && (
              <CommandEmpty>No locations found</CommandEmpty>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}