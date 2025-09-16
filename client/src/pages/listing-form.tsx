import { useState, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { 
  Loader2, 
  Info, 
  ChefHat, 
  Droplets, 
  Table, 
  Building, 
  Dog, 
  Accessibility, 
  Trash2, 
  Shield, 
  Baby,
  WashingMachine,
  LogIn,
  Upload,
  X,
  Image as ImageIcon,
  Calendar,
  Star,
  Images,
  Megaphone,
  Crown,
  Headphones,
  Zap,
  Lock
} from "lucide-react";
import { InsertCarBootSale, insertCarBootSaleSchema } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/auth-context";
import Layout from "@/components/layout";
import { GooglePlacesAutocomplete } from "@/components/google-places-autocomplete";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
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
  SelectValue
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export default function ListingForm() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [freeParking, setFreeParking] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedDays, setSelectedDays] = useState<('monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday')[]>([]);
  const [descriptionWordCount, setDescriptionWordCount] = useState(0);
  
  // Fetch user's current listings to check count
  const { data: userListings, isLoading: listingsLoading } = useQuery({
    queryKey: ["/api/car-boot-sales/user"],
    enabled: isAuthenticated,
    retry: false
  });
  
  // Helper function to determine if a listing is "active" for free tier purposes
  // This matches the backend logic exactly
  const isListingActive = (listing: any): boolean => {
    const now = new Date();
    const sixtyDaysAgo = new Date(now.getTime() - (60 * 24 * 60 * 60 * 1000)); // 60 days ago
    
    // A listing is considered "active" if:
    // 1. It was created within the last 60 days (ongoing regular events)
    // 2. OR it's confirmed for upcoming events (regardless of creation date)
    // 3. OR it's featured (premium boost)
    
    return (
      new Date(listing.createdAt) >= sixtyDaysAgo ||  // Created within last 60 days
      listing.isConfirmed ||                          // Confirmed for upcoming events
      listing.isFeatured                              // Featured listings are always active
    );
  };
  
  // Calculate active listings count
  const activeListingsCount = userListings ? userListings.filter(isListingActive).length : 0;
  
  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: "Login Required",
        description: "You need to be logged in to list a car boot sale. Please login or register.",
        variant: "default",
      });
      setLocation("/login");
    }
  }, [authLoading, isAuthenticated, setLocation, toast]);

  // Define form with zod validation
  const form = useForm<InsertCarBootSale>({
    resolver: zodResolver(insertCarBootSaleSchema.extend({
      // Additional client-side validation
      organiserEmail: insertCarBootSaleSchema.shape.organiserEmail
        .email("Please enter a valid email address"),
      organiserPhone: insertCarBootSaleSchema.shape.organiserPhone
        .regex(/^(\+44|0)7\d{9}$/, "Please enter a valid UK mobile number")
    })),
    defaultValues: {
      name: "",
      location: "",
      address: "",
      description: "",
      daysOfWeek: [],
      startTime: "06:00",
      endTime: "14:00",
      carPrice: 10,
      vanPrice: 15,
      freeParking: true,
      parkingFee: null,
      // New fields
      hasCatering: false,
      petsAllowed: false,
      venueType: "outdoor",
      hasToilets: false,
      // Facilities checklist fields
      hasHotFood: false,
      hasColdDrinks: false,
      hasPicnicTables: false,
      hasIndoorStalls: false,
      hasDisabledAccess: false,
      hasRubbishBins: false,
      hasFirstAid: false,
      hasKidsActivities: false,
      otherInfo: "",
      socialLink: "",
      images: [],
      organiserEmail: "",
      organiserPhone: "",
      showEmail: true,
      showPhone: true,
      what3words: undefined
    }
  });
  
  // Create mutation for submitting the form
  const mutation = useMutation({
    mutationFn: async (data: InsertCarBootSale) => {
      return apiRequest('/api/car-boot-sales', {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    onSuccess: () => {
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/car-boot-sales'] });
      queryClient.invalidateQueries({ queryKey: ['/api/search'] });
      
      // Show success toast
      toast({
        title: "Listing Created",
        description: "Your car boot sale has been successfully listed!",
        variant: "default",
      });
      
      // Redirect to home page
      setLocation("/");
    },
    onError: (error: any) => {
      console.error("Failed to create listing:", error);
      
      // Handle upgrade required error specifically
      if (error.code === "UPGRADE_REQUIRED" || (error.message && error.message.includes("limited to 1 active listing"))) {
        // Use the backend response data if available
        const currentActive = error.currentActiveListings || activeListingsCount;
        const maxActive = error.maxActiveListings || 1;
        
        toast({
          title: "Upgrade Required",
          description: `Free accounts are limited to ${maxActive} active listing. You currently have ${currentActive} active listing(s). Upgrade to Premium for unlimited listings.`,
          variant: "destructive",
          action: (
            <Button 
              onClick={() => setLocation("/subscribe")}
              className="bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-white"
            >
              <Crown className="w-4 h-4 mr-1" />
              Upgrade
            </Button>
          ),
        });
      } else {
        toast({
          title: "Error",
          description: error.message || "Failed to create your listing. Please try again.",
          variant: "destructive",
        });
      }
    }
  });
  
  // Handle form submission
  const onSubmit = (data: InsertCarBootSale) => {
    // Include the coordinates if available
    const formData = {
      ...data,
      // Add these as custom properties that will be stored in the JSON
      ...(coordinates && { 
        latitude: coordinates.lat,
        longitude: coordinates.lng
      })
    };
    mutation.mutate(formData);
  };
  
  // Update freeParking state for UI control
  const handleFreeParkingChange = (checked: boolean) => {
    setFreeParking(checked);
    form.setValue("freeParking", checked);
    if (checked) {
      form.setValue("parkingFee", null);
    }
  };

  // Handle single image upload
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // File validation
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB limit
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast({
        title: "Invalid File Type",
        description: "Please upload a JPEG, PNG or WebP image.",
        variant: "destructive",
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast({
        title: "File Too Large",
        description: "Image must be smaller than 5MB. Please compress your image and try again.",
        variant: "destructive",
      });
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        const dataUrl = e.target.result.toString();
        setSelectedImage(dataUrl);
        form.setValue("images", [dataUrl]);
      }
    };
    reader.readAsDataURL(file);
  };

  // Remove uploaded image
  const removeImage = () => {
    setSelectedImage(null);
    form.setValue("images", []);
  };

  // Handle day selection
  const handleDayToggle = (day: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday') => {
    const newDays = selectedDays.includes(day)
      ? selectedDays.filter(d => d !== day)
      : [...selectedDays, day];
    
    setSelectedDays(newDays);
    form.setValue("daysOfWeek", newDays);
  };

  // Handle description change and word count
  const handleDescriptionChange = (value: string) => {
    const words = value.trim().split(/\s+/).filter(word => word.length > 0);
    setDescriptionWordCount(words.length);
    return value;
  };

  // Show loading state while checking authentication
  if (authLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="p-6 md:p-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
              <h2 className="font-heading text-xl font-semibold text-gray-900 mb-2">
                Loading...
              </h2>
              <p className="text-gray-600">
                Checking your authentication status
              </p>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  // Show authentication required message if not authenticated
  if (!isAuthenticated) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="p-6 md:p-8 text-center">
              <LogIn className="h-16 w-16 mx-auto mb-4 text-gray-400" />
              <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">
                Authentication Required
              </h1>
              <p className="text-gray-600 mb-6">
                You need to be logged in to list a car boot sale. Please login or register to continue.
              </p>
              <div className="flex gap-4 justify-center">
                <Button 
                  onClick={() => setLocation("/login")} 
                  data-testid="button-login"
                >
                  Log In
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setLocation("/register")}
                  data-testid="button-register"
                >
                  Register
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  // Check if user is at their free tier limit (using active listings)
  if (user && !user.isPremium && userListings && activeListingsCount >= 1) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8 max-w-4xl">
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            <div className="p-6 md:p-8 text-center">
              <Crown className="h-16 w-16 mx-auto mb-4 text-yellow-500" />
              <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">
                Upgrade to Premium
              </h1>
              <p className="text-gray-600 mb-6">
                Free accounts are limited to 1 active listing. You currently have {activeListingsCount} active listing{activeListingsCount > 1 ? 's' : ''}.
                Upgrade to Premium for unlimited listings and additional features.
              </p>
              
              <div className="bg-gradient-to-br from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-6 mb-6">
                <h3 className="font-semibold text-gray-900 mb-3 flex items-center justify-center">
                  <Crown className="w-5 h-5 mr-2 text-yellow-500" />
                  Premium Features
                </h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li>• Unlimited active listings</li>
                  <li>• Priority placement in search results</li>
                  <li>• Advanced listing analytics</li>
                  <li>• Featured listing badges</li>
                  <li>• Priority customer support</li>
                </ul>
              </div>
              
              <div className="flex gap-4 justify-center">
                <Button 
                  onClick={() => setLocation("/subscribe")}
                  className="bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-white"
                  data-testid="button-upgrade-premium"
                >
                  <Crown className="w-4 h-4 mr-2" />
                  Upgrade to Premium
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setLocation("/dashboard")}
                  data-testid="button-back-dashboard"
                >
                  Back to Dashboard
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="p-6 md:p-8">
            <div className="flex items-center justify-between mb-4">
              <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900">
                List Your Car Boot Sale
              </h1>
              {user && !user.isPremium && (
                <div className="text-right">
                  <Badge variant="outline" className="text-gray-600 mb-1">Free Tier</Badge>
                  <p className="text-xs text-gray-500">
                    Active Listings: {activeListingsCount}/1
                  </p>
                </div>
              )}
            </div>
            <p className="text-gray-600 mb-6">
              Create a free listing for your car boot sale in just a few minutes. 
              Help buyers find you and increase your footfall!
            </p>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <h2 className="font-heading text-xl font-semibold text-gray-900">
                  Event Details
                </h2>
                
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Event Name</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g. Leeds Central Car Boot Sale" 
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Town/City</FormLabel>
                        <FormControl>
                          <GooglePlacesAutocomplete
                            value={field.value}
                            onChange={(value: string, placeId?: string, location?: { lat: number; lng: number }) => {
                              field.onChange(value);
                              // Store coordinates in state to use when submitting
                              if (location) {
                                console.log("Location coordinates:", location);
                                setCoordinates(location);
                              }
                            }}
                            placeholder="Enter town or city name..."
                            required={true}
                            searchMode="locality"
                          />
                        </FormControl>
                        <FormDescription>
                          The main town or city where your car boot sale is located
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Address</FormLabel>
                        <FormControl>
                          <GooglePlacesAutocomplete
                            value={field.value}
                            onChange={(value: string) => field.onChange(value)}
                            placeholder="Enter specific address or postcode..."
                            required={true}
                            searchMode="address"
                          />
                        </FormControl>
                        <FormDescription>
                          Specific location including street name, venue, or postcode
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="what3words"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>What3Words Location (optional)</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            placeholder="///apple.table.sofa"
                          />
                        </FormControl>
                        <FormDescription>
                          <a href="https://what3words.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                            Find your three words at what3words.com
                          </a>
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Describe your car boot sale - location details, what to expect, special features..."
                          className="resize-none"
                          rows={4}
                          {...field}
                          onChange={(e) => {
                            const value = handleDescriptionChange(e.target.value);
                            field.onChange(value);
                          }}
                          data-testid="textarea-description"
                        />
                      </FormControl>
                      <FormDescription className="flex justify-between items-center">
                        <span>Tell visitors what makes your car boot sale special</span>
                        {user?.isPremium ? (
                          <span className="text-sm text-green-600 font-medium">
                            <Crown className="w-3 h-3 inline mr-1" />
                            Unlimited words (Premium)
                          </span>
                        ) : (
                          <span className={`text-sm ${descriptionWordCount > 100 ? 'text-red-500' : 'text-gray-500'}`}>
                            {descriptionWordCount}/100 words
                          </span>
                        )}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="daysOfWeek"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Calendar className="h-4 w-4" />
                        Days of the Week
                      </FormLabel>
                      <FormControl>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          {[
                            { value: 'monday', label: 'Monday' },
                            { value: 'tuesday', label: 'Tuesday' },
                            { value: 'wednesday', label: 'Wednesday' },
                            { value: 'thursday', label: 'Thursday' },
                            { value: 'friday', label: 'Friday' },
                            { value: 'saturday', label: 'Saturday' },
                            { value: 'sunday', label: 'Sunday' }
                          ].map((day) => (
                            <div key={day.value} className="flex items-center space-x-2">
                              <Checkbox
                                id={`day-${day.value}`}
                                checked={selectedDays.includes(day.value as 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday')}
                                onCheckedChange={() => handleDayToggle(day.value as 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday')}
                                data-testid={`checkbox-${day.value}`}
                              />
                              <label
                                htmlFor={`day-${day.value}`}
                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                              >
                                {day.label}
                              </label>
                            </div>
                          ))}
                        </div>
                      </FormControl>
                      <FormDescription>
                        Select all days when your car boot sale runs
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  <FormField
                    control={form.control}
                    name="startTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Time</FormLabel>
                        <FormControl>
                          <Input 
                            type="time" 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="endTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Time</FormLabel>
                        <FormControl>
                          <Input 
                            type="time" 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <Separator />
                
                <h2 className="font-heading text-xl font-semibold text-gray-900">
                  Pricing Information
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="carPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Price per Car</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                              £
                            </span>
                            <Input 
                              type="number" 
                              min={0}
                              step={0.5}
                              className="pl-8" 
                              {...field}
                              onChange={(e) => field.onChange(parseFloat(e.target.value))} 
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          How much sellers pay for a car pitch
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="vanPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Price per Van</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                              £
                            </span>
                            <Input 
                              type="number" 
                              min={0}
                              step={0.5}
                              className="pl-8" 
                              {...field}
                              onChange={(e) => field.onChange(parseFloat(e.target.value))} 
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          How much sellers pay for a van pitch
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={form.control}
                  name="freeParking"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox 
                          checked={field.value}
                          onCheckedChange={(checked) => {
                            handleFreeParkingChange(checked as boolean);
                          }}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Free parking available for visitors</FormLabel>
                        <FormDescription>
                          Check this if visitors can park for free
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />
                
                {!freeParking && (
                  <FormField
                    control={form.control}
                    name="parkingFee"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Parking Fee (for visitors)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-500">
                              £
                            </span>
                            <Input 
                              type="number" 
                              min={0}
                              step={0.5}
                              className="pl-8" 
                              value={field.value ?? undefined}
                              onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : null)} 
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          How much visitors pay to park
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                
                <Separator />
                
                <h2 className="font-heading text-xl font-semibold text-gray-900">
                  Venue Details & Amenities
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                  <FormField
                    control={form.control}
                    name="venueType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Venue Type</FormLabel>
                        <Select 
                          onValueChange={field.onChange} 
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select venue type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="outdoor">Outdoor</SelectItem>
                            <SelectItem value="indoor">Indoor</SelectItem>
                            <SelectItem value="both">Both Indoor & Outdoor</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          What type of venue is your car boot sale?
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="hasCatering"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 pt-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>
                              Catering Available
                            </FormLabel>
                            <FormDescription>
                              Food and drink available on site
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="hasToilets"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>
                              Toilets Available
                            </FormLabel>
                            <FormDescription>
                              Toilet facilities on site
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="petsAllowed"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>
                              Pets Allowed
                            </FormLabel>
                            <FormDescription>
                              Dogs and other pets welcome
                            </FormDescription>
                          </div>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                
                <Separator className="mt-6" />
                
                <h2 className="font-heading text-xl font-semibold text-gray-900 mt-6">
                  Facilities Checklist
                </h2>
                <p className="text-gray-600 text-sm mb-4">
                  Select all facilities available at your car boot sale to help visitors plan their visit
                </p>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                  <FormField
                    control={form.control}
                    name="hasHotFood"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-hot-food"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <ChefHat className="h-5 w-5 text-orange-500" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">Hot Food</FormLabel>
                            <FormDescription className="text-xs">
                              Hot meals, breakfast items
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="hasColdDrinks"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-cold-drinks"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <Droplets className="h-5 w-5 text-cyan-500" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">Cold Drinks</FormLabel>
                            <FormDescription className="text-xs">
                              Soft drinks, water, cold beverages
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="hasPicnicTables"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-picnic-tables"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <Table className="h-5 w-5 text-green-500" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">Picnic Tables</FormLabel>
                            <FormDescription className="text-xs">
                              Seating areas for families
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="hasIndoorStalls"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-indoor-stalls"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <Building className="h-5 w-5 text-purple-500" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">Indoor Stalls</FormLabel>
                            <FormDescription className="text-xs">
                              Indoor stall spaces available
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="hasDisabledAccess"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-disabled-access"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <Accessibility className="h-5 w-5 text-blue-600" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">Disabled Access</FormLabel>
                            <FormDescription className="text-xs">
                              Wheelchair accessible facilities
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="hasRubbishBins"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-rubbish-bins"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <Trash2 className="h-5 w-5 text-gray-500" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">Rubbish Bins</FormLabel>
                            <FormDescription className="text-xs">
                              Waste disposal facilities
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="hasFirstAid"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-first-aid"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <Shield className="h-5 w-5 text-red-500" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">First Aid</FormLabel>
                            <FormDescription className="text-xs">
                              First aid station available
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="hasKidsActivities"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3 border rounded-lg hover:bg-gray-50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-kids-activities"
                          />
                        </FormControl>
                        <div className="flex items-center space-x-2">
                          <Baby className="h-5 w-5 text-yellow-500" />
                          <div className="space-y-1 leading-none">
                            <FormLabel className="text-sm font-medium">Kids Activities</FormLabel>
                            <FormDescription className="text-xs">
                              Activities and entertainment for children
                            </FormDescription>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="mt-6">
                  <FormField
                    control={form.control}
                    name="otherInfo"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center gap-2">
                          <FormLabel>Car Boot Sale Description</FormLabel>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button type="button" className="text-gray-400 hover:text-gray-600">
                                  <Info className="h-4 w-4" data-testid="info-button-description" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                <p className="text-sm">
                                  Make this as detailed as you can to entice people to your boot sale. Talk about easy access, great location, popular, park nearby for kids etc.
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                        <FormControl>
                          <textarea
                            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            placeholder="Describe your car boot sale in detail to attract more visitors..."
                            {...field}
                            data-testid="textarea-description"
                          />
                        </FormControl>
                        <FormDescription>
                          Detailed description of your car boot sale event
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="mt-6">
                  <FormField
                    control={form.control}
                    name="images"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {user?.isPremium ? (
                            <span className="flex items-center">
                              Photo (up to 10 images) 
                              <Crown className="w-4 h-4 ml-1 text-yellow-500" />
                            </span>
                          ) : (
                            "Photo (1 image allowed)"
                          )}
                        </FormLabel>
                        <FormControl>
                          <div className="w-full">
                            {selectedImage ? (
                              <div className="border rounded-lg p-4">
                                <div className="flex items-start gap-4">
                                  <div className="relative h-32 w-32 bg-gray-100 rounded overflow-hidden">
                                    <img 
                                      src={selectedImage} 
                                      alt="Car boot sale preview" 
                                      className="h-full w-full object-cover"
                                    />
                                    <button
                                      type="button"
                                      onClick={removeImage}
                                      className="absolute top-1 right-1 bg-white rounded-full p-1 shadow-sm hover:bg-gray-200"
                                      data-testid="button-remove-image"
                                    >
                                      <X className="h-4 w-4 text-gray-700" />
                                    </button>
                                  </div>
                                  <div className="flex-1">
                                    <p className="text-sm font-medium text-gray-900">Image uploaded successfully!</p>
                                    <p className="text-xs text-gray-500 mt-1">
                                      You can remove and replace this image if needed.
                                    </p>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      className="mt-2"
                                      onClick={() => document.getElementById('image-upload-input')?.click()}
                                      data-testid="button-replace-image"
                                    >
                                      Replace Image
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div 
                                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gray-400 cursor-pointer"
                                onClick={() => document.getElementById('image-upload-input')?.click()}
                              >
                                <div className="flex justify-center mb-4">
                                  <Upload className="h-12 w-12 text-gray-400" />
                                </div>
                                <h3 className="text-lg font-medium text-gray-900 mb-2">
                                  Add a photo of your car boot sale
                                </h3>
                                <p className="text-sm text-gray-600 mb-4">
                                  Upload one image to showcase your event. A good photo helps attract more visitors!
                                </p>
                                <Button type="button" variant="outline" data-testid="button-upload-image">
                                  <ImageIcon className="mr-2 h-4 w-4" />
                                  Select Image
                                </Button>
                                <p className="text-xs text-gray-500 mt-2">
                                  Supported formats: JPEG, PNG, GIF, WebP (max 5MB)
                                </p>
                              </div>
                            )}
                            <input
                              id="image-upload-input"
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleImageUpload}
                              data-testid="input-image-upload"
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          {user?.isPremium ? (
                            <span className="text-green-600">
                              <Crown className="w-3 h-3 inline mr-1" />
                              Premium Feature: Upload up to 10 high-quality images to showcase your sale!
                            </span>
                          ) : (
                            "Add a photo to help attract more visitors to your sale. Free accounts can upload 1 image."
                          )}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <div className="mt-6">
                  <FormField
                    control={form.control}
                    name="socialLink"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Social Media Link</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="https://facebook.com/yourevent" 
                            {...field} 
                          />
                        </FormControl>
                        <FormDescription>
                          Link to your Facebook event or page
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <Separator className="mt-8" />
                
                <h2 className="font-heading text-xl font-semibold text-gray-900">
                  Contact Information
                </h2>
                
                <FormField
                  control={form.control}
                  name="organiserEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <Input 
                          type="email"
                          placeholder="your@email.com" 
                          {...field} 
                        />
                      </FormControl>
                      <FormDescription>
                        We'll send you event reminders to this email
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="organiserPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input 
                          type="tel"
                          placeholder="e.g. 07123456789" 
                          {...field} 
                        />
                      </FormControl>
                      <FormDescription>
                        Optional SMS notifications about your event
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <FormField
                    control={form.control}
                    name="showEmail"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox 
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>
                            Display email on listing
                          </FormLabel>
                          <FormDescription>
                            Make email visible to potential buyers
                          </FormDescription>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="showPhone"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox 
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>
                            Display phone on listing
                          </FormLabel>
                          <FormDescription>
                            Make phone number visible to potential buyers
                          </FormDescription>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
                
                <Separator className="mt-8" />
                
                {/* Premium Features Section */}
                <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-dashed border-amber-200 rounded-xl p-6 mt-6 relative overflow-hidden">
                  {/* Background decoration */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-amber-100/30 to-orange-100/30 rounded-full -translate-y-16 translate-x-16"></div>
                  
                  <div className="relative">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-gradient-to-r from-amber-400 to-orange-400 rounded-lg">
                          <Crown className="h-6 w-6 text-white" />
                        </div>
                        <div>
                          <h2 className="font-heading text-xl font-bold text-gray-900">
                            Premium Features
                          </h2>
                          <p className="text-sm text-gray-600">
                            Unlock powerful tools to grow your car boot sale
                          </p>
                        </div>
                      </div>
                      <div className="hidden md:flex items-center gap-2 text-amber-600">
                        <Lock className="h-4 w-4" />
                        <span className="text-sm font-medium">Premium Only</span>
                      </div>
                    </div>
                    
                    {/* Premium Features Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      
                      {/* Multiple Photos */}
                      <div className="bg-white/80 rounded-lg p-4 border border-amber-100 opacity-60">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-blue-100 rounded-lg">
                            <Images className="h-5 w-5 text-blue-600" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 mb-1">
                              Upload up to 10 Photos
                            </h3>
                            <p className="text-sm text-gray-600 mb-2">
                              Showcase your event with multiple high-quality images
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-500">
                                Free: 1 photo
                              </span>
                              <span className="text-xs bg-amber-100 px-2 py-1 rounded text-amber-700 font-medium">
                                Premium: 10 photos
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Featured Listing */}
                      <div className="bg-white/80 rounded-lg p-4 border border-amber-100 opacity-60">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-purple-100 rounded-lg">
                            <Star className="h-5 w-5 text-purple-600" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 mb-1">
                              Featured on Homepage
                            </h3>
                            <p className="text-sm text-gray-600 mb-2">
                              Get prime visibility with 7 days of homepage featuring
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-green-100 px-2 py-1 rounded text-green-700 font-medium">
                                3x more visitors
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Event Announcements */}
                      <div className="bg-white/80 rounded-lg p-4 border border-amber-100 opacity-60">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-green-100 rounded-lg">
                            <Megaphone className="h-5 w-5 text-green-600" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 mb-1">
                              Event Announcements
                            </h3>
                            <p className="text-sm text-gray-600 mb-2">
                              Send up to 3 announcements to interested buyers
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-blue-100 px-2 py-1 rounded text-blue-700 font-medium">
                                Weather updates & more
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Multiple Listings */}
                      <div className="bg-white/80 rounded-lg p-4 border border-amber-100 opacity-60">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-indigo-100 rounded-lg">
                            <Calendar className="h-5 w-5 text-indigo-600" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 mb-1">
                              5 Listings per Week
                            </h3>
                            <p className="text-sm text-gray-600 mb-2">
                              List multiple events and manage your calendar
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-500">
                                Free: 1/week
                              </span>
                              <span className="text-xs bg-amber-100 px-2 py-1 rounded text-amber-700 font-medium">
                                Premium: 5/week
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Priority Support */}
                      <div className="bg-white/80 rounded-lg p-4 border border-amber-100 opacity-60">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-pink-100 rounded-lg">
                            <Headphones className="h-5 w-5 text-pink-600" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 mb-1">
                              Priority Support
                            </h3>
                            <p className="text-sm text-gray-600 mb-2">
                              Get help within 2 hours, 7 days a week
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-pink-100 px-2 py-1 rounded text-pink-700 font-medium">
                                Dedicated support line
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Boost Badge */}
                      <div className="bg-white/80 rounded-lg p-4 border border-amber-100 opacity-60">
                        <div className="flex items-start gap-3">
                          <div className="p-2 bg-orange-100 rounded-lg">
                            <Zap className="h-5 w-5 text-orange-600" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900 mb-1">
                              "Boost My Listing" Badge
                            </h3>
                            <p className="text-sm text-gray-600 mb-2">
                              Stand out with a special premium badge
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-orange-100 px-2 py-1 rounded text-orange-700 font-medium">
                                Higher click-through rates
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Upgrade Button */}
                    <div className="text-center">
                      <Button 
                        type="button"
                        size="lg"
                        className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold px-8 py-3 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                        data-testid="button-upgrade-premium"
                        onClick={() => setLocation("/subscribe")}
                      >
                        <Crown className="mr-2 h-5 w-5" />
                        Upgrade to Premium – £25/year
                        <span className="ml-2 bg-white/20 px-2 py-1 rounded text-xs">
                          Save £15!
                        </span>
                      </Button>
                      <p className="text-xs text-gray-600 mt-2">
                        30-day money-back guarantee • Cancel anytime
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="text-sm text-gray-500 mt-4">
                  <p>By listing with us, you agree to our Terms of Service and Privacy Policy.</p>
                  <p className="mt-1">Free accounts are limited to one listing per week. We'll send you a reminder 2 days before your event.</p>
                </div>
                
                <Button 
                  type="submit" 
                  className="w-full bg-primary hover:bg-primary/90"
                  disabled={mutation.isPending}
                >
                  {mutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Creating Listing...
                    </>
                  ) : (
                    "Create Listing"
                  )}
                </Button>
              </form>
            </Form>
          </div>
        </div>
      </div>
    </Layout>
  );
}
