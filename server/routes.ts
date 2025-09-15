import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCarBootSaleSchema, searchParamsSchema, insertUserSchema } from "@shared/schema";
import { z } from "zod";
import { ZodError } from "zod-validation-error";
import bcrypt from "bcrypt";
import { weatherKitService } from "./weatherkit";

// Middleware to check if user is authenticated
const isAuthenticated = (req: Request, res: Response, next: NextFunction) => {
  if (req.session && req.session.userId) {
    return next();
  }
  
  return res.status(401).json({ message: "Authentication required" });
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Pass environment variables to client
  app.get('/api/config', (req, res) => {
    console.log('Providing API keys to client - Google API Key available:', !!process.env.GOOGLE_API_KEY);
    
    res.json({
      googleApiKey: process.env.GOOGLE_API_KEY
    });
  });
  // Authentication routes
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      
      // Check if username already exists
      const existingUser = await storage.getUserByUsername(userData.username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }
      
      // Check if email already exists
      const existingEmail = await storage.getUserByEmail(userData.email);
      if (existingEmail) {
        return res.status(400).json({ message: "Email already in use" });
      }
      
      // Hash password
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(userData.password, saltRounds);
      
      // Create user with hashed password
      const user = await storage.createUser({
        ...userData,
        password: hashedPassword
      });
      
      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.status(201).json(userWithoutPassword);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      } else {
        console.error("Registration error:", error);
        res.status(500).json({ message: "Failed to register user" });
      }
    }
  });
  
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ message: "Username and password are required" });
      }
      
      // Find user by username
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Compare passwords
      const passwordMatch = await bcrypt.compare(password, user.password);
      if (!passwordMatch) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      // Set session
      req.session.userId = user.id;
      
      // Return user without password
      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Failed to log in" });
    }
  });
  
  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy(err => {
      if (err) {
        return res.status(500).json({ message: "Failed to log out" });
      }
      res.clearCookie("connect.sid");
      res.json({ message: "Logged out successfully" });
    });
  });
  
  app.get("/api/auth/me", async (req: Request, res: Response) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    
    try {
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Return user without password
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Auth error:", error);
      res.status(500).json({ message: "Failed to get user" });
    }
  });
  
  // Get user's car boot sales
  app.get("/api/car-boot-sales/user", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = req.session.userId as number;
      const sales = await storage.getCarBootSalesByUser(userId);
      res.json(sales);
    } catch (error) {
      console.error("Error fetching user's listings:", error);
      res.status(500).json({ message: "Failed to fetch user's listings" });
    }
  });
  
  // Confirm a car boot sale
  app.post("/api/car-boot-sales/:id/confirm", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID format" });
      }
      
      // Get the sale
      const sale = await storage.getCarBootSale(id);
      if (!sale) {
        return res.status(404).json({ message: "Car boot sale not found" });
      }
      
      // Check if the user owns this listing
      if (sale.userId !== req.session.userId) {
        return res.status(403).json({ message: "Not authorized to confirm this listing" });
      }
      
      // Update the sale
      const updatedSale = await storage.updateCarBootSale(id, {
        isConfirmed: true,
        confirmationSent: true,
        confirmationSentAt: new Date(),
      });
      
      res.json(updatedSale);
    } catch (error) {
      console.error("Confirmation error:", error);
      res.status(500).json({ message: "Failed to confirm listing" });
    }
  });
  
  // Weather API endpoint
  app.get("/api/weather", async (req: Request, res: Response) => {
    try {
      const { location, dayOfWeek } = req.query;
      
      if (!location || typeof location !== 'string') {
        return res.status(400).json({ message: "Location is required" });
      }
      
      if (!process.env.OPENWEATHER_API_KEY) {
        return res.status(500).json({ message: "Weather API key not configured" });
      }
      
      const apiKey = process.env.OPENWEATHER_API_KEY;

      // If dayOfWeek is specified, try to get a forecast for that day
      if (dayOfWeek && typeof dayOfWeek === 'string') {
        // Use 5-day forecast API for specific day forecasts
        const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(location)},uk&appid=${apiKey}`;
        
        const forecastResponse = await fetch(forecastUrl);
        
        if (!forecastResponse.ok) {
          return res.status(forecastResponse.status).json({ 
            message: `Weather API error: ${forecastResponse.status}`,
            details: await forecastResponse.text()
          });
        }
        
        const forecastData = await forecastResponse.json();
        
        // Find the forecast for the requested day of week
        const targetDay = dayOfWeek.toLowerCase();
        const today = new Date().getDay();
        const dayMapping = {
          'sunday': 0, 'monday': 1, 'tuesday': 2, 'wednesday': 3, 
          'thursday': 4, 'friday': 5, 'saturday': 6
        };
        
        const targetDayNum = dayMapping[targetDay as keyof typeof dayMapping];
        
        if (targetDayNum === undefined) {
          return res.status(400).json({ message: "Invalid day of week" });
        }
        
        // Calculate how many days in the future this is
        let daysAhead = (targetDayNum - today + 7) % 7;
        if (daysAhead === 0) daysAhead = 7; // If today, get next week
        
        // Can only forecast 5 days ahead
        if (daysAhead > 5) {
          // Return current weather if the target day is too far ahead
          console.log(`Requested day ${targetDay} is ${daysAhead} days ahead, using current weather`);
          const currentUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)},uk&appid=${apiKey}`;
          const currentResponse = await fetch(currentUrl);
          
          if (!currentResponse.ok) {
            return res.status(currentResponse.status).json({ 
              message: `Weather API error: ${currentResponse.status}`,
              details: await currentResponse.text()
            });
          }
          
          const currentData = await currentResponse.json();
          
          // Add metadata about forecast limitations
          return res.json({
            ...currentData,
            forecast_meta: {
              is_forecast: false,
              target_day: targetDay,
              message: "Weather forecast only available up to 5 days ahead. Showing current weather instead."
            }
          });
        }
        
        // Target date for the forecast
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + daysAhead);
        
        // Format as YYYY-MM-DD for comparison
        const targetDateStr = targetDate.toISOString().split('T')[0];
        
        // Find forecast entries for the target date (focusing on midday when possible)
        const dayForecasts = forecastData.list.filter((entry: any) => {
          const entryDate = entry.dt_txt.split(' ')[0];
          return entryDate === targetDateStr;
        });
        
        if (dayForecasts.length === 0) {
          return res.status(404).json({ message: "No forecast available for the requested day" });
        }
        
        // Try to get the forecast for midday (around 12:00 or 15:00)
        // If not available, use the first forecast of the day
        const middayForecast = dayForecasts.find((entry: any) => {
          const time = entry.dt_txt.split(' ')[1];
          return time.startsWith('12:') || time.startsWith('15:');
        }) || dayForecasts[0];
        
        // Format the response to match the structure of the current weather API
        const formattedForecast = {
          ...middayForecast,
          name: forecastData.city.name,
          coord: forecastData.city.coord,
          forecast_meta: {
            is_forecast: true,
            target_day: targetDay,
            target_date: targetDateStr,
            message: `Weather forecast for ${targetDay}, ${daysAhead} days ahead.`
          }
        };
        
        return res.json(formattedForecast);
      }
      
      // If no dayOfWeek specified or other cases, fall back to current weather
      const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)},uk&appid=${apiKey}`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        return res.status(response.status).json({ 
          message: `Weather API error: ${response.status}`,
          details: await response.text()
        });
      }
      
      const data = await response.json();
      res.json({
        ...data,
        forecast_meta: {
          is_forecast: false,
          message: "Current weather conditions."
        }
      });
    } catch (error) {
      console.error("Weather API error:", error);
      res.status(500).json({ message: "Failed to fetch weather data" });
    }
  });
  
  // WeatherKit API endpoints
  app.get("/api/weatherkit/summary", async (req: Request, res: Response) => {
    try {
      const { lat, lon, dayOfWeek } = req.query;
      
      if (!lat || !lon) {
        return res.status(400).json({ message: "Latitude and longitude are required" });
      }
      
      const latitude = parseFloat(lat as string);
      const longitude = parseFloat(lon as string);
      
      if (isNaN(latitude) || isNaN(longitude)) {
        return res.status(400).json({ message: "Invalid latitude or longitude" });
      }
      
      const dataSets = ["currentWeather", "forecastDaily"];
      const weatherData = await weatherKitService.fetchWeather({
        lat: latitude,
        lon: longitude,
        dataSets,
        timezone: "Europe/London"
      });
      
      // If specific day requested, find it in daily forecast
      if (dayOfWeek && typeof dayOfWeek === 'string') {
        const targetDay = dayOfWeek.toLowerCase();
        const dayMapping = {
          'sunday': 0, 'monday': 1, 'tuesday': 2, 'wednesday': 3, 
          'thursday': 4, 'friday': 5, 'saturday': 6
        };
        
        const targetDayNum = dayMapping[targetDay as keyof typeof dayMapping];
        if (targetDayNum !== undefined && weatherData.forecastDaily) {
          const targetDate = new Date();
          let daysAhead = (targetDayNum - targetDate.getDay() + 7) % 7;
          if (daysAhead === 0) daysAhead = 7; // Next week if today
          
          const forecast = weatherData.forecastDaily.days.find((day, index) => {
            const dayDate = new Date(day.forecastStart);
            const expectedDate = new Date(targetDate);
            expectedDate.setDate(expectedDate.getDate() + daysAhead);
            return dayDate.toDateString() === expectedDate.toDateString();
          });
          
          if (forecast) {
            return res.json({
              tempC: Math.round((forecast.temperatureMax + forecast.temperatureMin) / 2),
              tempMaxC: Math.round(forecast.temperatureMax),
              tempMinC: Math.round(forecast.temperatureMin),
              conditionCode: forecast.conditionCode,
              iconId: weatherKitService.mapConditionCodeToIcon(forecast.conditionCode),
              precipitationChance: forecast.precipitationChance,
              windSpeedMph: Math.round(forecast.windSpeedMax * 2.237), // m/s to mph
              sunrise: forecast.sunrise,
              sunset: forecast.sunset,
              forecast_meta: {
                is_forecast: true,
                target_day: targetDay,
                source: "apple_weatherkit"
              }
            });
          }
        }
      }
      
      // Return current weather if no specific day or day not found
      const current = weatherData.currentWeather;
      if (current) {
        return res.json({
          tempC: Math.round(current.temperature),
          feelsLikeC: Math.round(current.temperatureApparent || current.temperature),
          conditionCode: current.conditionCode,
          iconId: weatherKitService.mapConditionCodeToIcon(current.conditionCode),
          humidity: current.humidity,
          precipitationChance: current.precipitationChance,
          windSpeedMph: Math.round((current.windSpeed || 0) * 2.237),
          uvIndex: current.uvIndex,
          visibility: current.visibility,
          forecast_meta: {
            is_forecast: false,
            source: "apple_weatherkit"
          }
        });
      }
      
      return res.status(404).json({ message: "No weather data available" });
    } catch (error) {
      console.error("WeatherKit summary error:", error);
      res.status(500).json({ message: "Failed to fetch weather summary" });
    }
  });
  
  app.get("/api/weatherkit/hourly", async (req: Request, res: Response) => {
    try {
      const { lat, lon, start, end } = req.query;
      
      if (!lat || !lon) {
        return res.status(400).json({ message: "Latitude and longitude are required" });
      }
      
      const latitude = parseFloat(lat as string);
      const longitude = parseFloat(lon as string);
      
      if (isNaN(latitude) || isNaN(longitude)) {
        return res.status(400).json({ message: "Invalid latitude or longitude" });
      }
      
      const weatherData = await weatherKitService.fetchWeather({
        lat: latitude,
        lon: longitude,
        dataSets: ["forecastHourly"],
        timezone: "Europe/London"
      });
      
      if (!weatherData.forecastHourly) {
        return res.status(404).json({ message: "No hourly forecast available" });
      }
      
      // Filter for morning hours (6am-12pm) if no specific time range
      let hours = weatherData.forecastHourly.hours;
      
      if (start && end) {
        const startTime = new Date(start as string);
        const endTime = new Date(end as string);
        hours = hours.filter(hour => {
          const hourTime = new Date(hour.forecastStart);
          return hourTime >= startTime && hourTime <= endTime;
        });
      } else {
        // Default to morning hours (6am-12pm) for the next day or two
        hours = hours.filter(hour => {
          const hourTime = new Date(hour.forecastStart);
          const hourOfDay = hourTime.getHours();
          return hourOfDay >= 6 && hourOfDay <= 12;
        }).slice(0, 14); // Limit to 2 days worth of morning hours
      }
      
      const formattedHours = hours.map(hour => ({
        time: hour.forecastStart,
        tempC: Math.round(hour.temperature),
        feelsLikeC: Math.round(hour.temperatureApparent),
        conditionCode: hour.conditionCode,
        iconId: weatherKitService.mapConditionCodeToIcon(hour.conditionCode),
        precipitationMm: hour.precipitationAmount,
        precipitationChance: hour.precipitationChance,
        windMph: Math.round(hour.windSpeed * 2.237),
        windDirection: hour.windDirection,
        humidity: hour.humidity,
        uvIndex: hour.uvIndex
      }));
      
      res.json({
        hours: formattedHours,
        meta: {
          source: "apple_weatherkit",
          timezone: "Europe/London",
          count: formattedHours.length
        }
      });
    } catch (error) {
      console.error("WeatherKit hourly error:", error);
      res.status(500).json({ message: "Failed to fetch hourly forecast" });
    }
  });
  
  app.get("/api/weatherkit/next-hour", async (req: Request, res: Response) => {
    try {
      const { lat, lon } = req.query;
      
      if (!lat || !lon) {
        return res.status(400).json({ message: "Latitude and longitude are required" });
      }
      
      const latitude = parseFloat(lat as string);
      const longitude = parseFloat(lon as string);
      
      if (isNaN(latitude) || isNaN(longitude)) {
        return res.status(400).json({ message: "Invalid latitude or longitude" });
      }
      
      const weatherData = await weatherKitService.fetchWeather({
        lat: latitude,
        lon: longitude,
        dataSets: ["forecastNextHour"],
        timezone: "Europe/London"
      });
      
      if (!weatherData.forecastNextHour) {
        return res.status(404).json({ message: "No next hour forecast available" });
      }
      
      const nextHour = weatherData.forecastNextHour;
      const minuteForecasts = nextHour.minutes.map(minute => ({
        time: minute.startTime,
        precipitationChance: minute.precipitationChance,
        precipitationIntensity: minute.precipitationIntensity
      }));
      
      res.json({
        summary: nextHour.summary,
        minutes: minuteForecasts,
        meta: {
          source: "apple_weatherkit",
          timezone: "Europe/London"
        }
      });
    } catch (error) {
      console.error("WeatherKit next hour error:", error);
      res.status(500).json({ message: "Failed to fetch next hour forecast" });
    }
  });
  
  // API routes for car boot sales
  app.get("/api/car-boot-sales", async (req: Request, res: Response) => {
    try {
      const sales = await storage.getAllCarBootSales();
      res.json(sales);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch car boot sales" });
    }
  });
  
  // Get a specific car boot sale by ID
  app.get("/api/car-boot-sales/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID format" });
      }
      
      const sale = await storage.getCarBootSale(id);
      if (!sale) {
        return res.status(404).json({ message: "Car boot sale not found" });
      }
      
      res.json(sale);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch car boot sale" });
    }
  });
  
  // Create a new car boot sale
  app.post("/api/car-boot-sales", async (req: Request, res: Response) => {
    try {
      // Validate request body
      const validatedData = insertCarBootSaleSchema.parse(req.body);
      
      // Check if the user has already created a listing in the past 7 days (for free tier)
      // In a real app, this would check against an authenticated user
      
      // Create the listing
      const newSale = await storage.createCarBootSale(validatedData);
      res.status(201).json(newSale);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to create car boot sale" });
    }
  });
  
  // Update a car boot sale
  app.patch("/api/car-boot-sales/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID format" });
      }
      
      // In a real app, check if the user is authorized to update this listing
      
      const updatedSale = await storage.updateCarBootSale(id, req.body);
      if (!updatedSale) {
        return res.status(404).json({ message: "Car boot sale not found" });
      }
      
      res.json(updatedSale);
    } catch (error) {
      res.status(500).json({ message: "Failed to update car boot sale" });
    }
  });
  
  // Delete a car boot sale
  app.delete("/api/car-boot-sales/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID format" });
      }
      
      // In a real app, check if the user is authorized to delete this listing
      
      const success = await storage.deleteCarBootSale(id);
      if (!success) {
        return res.status(404).json({ message: "Car boot sale not found" });
      }
      
      res.status(204).end();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete car boot sale" });
    }
  });
  
  // Search for car boot sales
  app.get("/api/search", async (req: Request, res: Response) => {
    try {
      const location = req.query.location as string;
      const radius = req.query.radius ? parseInt(req.query.radius as string) : 10;
      const dayOfWeek = req.query.dayOfWeek as string;
      const date = req.query.date as string;
      
      // Validate search parameters
      if (location && location.trim() === "") {
        return res.status(400).json({ message: "Location is required" });
      }
      
      // Perform the search
      const results = await storage.searchCarBootSales(
        location,
        radius,
        dayOfWeek,
        date
      );
      
      res.json(results);
    } catch (error) {
      res.status(500).json({ message: "Search failed" });
    }
  });
  
  // Get search suggestions (for autocomplete dropdown)
  app.get("/api/search-suggestions", async (req: Request, res: Response) => {
    try {
      const query = req.query.q as string;
      
      if (!query || query.trim().length < 2) {
        return res.json({ listings: [], locations: [] });
      }
      
      const lowercaseQuery = query.toLowerCase();
      
      // Get all listings
      const allSales = await storage.getAllCarBootSales();
      
      // Filter listings that match the query in name or location
      const matchingListings = allSales
        .filter(sale => 
          sale.name.toLowerCase().includes(lowercaseQuery) || 
          sale.location.toLowerCase().includes(lowercaseQuery)
        )
        .slice(0, 3); // Limit to 3 matches for cleaner UI
      
      // Extract unique locations from all sales
      const allLocations = Array.from(new Set(
        allSales.map(sale => sale.location.split(',')[0].trim())
      ));
      
      // Filter locations that match the query
      let matchingLocations = allLocations
        .filter(location => location.toLowerCase().includes(lowercaseQuery))
        .slice(0, 4); // Limit to 4 locations
      
      // Add common UK city names that match the query but aren't in our data
      const commonUKCities = [
        "London", "Manchester", "Birmingham", "Leeds", "Glasgow", "Liverpool",
        "Edinburgh", "Bristol", "Newcastle", "Sheffield", "Cardiff", "Belfast",
        "Nottingham", "York", "Brighton", "Oxford", "Cambridge", "Southampton"
      ];
      
      // Only add common cities if we have fewer than 4 matches already
      if (matchingLocations.length < 4) {
        const additionalLocations = commonUKCities
          .filter(city => 
            city.toLowerCase().includes(lowercaseQuery) && 
            !matchingLocations.some(loc => loc.toLowerCase() === city.toLowerCase())
          )
          .slice(0, 4 - matchingLocations.length);
          
        matchingLocations = [...matchingLocations, ...additionalLocations];
      }
      
      // Format locations to include "UK" suffix as shown in the screenshot
      const formattedLocations = matchingLocations.map(location => {
        // Add UK suffix if it doesn't already have it
        if (!location.includes("UK") && !location.includes("U.K.")) {
          return `${location}, UK`;
        }
        return location;
      });
      
      res.json({
        listings: matchingListings,
        locations: formattedLocations
      });
    } catch (error) {
      console.error("Search suggestions error:", error);
      res.status(500).json({ message: "Failed to get search suggestions" });
    }
  });
  
  // Endpoint to simulate sending a reminder (in a real app, this would be called by a scheduler)
  app.post("/api/reminders/send", async (req: Request, res: Response) => {
    try {
      const salesNeedingReminders = await storage.getCarBootSalesNeedingReminders();
      
      // In a real app, this would send emails or SMS messages
      // For now, just mark that reminders were sent
      for (const sale of salesNeedingReminders) {
        await storage.updateCarBootSale(sale.id, {
          lastReminder: new Date()
        });
      }
      
      res.json({ 
        message: `Sent reminders for ${salesNeedingReminders.length} upcoming car boot sales`,
        sales: salesNeedingReminders
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to send reminders" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
