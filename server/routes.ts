import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCarBootSaleSchema, searchParamsSchema } from "@shared/schema";
import { z } from "zod";
import { ZodError } from "zod-validation-error";
// Using global fetch() which is available in Node.js

export async function registerRoutes(app: Express): Promise<Server> {
  // Weather API endpoint
  app.get("/api/weather", async (req: Request, res: Response) => {
    try {
      const { location } = req.query;
      
      if (!location || typeof location !== 'string') {
        return res.status(400).json({ message: "Location is required" });
      }
      
      if (!process.env.OPENWEATHER_API_KEY) {
        return res.status(500).json({ message: "Weather API key not configured" });
      }
      
      const apiKey = process.env.OPENWEATHER_API_KEY;
      const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)},uk&appid=${apiKey}`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        return res.status(response.status).json({ 
          message: `Weather API error: ${response.status}`,
          details: await response.text()
        });
      }
      
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error("Weather API error:", error);
      res.status(500).json({ message: "Failed to fetch weather data" });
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
