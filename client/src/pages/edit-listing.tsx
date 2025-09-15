import { useState, useCallback, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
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
  WashingMachine 
} from "lucide-react";
import { InsertCarBootSale, insertCarBootSaleSchema, CarBootSale } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

// Define venue type to match the schema
type VenueType = "indoor" | "outdoor" | "both";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/auth-context";
import Layout from "@/components/layout";
import { GooglePlacesAutocomplete } from "@/components/google-places-autocomplete";
import { ImageUpload } from "@/components/image-upload";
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

export default function EditListing() {
  const [match, params] = useRoute('/edit-listing/:id');
  const id = params?.id;
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated } = useAuth();
  const [freeParking, setFreeParking] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Fetch the listing data
  const { data: listing } = useQuery<CarBootSale>({
    queryKey: [`/api/car-boot-sales/${id}`],
    enabled: !!id
  });
  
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
      dayOfWeek: "sunday",
      startTime: "06:00",
      endTime: "14:00",
      carPrice: 10,
      vanPrice: 15,
      freeParking: true,
      parkingFee: null,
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
      isPremium: false,
      eventAnnouncement: "",
      organiserEmail: "",
      organiserPhone: "",
      showEmail: true,
      showPhone: true,
      what3words: undefined
    }
  });
  
  // Update form values when listing data is loaded
  useEffect(() => {
    if (listing) {
      setIsLoading(false);
      setFreeParking(listing.freeParking || false);
      setIsPremium(listing.isPremium || false);
      setUploadedImages(listing.images || []);
      
      if (listing.latitude && listing.longitude) {
        setCoordinates({
          lat: listing.latitude,
          lng: listing.longitude
        });
      }
      
      // Reset the form with the listing data
      form.reset({
        name: listing.name,
        location: listing.location,
        address: listing.address || "",
        dayOfWeek: listing.dayOfWeek,
        startTime: listing.startTime,
        endTime: listing.endTime,
        carPrice: listing.carPrice,
        vanPrice: listing.vanPrice,
        freeParking: listing.freeParking,
        parkingFee: listing.parkingFee,
        hasCatering: listing.hasCatering || false,
        petsAllowed: listing.petsAllowed || false,
        venueType: (listing.venueType as VenueType) || "outdoor",
        hasToilets: listing.hasToilets || false,
        // Facilities checklist fields
        hasHotFood: listing.hasHotFood || false,
        hasColdDrinks: listing.hasColdDrinks || false,
        hasPicnicTables: listing.hasPicnicTables || false,
        hasIndoorStalls: listing.hasIndoorStalls || false,
        hasDisabledAccess: listing.hasDisabledAccess || false,
        hasRubbishBins: listing.hasRubbishBins || false,
        hasFirstAid: listing.hasFirstAid || false,
        hasKidsActivities: listing.hasKidsActivities || false,
        otherInfo: listing.otherInfo || "",
        socialLink: listing.socialLink || "",
        images: listing.images || [],
        isPremium: listing.isPremium || false,
        eventAnnouncement: listing.eventAnnouncement || "",
        organiserEmail: listing.organiserEmail || "",
        organiserPhone: listing.organiserPhone || "",
        showEmail: listing.showEmail !== false,
        showPhone: listing.showPhone !== false,
        what3words: listing.what3words || undefined
      });
    }
  }, [listing, form]);
  
  // Create mutation for updating the form
  const mutation = useMutation({
    mutationFn: async (data: InsertCarBootSale) => {
      return apiRequest(`/api/car-boot-sales/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data)
      });
    },
    onSuccess: () => {
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['/api/car-boot-sales'] });
      queryClient.invalidateQueries({ queryKey: [`/api/car-boot-sales/${id}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/car-boot-sales/user'] });
      queryClient.invalidateQueries({ queryKey: ['/api/search'] });
      
      // Show success toast
      toast({
        title: "Listing Updated",
        description: "Your car boot sale has been successfully updated!",
        variant: "default",
      });
      
      // Redirect to the listing page
      setLocation(`/sale/${id}`);
    },
    onError: (error) => {
      console.error("Failed to update listing:", error);
      toast({
        title: "Error",
        description: "Failed to update your listing. Please try again.",
        variant: "destructive",
      });
    }
  });
  
  // Redirect if not authenticated or not the owner
  useEffect(() => {
    if (!isLoading && (!isAuthenticated || (listing && user && listing.userId !== user.id))) {
      toast({
        title: "Access Denied",
        description: "You don't have permission to edit this listing.",
        variant: "destructive",
      });
      setLocation("/");
    }
  }, [isAuthenticated, listing, user, isLoading, setLocation, toast]);
  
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

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <div className="p-6 md:p-8">
            <h1 className="font-heading text-2xl md:text-3xl font-bold text-gray-900 mb-4">
              Edit Listing
            </h1>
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
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="dayOfWeek"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Day of Week</FormLabel>
                        <Select 
                          onValueChange={field.onChange} 
                          defaultValue={field.value}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a day" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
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
                          <Coffee className="h-5 w-5 text-blue-500" />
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
                
                <h2 className="font-heading text-xl font-semibold text-gray-900 mt-8">
                  Premium Features
                </h2>
                <div className="p-4 bg-gradient-to-r from-amber-50 to-yellow-50 rounded-lg border border-amber-100 mt-4">
                  <FormField
                    control={form.control}
                    name="isPremium"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={(checked) => {
                              field.onChange(checked);
                              setIsPremium(!!checked);
                            }}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel className="font-medium">
                            Premium Listing <span className="text-amber-600 ml-1">£4.99</span>
                          </FormLabel>
                          <FormDescription>
                            Get featured placement, upload up to 10 photos, and more visibility
                          </FormDescription>
                          <div className="mt-2 text-xs text-gray-500 grid grid-cols-2 gap-2">
                            <div>
                              <p className="font-semibold">Free listing includes:</p>
                              <ul className="mt-1 space-y-1">
                                <li>• Up to 2 images only</li>
                                <li>• Limited to one listing per week</li>
                                <li>• Standard placement in search</li>
                              </ul>
                            </div>
                            <div>
                              <p className="font-semibold">Premium listing includes:</p>
                              <ul className="mt-1 space-y-1">
                                <li>• Up to 10 images</li>
                                <li>• Featured placement in search</li>
                                <li>• Unlimited listings</li>
                                <li>• Priority support</li>
                              </ul>
                            </div>
                          </div>
                        </div>
                      </FormItem>
                    )}
                  />
                  
                  <div className="mt-4 pl-7">
                    <FormField
                      control={form.control}
                      name="images"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Photos {isPremium ? '(up to 10)' : '(up to 2)'}</FormLabel>
                          <FormControl>
                            <ImageUpload
                              maxImages={10}
                              freeImages={2}
                              isPremium={isPremium}
                              initialImages={field.value}
                              onImagesChange={(images) => {
                                field.onChange(images);
                              }}
                            />
                          </FormControl>
                          <FormDescription>
                            Photos help attract more buyers to your sale.
                            {!isPremium && (
                              <span className="block mt-1 text-amber-600 font-medium">
                                Free accounts are limited to 2 photos only.
                              </span>
                            )}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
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
                
                <div className="mt-6">
                  <FormField
                    control={form.control}
                    name="eventAnnouncement"
                    render={({ field }) => {
                      const characterCount = field.value?.length || 0;
                      const maxCharacters = 1000;
                      return (
                        <FormItem>
                          <FormLabel>Event Announcement (Optional)</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Share important updates with your visitors - e.g. 'Special theme this week: Vintage items only' or 'New parking arrangements - check signage'" 
                              className="min-h-[120px] resize-y"
                              {...field} 
                            />
                          </FormControl>
                          <FormDescription>
                            <div className="flex justify-between items-center">
                              <span>Communicate updates, changes, or special instructions to visitors</span>
                              <span className={`text-xs ${characterCount > maxCharacters ? 'text-red-500' : 'text-gray-500'}`}>
                                {characterCount}/{maxCharacters}
                              </span>
                            </div>
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      );
                    }}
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
