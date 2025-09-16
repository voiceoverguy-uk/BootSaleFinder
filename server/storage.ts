import { carBootSales, users, type User, type InsertUser, type CarBootSale, type InsertCarBootSale } from "@shared/schema";
import { randomUUID } from "crypto";

// Interface for storage operations
export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByConfirmationToken(token: string): Promise<User | undefined>;
  getUserByStripeCustomerId(customerId: string): Promise<User | undefined>;
  getUserByStripeSubscriptionId(subscriptionId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<User>): Promise<User | undefined>;
  
  // Car boot sale operations
  getCarBootSale(id: number): Promise<CarBootSale | undefined>;
  createCarBootSale(sale: InsertCarBootSale): Promise<CarBootSale>;
  updateCarBootSale(id: number, sale: Partial<CarBootSale>): Promise<CarBootSale | undefined>;
  deleteCarBootSale(id: number): Promise<boolean>;
  
  // Search operations
  searchCarBootSales(
    location?: string, 
    radius?: number,
    dayOfWeek?: string,
    date?: string
  ): Promise<CarBootSale[]>;
  
  // Get all car boot sales
  getAllCarBootSales(limit?: number): Promise<CarBootSale[]>;
  
  // Get car boot sales by user
  getCarBootSalesByUser(userId: number): Promise<CarBootSale[]>;
  
  // Get active car boot sales by user (for free tier limits)
  getActiveCarBootSalesByUser(userId: number): Promise<CarBootSale[]>;
  
  // Count active car boot sales by user (for free tier limits)
  countActiveCarBootSalesByUser(userId: number): Promise<number>;
  
  // Create car boot sale with atomic free tier checking
  createCarBootSaleWithLimitCheck(sale: InsertCarBootSale, userId: number, isPremium: boolean): Promise<{ success: false; error: string; code: string } | { success: true; data: CarBootSale }>;
  
  // Get car boot sales that need reminders
  getCarBootSalesNeedingReminders(): Promise<CarBootSale[]>;
  
  // Geocoding and coordinate operations
  getCarBootSalesNeedingCoordinates(): Promise<CarBootSale[]>;
  updateCarBootSaleCoordinates(id: number, latitude: number, longitude: number): Promise<CarBootSale | undefined>;
  geocodeAndUpdateCarBootSale(id: number): Promise<CarBootSale | undefined>;
}

// In-memory storage implementation
export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private carBootSales: Map<number, CarBootSale>;
  private userCurrentId: number;
  private saleCurrentId: number;
  
  // Mock coordinates for locations (in a real app, would use geocoding API)
  private locationCoordinates: Record<string, {lat: number, lng: number}> = {
    "London": {lat: 51.5074, lng: -0.1278},
    "Manchester": {lat: 53.4808, lng: -2.2426},
    "Birmingham": {lat: 52.4862, lng: -1.8904},
    "Leeds": {lat: 53.8008, lng: -1.5491},
    "Glasgow": {lat: 55.8642, lng: -4.2518},
    "Edinburgh": {lat: 55.9533, lng: -3.1883},
    "Liverpool": {lat: 53.4084, lng: -2.9916},
    "Bristol": {lat: 51.4545, lng: -2.5879},
    "Newcastle": {lat: 54.9783, lng: -1.6178},
    "Sheffield": {lat: 53.3811, lng: -1.4701},
    "Cardiff": {lat: 51.4816, lng: -3.1791},
    "Belfast": {lat: 54.5973, lng: -5.9301},
    "Nottingham": {lat: 52.9548, lng: -1.1581},
    "Southampton": {lat: 50.9097, lng: -1.4044},
    "York": {lat: 53.9599, lng: -1.0873},
    "Wakefield": {lat: 53.6830, lng: -1.4990},
  };

  constructor() {
    this.users = new Map();
    this.carBootSales = new Map();
    this.userCurrentId = 1;
    this.saleCurrentId = 1;
    
    // Initialize with some sample data for development
    this.initializeSampleData();
  }

  // Fake geocoding function that checks if we have the location in our lookup
  // In a real app, this would call a geocoding API
  private getCoordinatesForLocation(location: string): {latitude: number, longitude: number} | null {
    if (!location) return null;
    
    const normalizedLocation = location.toLowerCase().trim();
    
    // Exact match first
    for (const [key, coords] of Object.entries(this.locationCoordinates)) {
      if (normalizedLocation === key.toLowerCase()) {
        return {
          latitude: coords.lat,
          longitude: coords.lng
        };
      }
    }
    
    // Then check for location contains key
    for (const [key, coords] of Object.entries(this.locationCoordinates)) {
      if (normalizedLocation.includes(key.toLowerCase())) {
        return {
          latitude: coords.lat,
          longitude: coords.lng
        };
      }
    }
    
    // Then check if key contains location
    for (const [key, coords] of Object.entries(this.locationCoordinates)) {
      if (key.toLowerCase().includes(normalizedLocation)) {
        return {
          latitude: coords.lat,
          longitude: coords.lng
        };
      }
    }
    
    // Log the location that wasn't found for debugging
    console.log(`Location coordinates not found for: ${location}`);
    
    // Return null instead of default coordinates so search filtering works properly
    return null;
  }
  
  // Calculate distance between two coordinates in miles (using Haversine formula)
  private calculateDistance(
    lat1: number, 
    lon1: number, 
    lat2: number, 
    lon2: number
  ): number {
    const R = 3958.8; // Earth's radius in miles
    const dLat = this.toRad(lat2 - lat1);
    const dLon = this.toRad(lon2 - lon1);
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
  
  private toRad(degrees: number): number {
    return degrees * Math.PI / 180;
  }

  // Initialize with sample data
  private initializeSampleData() {
    // Add a few sample users
    const user1: InsertUser = {
      username: "demo_user",
      password: "password123",
      email: "demo@example.com",
      phone: "07123456789"
    };
    
    this.createUser(user1);
    
    // Add some sample car boot sales
    const locations = [
      {name: "Leeds Central Car Boot Sale", location: "Leeds", address: "Woodhouse Lane, Leeds, LS2 9JT", day: "sunday"},
      {name: "Roundhay Farm Boot Sale", location: "Leeds", address: "Roundhay Road, Leeds, LS8 4AB", day: "saturday"},
      {name: "Headingley Community Boot Sale", location: "Leeds", address: "St Michael's Lane, Leeds, LS6 3BR", day: "wednesday"},
      {name: "Manchester Market Car Boot", location: "Manchester", address: "Cheetham Hill Road, Manchester, M8 0SJ", day: "saturday"},
      {name: "London Fields Car Boot", location: "London", address: "Richmond Road, London, E8 3QN", day: "sunday"},
      {name: "Birmingham City Boot Fair", location: "Birmingham", address: "High Street, Birmingham, B4 7SL", day: "friday"},
      {name: "Wakefield Community Car Boot", location: "Wakefield", address: "Thornes Park, Wakefield, WF2 8QQ", day: "saturday"}
    ];
    
    locations.forEach((loc, i) => {
      const coords = this.getCoordinatesForLocation(loc.location);
      
      const sale: InsertCarBootSale = {
        name: loc.name,
        location: loc.location,
        address: loc.address,
        description: i % 2 === 0 
          ? "Great weekly car boot sale with plenty of stalls selling everything from antiques to household goods. Perfect for treasure hunters and families looking for bargains."
          : "Popular community car boot sale featuring a wide variety of stalls. Come early for the best selection of items at unbeatable prices.",
        daysOfWeek: [loc.day as 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'],
        startTime: i % 2 === 0 ? "6:00" : "7:00",
        endTime: i % 2 === 0 ? "13:00" : "14:00",
        carPrice: 8 + i, // Random prices based on index
        vanPrice: 12 + i,
        freeParking: i % 2 === 0,
        parkingFee: i % 2 === 0 ? null : 2,
        organiserEmail: `organiser${i}@example.com`,
        organiserPhone: `0712345678${i}`,
        // Include sample data for new fields
        hasCatering: i % 3 === 0,
        petsAllowed: i % 2 !== 0,
        venueType: i % 3 === 0 ? 'indoor' : (i % 3 === 1 ? 'outdoor' : 'both'),
        hasToilets: i < 4,
        otherInfo: i % 2 === 0 ? "Gates open 30 minutes before the event starts. Cash only." : undefined,
        socialLink: i % 3 === 0 ? "https://facebook.com/carbootsale" : undefined,
        images: [],
        showEmail: i % 3 !== 0, // Some listings won't show email
        showPhone: i % 4 !== 0  // Some listings won't show phone
      };
      
      this.createCarBootSale({...sale});
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }
  
  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email,
    );
  }
  
  async getUserByConfirmationToken(token: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.emailConfirmationToken === token,
    );
  }

  async getUserByStripeCustomerId(customerId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.stripeCustomerId === customerId,
    );
  }

  async getUserByStripeSubscriptionId(subscriptionId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.stripeSubscriptionId === subscriptionId,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userCurrentId++;
    const user: User = { 
      ...insertUser, 
      id,
      emailConfirmed: false,
      emailConfirmationToken: null,
      emailConfirmationExpiry: null,
      isPremium: false,
      premiumUntil: null,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      subscriptionStatus: null,
      subscriptionRenewsAt: null,
      resetToken: null,
      resetTokenExpiry: null,
      lastLogin: null,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }
  
  async updateUser(id: number, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }
  
  // Car boot sale methods
  async getCarBootSale(id: number): Promise<CarBootSale | undefined> {
    return this.carBootSales.get(id);
  }
  
  async createCarBootSale(sale: InsertCarBootSale): Promise<CarBootSale> {
    const id = this.saleCurrentId++;
    
    // Get coordinates based on the location
    const coords = this.getCoordinatesForLocation(sale.location);
    
    // Make a clean object without spreading to avoid type issues
    const carBootSale: CarBootSale = {
      id,
      name: sale.name,
      location: sale.location,
      address: sale.address,
      description: sale.description,
      daysOfWeek: sale.daysOfWeek,
      startTime: sale.startTime,
      endTime: sale.endTime,
      carPrice: sale.carPrice,
      vanPrice: sale.vanPrice,
      freeParking: sale.freeParking,
      parkingFee: sale.parkingFee ?? null,
      organiserEmail: sale.organiserEmail,
      organiserPhone: sale.organiserPhone,
      latitude: coords ? coords.latitude : null,
      longitude: coords ? coords.longitude : null,
      lastReminder: null,
      userId: null,
      // New fields
      hasCatering: sale.hasCatering ?? false,
      petsAllowed: sale.petsAllowed ?? false,
      venueType: sale.venueType ?? 'outdoor',
      hasToilets: sale.hasToilets ?? false,
      // Facilities checklist fields
      hasHotFood: sale.hasHotFood ?? false,
      hasColdDrinks: sale.hasColdDrinks ?? false,
      hasPicnicTables: sale.hasPicnicTables ?? false,
      hasIndoorStalls: sale.hasIndoorStalls ?? false,
      hasDisabledAccess: sale.hasDisabledAccess ?? false,
      hasRubbishBins: sale.hasRubbishBins ?? false,
      hasFirstAid: sale.hasFirstAid ?? false,
      hasKidsActivities: sale.hasKidsActivities ?? false,
      otherInfo: sale.otherInfo ?? null,
      socialLink: sale.socialLink ?? null,
      images: sale.images ?? [],
      // Security: Premium status is server-controlled, not client-settable
      isPremium: false,
      // Contact display preferences
      showEmail: sale.showEmail ?? true,
      showPhone: sale.showPhone ?? true,
      // What3Words location
      what3words: sale.what3words ?? null,
      // Event announcement for organisers
      eventAnnouncement: sale.eventAnnouncement ?? null,
      // Confirmation fields
      isConfirmed: false,
      confirmationSent: false,
      confirmationSentAt: null,
      confirmationDue: null,
      isFeatured: false,
      viewCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    this.carBootSales.set(id, carBootSale);
    return carBootSale;
  }
  
  async updateCarBootSale(id: number, updates: Partial<CarBootSale>): Promise<CarBootSale | undefined> {
    const sale = this.carBootSales.get(id);
    if (!sale) return undefined;
    
    const updatedSale = { ...sale, ...updates };
    this.carBootSales.set(id, updatedSale);
    return updatedSale;
  }
  
  async deleteCarBootSale(id: number): Promise<boolean> {
    return this.carBootSales.delete(id);
  }
  
  // Search for car boot sales
  async searchCarBootSales(
    location?: string, 
    radius: number = 10,
    dayOfWeek?: string,
    date?: string
  ): Promise<CarBootSale[]> {
    // Start with all results
    let results = Array.from(this.carBootSales.values());
    
    // If location provided, filter by distance
    if (location) {
      const coords = this.getCoordinatesForLocation(location);
      
      if (coords) {
        console.log(`Searching near ${location} with coordinates: ${coords.latitude}, ${coords.longitude}, radius: ${radius} miles`);
        
        // First compute distances for all sales
        results.forEach(sale => {
          if (sale.latitude && sale.longitude) {
            const distance = this.calculateDistance(
              coords.latitude,
              coords.longitude,
              sale.latitude,
              sale.longitude
            );
            
            // Add a distance property for displaying in UI
            (sale as any).distance = parseFloat(distance.toFixed(1));
          } else {
            // For sales without coordinates, set a very large distance
            (sale as any).distance = 9999;
          }
        });
        
        // Then apply the radius filter
        results = results.filter(sale => {
          const distance = (sale as any).distance;
          const withinRadius = distance <= radius;
          
          if (!withinRadius) {
            console.log(`Filtering out "${sale.name}" - distance: ${distance} miles (${location} → ${sale.location})`);
          }
          
          return withinRadius;
        });
        
        console.log(`Found ${results.length} results within ${radius} miles of ${location}`);
      } else {
        console.log(`Warning: No coordinates found for location "${location}"`);
      }
    }
    
    // Filter by day of week if provided
    if (dayOfWeek && dayOfWeek !== "any") {
      results = results.filter(sale => 
        sale.daysOfWeek.some(day => day.toLowerCase() === dayOfWeek.toLowerCase())
      );
    }
    
    // Filter by date if provided (converting date to day of week)
    if (date) {
      const dayOfWeek = new Date(date).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      results = results.filter(sale => 
        sale.daysOfWeek.some(day => day.toLowerCase() === dayOfWeek)
      );
    }
    
    // Sort results by distance if we have that information
    if (location) {
      results.sort((a, b) => {
        const distA = (a as any).distance || 9999;
        const distB = (b as any).distance || 9999;
        return distA - distB;
      });
    }
    
    return results;
  }
  
  // Get all car boot sales
  async getAllCarBootSales(limit: number = 100): Promise<CarBootSale[]> {
    return Array.from(this.carBootSales.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
  
  // Get car boot sales by user
  async getCarBootSalesByUser(userId: number): Promise<CarBootSale[]> {
    return Array.from(this.carBootSales.values())
      .filter(sale => sale.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  // Helper method to determine if a listing is "active" for free tier purposes
  isListingActive(sale: CarBootSale): boolean {
    const now = new Date();
    const sixtyDaysAgo = new Date(now.getTime() - (60 * 24 * 60 * 60 * 1000)); // 60 days ago
    
    // A listing is considered "active" if:
    // 1. It was created within the last 60 days (ongoing regular events)
    // 2. OR it's confirmed for upcoming events (regardless of creation date)
    // 3. OR it's featured (premium boost)
    
    return (
      sale.createdAt >= sixtyDaysAgo ||  // Created within last 60 days
      sale.isConfirmed ||                // Confirmed for upcoming events
      sale.isFeatured                    // Featured listings are always active
    );
  }
  
  // Get active car boot sales by user (for free tier limits)
  async getActiveCarBootSalesByUser(userId: number): Promise<CarBootSale[]> {
    return Array.from(this.carBootSales.values())
      .filter(sale => sale.userId === userId && this.isListingActive(sale))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  // Count active car boot sales by user (for free tier limits)
  async countActiveCarBootSalesByUser(userId: number): Promise<number> {
    return Array.from(this.carBootSales.values())
      .filter(sale => sale.userId === userId && this.isListingActive(sale))
      .length;
  }
  
  // Create car boot sale with atomic free tier checking
  async createCarBootSaleWithLimitCheck(
    sale: InsertCarBootSale, 
    userId: number, 
    isPremium: boolean
  ): Promise<{ success: false; error: string; code: string } | { success: true; data: CarBootSale }> {
    // For non-premium users, check active listing limit atomically
    if (!isPremium) {
      const activeListingsCount = await this.countActiveCarBootSalesByUser(userId);
      if (activeListingsCount >= 5) {
        return {
          success: false,
          error: "Free accounts are limited to 5 active listings. Upgrade to Premium for unlimited listings.",
          code: "UPGRADE_REQUIRED"
        };
      }
    }
    
    // Create the listing if checks pass
    const newSale = await this.createCarBootSale(sale);
    
    // Set the user ID
    const updatedSale = await this.updateCarBootSale(newSale.id, { userId });
    
    return {
      success: true,
      data: updatedSale || newSale
    };
  }
  
  // Get car boot sales that need reminders (2 days before event)
  async getCarBootSalesNeedingReminders(): Promise<CarBootSale[]> {
    const now = new Date();
    const twoDaysLater = new Date();
    twoDaysLater.setDate(now.getDate() + 2);
    
    // Get day of week for 2 days from now
    const targetDayOfWeek = twoDaysLater.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    
    return Array.from(this.carBootSales.values())
      .filter(sale => {
        // Check if this sale runs on the target day and hasn't had a reminder recently
        const isTargetDay = sale.daysOfWeek.some(day => day.toLowerCase() === targetDayOfWeek);
        const needsReminder = !sale.lastReminder || 
          ((now.getTime() - sale.lastReminder.getTime()) > (7 * 24 * 60 * 60 * 1000)); // More than a week since last reminder
        
        return isTargetDay && needsReminder;
      });
  }
  
  // Get car boot sales that need coordinates (missing latitude or longitude)
  async getCarBootSalesNeedingCoordinates(): Promise<CarBootSale[]> {
    return Array.from(this.carBootSales.values())
      .filter(sale => sale.latitude === null || sale.longitude === null);
  }
  
  // Update coordinates for a specific car boot sale
  async updateCarBootSaleCoordinates(id: number, latitude: number, longitude: number): Promise<CarBootSale | undefined> {
    const sale = this.carBootSales.get(id);
    if (!sale) return undefined;
    
    const updatedSale = { 
      ...sale, 
      latitude, 
      longitude,
      updatedAt: new Date()
    };
    
    this.carBootSales.set(id, updatedSale);
    console.log(`Updated coordinates for sale ${id} (${sale.name}): ${latitude}, ${longitude}`);
    return updatedSale;
  }
  
  // Geocode and update a car boot sale's coordinates using the API
  async geocodeAndUpdateCarBootSale(id: number): Promise<CarBootSale | undefined> {
    const sale = this.carBootSales.get(id);
    if (!sale) return undefined;
    
    try {
      // Use the geocoding API endpoint we created
      const geocodeUrl = `http://localhost:5000/api/geocode?location=${encodeURIComponent(sale.address || sale.location)}`;
      const response = await fetch(geocodeUrl);
      
      if (!response.ok) {
        console.error(`Geocoding failed for sale ${id} (${sale.name}): ${response.status}`);
        return sale;
      }
      
      const geocodeData = await response.json();
      
      if (geocodeData.latitude && geocodeData.longitude) {
        return await this.updateCarBootSaleCoordinates(id, geocodeData.latitude, geocodeData.longitude);
      } else {
        console.warn(`No coordinates returned for sale ${id} (${sale.name})`);
        return sale;
      }
    } catch (error) {
      console.error(`Error geocoding sale ${id} (${sale.name}):`, error);
      return sale;
    }
  }
}

// Export the storage instance
export const storage = new MemStorage();
