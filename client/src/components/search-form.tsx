import { useState } from "react";
import { useLocation } from "wouter";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, CalendarIcon, MapPin } from "lucide-react";
import { Slider } from "@/components/ui/slider";

// Define the type for our form
interface SearchFormProps {
  compact?: boolean;
  initialValues?: {
    location: string;
    radius: number;
    dayOfWeek?: string;
    date?: string;
  };
}

// Form schema for validation
const formSchema = z.object({
  location: z.string().min(2, "Please enter a location"),
  radius: z.number().min(5).max(50),
  dayOfWeek: z.string().optional(),
  date: z.string().optional(),
});

export default function SearchForm({ compact = false, initialValues }: SearchFormProps) {
  const [, setLocation] = useLocation();
  const [radiusValue, setRadiusValue] = useState(initialValues?.radius || 10);
  
  // Initialize form with react-hook-form
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      location: initialValues?.location || "",
      radius: initialValues?.radius || 10,
      dayOfWeek: initialValues?.dayOfWeek || "",
      date: initialValues?.date || "",
    },
  });

  // Handle form submission
  function onSubmit(values: z.infer<typeof formSchema>) {
    const searchParams = new URLSearchParams();
    
    if (values.location) searchParams.append("location", values.location);
    if (values.radius) searchParams.append("radius", values.radius.toString());
    if (values.dayOfWeek) searchParams.append("dayOfWeek", values.dayOfWeek);
    if (values.date) searchParams.append("date", values.date);
    
    // Navigate to search page with params
    setLocation(`/search?${searchParams.toString()}`);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              {!compact && (
                <FormLabel>Where are you looking?</FormLabel>
              )}
              <FormControl>
                <div className="relative">
                  <MapPin className="absolute left-3 top-2.5 h-5 w-5 text-gray-500" />
                  <Input
                    placeholder="Enter town, city or postcode"
                    className="pl-10 text-gray-900"
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="radius"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex justify-between">
                <span>Search radius:</span> 
                <span className="font-medium">{radiusValue} miles</span>
              </FormLabel>
              <FormControl>
                <Slider
                  min={5}
                  max={50}
                  step={5}
                  value={[field.value]}
                  onValueChange={(value) => {
                    field.onChange(value[0]);
                    setRadiusValue(value[0]);
                  }}
                  className="py-4"
                />
              </FormControl>
              <div className="flex justify-between text-xs text-gray-500">
                <span>5 miles</span>
                <span>25 miles</span>
                <span>50 miles</span>
              </div>
            </FormItem>
          )}
        />
        
        <div className={compact ? "space-y-4" : "grid grid-cols-2 gap-3"}>
          <FormField
            control={form.control}
            name="date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Date (optional)</FormLabel>
                <FormControl>
                  <div className="relative">
                    <CalendarIcon className="absolute left-3 top-2.5 h-5 w-5 text-gray-500" />
                    <Input
                      type="date"
                      className="pl-10"
                      {...field}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <FormField
            control={form.control}
            name="dayOfWeek"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Day of week (optional)</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                >
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Any day" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="any">Any day</SelectItem>
                    <SelectItem value="monday">Monday</SelectItem>
                    <SelectItem value="tuesday">Tuesday</SelectItem>
                    <SelectItem value="wednesday">Wednesday</SelectItem>
                    <SelectItem value="thursday">Thursday</SelectItem>
                    <SelectItem value="friday">Friday</SelectItem>
                    <SelectItem value="saturday">Saturday</SelectItem>
                    <SelectItem value="sunday">Sunday</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        
        <Button type="submit" className="w-full bg-primary hover:bg-primary/90">
          <Search className="h-4 w-4 mr-2" />
          <span>Find Car Boot Sales</span>
        </Button>
      </form>
    </Form>
  );
}
