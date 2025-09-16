import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertCarBootSaleSchema, searchParamsSchema, insertUserSchema } from "@shared/schema";
import { z } from "zod";
import { ZodError } from "zod-validation-error";
import bcrypt from "bcrypt";
import { weatherKitService } from "./weatherkit";
import * as crypto from "crypto";
import { sendConfirmationEmail, sendWelcomeEmail, sendPaymentReceiptEmail, type PaymentReceiptData } from "./email";
import Stripe from "stripe";
import express from "express";

// Initialize Stripe with proper error handling
let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2024-11-20",
  });
  console.log('Stripe initialized successfully');
} else {
  console.warn('Stripe not initialized - STRIPE_SECRET_KEY not provided');
}

// In-memory cache for geocoding results
interface GeocodeResult {
  latitude: number;
  longitude: number;
  formatted_address: string;
  place_id: string;
  types: string[];
  cached_at: number;
}

const geocodeCache = new Map<string, GeocodeResult>();
const GEOCODE_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

// In-memory cache for processed webhook events (idempotency protection)
const processedWebhookEvents = new Set<string>();
const WEBHOOK_CACHE_SIZE_LIMIT = 10000; // Prevent memory leaks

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
      
      // Generate email confirmation token
      const confirmationToken = crypto.randomBytes(32).toString('hex');
      const confirmationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
      
      // Create user with hashed password and confirmation details
      const user = await storage.createUser({
        ...userData,
        password: hashedPassword
      });
      
      // Update user with confirmation token
      await storage.updateUser(user.id, {
        emailConfirmationToken: confirmationToken,
        emailConfirmationExpiry: confirmationExpiry
      });
      
      // Send confirmation email
      try {
        await sendConfirmationEmail(userData.email, confirmationToken, userData.username);
        console.log(`Confirmation email sent to ${userData.email}`);
      } catch (emailError) {
        console.error('Failed to send confirmation email:', emailError);
        // Don't fail registration if email fails - user can request resend
      }
      
      // Return success message (don't include user data since they're not confirmed)
      res.status(201).json({ 
        message: "Registration successful! Please check your email to confirm your account.",
        email: userData.email
      });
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
  
  // Email confirmation route
  app.get("/api/confirm-email", async (req: Request, res: Response) => {
    try {
      const { token } = req.query;
      
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: "Invalid confirmation token" });
      }
      
      // Find user by confirmation token
      const user = await storage.getUserByConfirmationToken(token);
      if (!user) {
        return res.status(400).json({ message: "Invalid or expired confirmation token" });
      }
      
      // Check if token has expired
      if (!user.emailConfirmationExpiry || new Date() > user.emailConfirmationExpiry) {
        return res.status(400).json({ message: "Confirmation token has expired. Please request a new one." });
      }
      
      // Check if email is already confirmed
      if (user.emailConfirmed) {
        return res.status(400).json({ message: "Email is already confirmed" });
      }
      
      // Update user to confirm email and clear token fields
      await storage.updateUser(user.id, {
        emailConfirmed: true,
        emailConfirmationToken: null,
        emailConfirmationExpiry: null
      });
      
      // Send welcome email
      try {
        await sendWelcomeEmail(user.email, user.username);
        console.log(`Welcome email sent to ${user.email}`);
      } catch (emailError) {
        console.error('Failed to send welcome email:', emailError);
        // Don't fail confirmation if welcome email fails
      }
      
      res.json({ 
        message: "Email confirmed successfully! You can now log in to your account.",
        confirmed: true
      });
    } catch (error) {
      console.error("Email confirmation error:", error);
      res.status(500).json({ message: "Failed to confirm email" });
    }
  });
  
  // Resend confirmation email route
  app.post("/api/auth/resend-confirmation", async (req: Request, res: Response) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      // Always return the same neutral message for security (prevent email enumeration)
      const neutralMessage = "If an account with this email exists, a confirmation email has been sent.";
      
      try {
        // Find user by email
        const user = await storage.getUserByEmail(email);
        
        // Only send email if user exists and email is not already confirmed
        if (user && !user.emailConfirmed) {
          // Generate new confirmation token
          const confirmationToken = crypto.randomBytes(32).toString('hex');
          const confirmationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
          
          // Update user with new token
          await storage.updateUser(user.id, {
            emailConfirmationToken: confirmationToken,
            emailConfirmationExpiry: confirmationExpiry
          });
          
          // Send confirmation email
          try {
            await sendConfirmationEmail(user.email, confirmationToken, user.username);
            console.log(`Resent confirmation email to ${user.email}`);
          } catch (emailError) {
            console.error('Failed to resend confirmation email:', emailError);
            // Don't reveal email sending failure - still return neutral message
          }
        }
        
        // Always return the same message regardless of whether user exists, is confirmed, or email failed
        res.json({ message: neutralMessage });
      } catch (dbError) {
        console.error("Database error in resend confirmation:", dbError);
        // Even on database errors, return neutral message to prevent email enumeration
        res.json({ message: neutralMessage });
      }
    } catch (error) {
      console.error("Resend confirmation error:", error);
      // Return neutral message even on unexpected errors
      res.json({ message: "If an account with this email exists, a confirmation email has been sent." });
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
      
      // Check if email is confirmed
      if (!user.emailConfirmed) {
        return res.status(401).json({ 
          message: "Please confirm your email address before logging in. Check your email for a confirmation link.",
          emailNotConfirmed: true,
          email: user.email
        });
      }
      
      // Update last login
      await storage.updateUser(user.id, {
        lastLogin: new Date()
      });
      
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
  
  // Stripe subscription endpoint
  app.post("/api/create-subscription", isAuthenticated, async (req: Request, res: Response) => {
    try {
      if (!stripe) {
        return res.status(500).json({ 
          error: "Stripe not configured. Missing STRIPE_SECRET_KEY environment variable." 
        });
      }
      
      if (!process.env.STRIPE_PRICE_ID) {
        return res.status(500).json({ 
          error: "Stripe price ID not configured. Missing STRIPE_PRICE_ID environment variable." 
        });
      }

      const userId = req.session.userId;
      if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      // Get user from database
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check if user is already premium
      if (user.isPremium && user.subscriptionStatus === 'active') {
        return res.status(400).json({ message: "User already has an active premium subscription" });
      }

      let customerId = user.stripeCustomerId;
      
      // Create Stripe customer if doesn't exist
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          name: user.username,
          metadata: {
            userId: user.id.toString(),
          },
        });
        
        customerId = customer.id;
        
        // Update user with Stripe customer ID
        await storage.updateUser(user.id, {
          stripeCustomerId: customerId
        });
      }

      // Check for existing incomplete subscriptions to prevent duplicates
      if (user.stripeSubscriptionId) {
        try {
          const existingSubscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
          if (existingSubscription.status === 'incomplete' && existingSubscription.latest_invoice) {
            const invoice = existingSubscription.latest_invoice as any;
            const paymentIntent = invoice.payment_intent;
            if (paymentIntent && paymentIntent.client_secret) {
              console.log(`Reusing existing incomplete subscription ${existingSubscription.id} for user ${user.id}`);
              return res.json({
                subscriptionId: existingSubscription.id,
                clientSecret: paymentIntent.client_secret,
              });
            }
          }
        } catch (error) {
          console.log(`Existing subscription ${user.stripeSubscriptionId} not found or invalid, creating new one`);
        }
      }

      // Create subscription
      const subscription = await stripe.subscriptions.create({
        customer: customerId,
        items: [{
          price: process.env.STRIPE_PRICE_ID,
        }],
        payment_behavior: 'default_incomplete',
        payment_settings: {
          save_default_payment_method: 'on_subscription',
        },
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          userId: user.id.toString(),
        },
      });

      // Update user with subscription info - use type assertion for Stripe object
      const stripeSubscription = subscription as any;
      await storage.updateUser(user.id, {
        stripeCustomerId: customerId,
        stripeSubscriptionId: stripeSubscription.id,
        subscriptionStatus: stripeSubscription.status,
        subscriptionRenewsAt: stripeSubscription.current_period_end ? new Date(stripeSubscription.current_period_end * 1000) : undefined,
      });

      // Handle the expanded invoice and payment intent with type assertions
      const subscriptionForInvoice = subscription as any;
      const invoice = subscriptionForInvoice.latest_invoice as any;
      const paymentIntent = invoice.payment_intent as any;
      const clientSecret = paymentIntent?.client_secret || null;

      console.log(`Created subscription ${subscription.id} for user ${user.id}`);

      const subscriptionForResponse = subscription as any;
      res.json({
        subscriptionId: subscriptionForResponse.id,
        clientSecret: clientSecret,
      });

    } catch (error: any) {
      console.error('Stripe subscription error:', error);
      
      // Handle specific Stripe errors
      if (error.type === 'StripeCardError') {
        res.status(400).json({ 
          error: `Payment failed: ${error.message}`,
          type: 'card_error'
        });
      } else if (error.type === 'StripeInvalidRequestError') {
        res.status(400).json({ 
          error: `Invalid request: ${error.message}`,
          type: 'invalid_request'
        });
      } else {
        res.status(500).json({ 
          error: "Failed to create subscription. Please try again.",
          message: error.message 
        });
      }
    }
  });

  // Stripe webhook endpoint for subscription status updates
  // SECURITY CRITICAL: This route uses raw body parsing middleware added above
  app.post("/api/stripe/webhook", async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'];

    if (!stripe) {
      console.error('Stripe not configured for webhook');
      return res.status(400).send('Stripe not configured');
    }

    if (!sig) {
      console.error('Missing stripe signature');
      return res.status(400).send('Missing stripe signature');
    }

    // Ensure we have the webhook secret for security
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!endpointSecret) {
      console.error('SECURITY CRITICAL: STRIPE_WEBHOOK_SECRET not configured. Rejecting webhook.');
      return res.status(400).send('Webhook secret not configured');
    }

    let event: Stripe.Event;

    try {
      // SECURITY: Verify webhook signature with raw body
      // req.body is now a Buffer thanks to express.raw middleware
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
      console.log(`Verified webhook event: ${event.type}`);
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      // Handle the event
      switch (event.type) {
        case 'invoice.payment_succeeded':
          const invoice = event.data.object as any;
          
          // IDEMPOTENCY PROTECTION: Check if we've already processed this event
          const eventKey = `${event.type}-${event.id}-${invoice.id}`;
          if (processedWebhookEvents.has(eventKey)) {
            console.log(`Skipping duplicate webhook event: ${eventKey}`);
            break;
          }
          
          // Add to processed events cache
          processedWebhookEvents.add(eventKey);
          
          // Prevent memory leaks by maintaining cache size
          if (processedWebhookEvents.size > WEBHOOK_CACHE_SIZE_LIMIT) {
            // Remove oldest entries (simple FIFO approach)
            const entries = Array.from(processedWebhookEvents);
            entries.slice(0, 1000).forEach(entry => processedWebhookEvents.delete(entry));
          }
          
          if (invoice.subscription) {
            // Handle both initial and recurring subscription payments
            const subscriptionId = typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription.id;
            const subscriptionResponse = await stripe.subscriptions.retrieve(subscriptionId);
            const retrievedSubscription = subscriptionResponse as any;
            
            // Find user by customer ID using efficient lookup
            const customerId = typeof retrievedSubscription.customer === 'string' ? retrievedSubscription.customer : retrievedSubscription.customer.id;
            const user = await storage.getUserByStripeCustomerId(customerId);
            
            if (user) {
              // Update user with subscription details and store subscription ID
              await storage.updateUser(user.id, {
                subscriptionStatus: 'active',
                isPremium: true,
                stripeSubscriptionId: subscriptionId,
                premiumUntil: retrievedSubscription.current_period_end ? new Date(retrievedSubscription.current_period_end * 1000) : undefined,
                subscriptionRenewsAt: retrievedSubscription.current_period_end ? new Date(retrievedSubscription.current_period_end * 1000) : undefined,
              });
              
              // Send payment receipt email after successful payment processing
              try {
                // CRITICAL FIX: Use actual invoice data instead of defaulting to £25
                if (!invoice.amount_paid || invoice.amount_paid <= 0) {
                  console.log(`Skipping receipt email for £0 or invalid amount. Invoice ${invoice.id}, amount: ${invoice.amount_paid}`);
                } else {
                  // Use actual currency and amount from invoice
                  const currency = invoice.currency || 'gbp';
                  const amountInMajorUnits = invoice.amount_paid / 100; // Convert from smallest currency unit
                  
                  // CRITICAL FIX: Use actual renewal date from subscription, no fallback
                  if (!retrievedSubscription.current_period_end) {
                    console.warn(`No renewal date available for subscription ${subscriptionId}. Skipping receipt email.`);
                  } else {
                    const renewalDate = new Date(retrievedSubscription.current_period_end * 1000);
                    
                    // Enhanced receipt data
                    const receiptData = {
                      amount: amountInMajorUnits,
                      currency: currency.toUpperCase(),
                      renewalDate,
                      invoiceUrl: invoice.hosted_invoice_url,
                      invoiceNumber: invoice.number,
                      paymentDate: new Date(invoice.created * 1000),
                      billingReason: invoice.billing_reason || 'unknown'
                    };
                    
                    // Send payment receipt email with enhanced data
                    const emailSent = await sendPaymentReceiptEmail(
                      user.email,
                      user.username,
                      receiptData
                    );
                    
                    if (emailSent) {
                      console.log(`Payment receipt email sent successfully to ${user.email} for user ${user.id}. Amount: ${amountInMajorUnits} ${currency.toUpperCase()}, Invoice: ${invoice.number}`);
                    } else {
                      console.warn(`Failed to send payment receipt email to ${user.email} for user ${user.id} - email service may not be configured`);
                    }
                  }
                }
              } catch (emailError) {
                console.error(`Error sending payment receipt email to user ${user.id}:`, emailError);
                // Continue processing - don't fail the webhook if email fails
              }
              
              const billingReason = invoice.billing_reason || 'unknown';
              if (billingReason === 'subscription_create') {
                console.log(`Initial subscription payment succeeded for user ${user.id} - premium activated`);
              } else if (billingReason === 'subscription_cycle') {
                console.log(`Subscription renewed for user ${user.id} - premium extended`);
              } else {
                console.log(`Subscription payment succeeded (${billingReason}) for user ${user.id} - premium status updated`);
              }
            }
          }
          break;

        case 'customer.subscription.updated':
          const updatedSubscription = event.data.object as any;
          // Find user by subscription ID using efficient lookup
          const user = await storage.getUserByStripeSubscriptionId(updatedSubscription.id);
          
          if (user) {
            const isPremium = updatedSubscription.status === 'active';
            // Handle updated subscription data with type assertion
            await storage.updateUser(user.id, {
              subscriptionStatus: updatedSubscription.status,
              isPremium,
              premiumUntil: isPremium && updatedSubscription.current_period_end ? new Date(updatedSubscription.current_period_end * 1000) : undefined,
              subscriptionRenewsAt: updatedSubscription.current_period_end ? new Date(updatedSubscription.current_period_end * 1000) : undefined,
            });
            console.log(`Subscription ${updatedSubscription.status} for user ${user.id}`);
          }
          break;

        case 'customer.subscription.deleted':
          const canceledSubscription = event.data.object as any;
          // Find user by subscription ID using efficient lookup
          const canceledUser = await storage.getUserByStripeSubscriptionId(canceledSubscription.id);
          
          if (canceledUser) {
            await storage.updateUser(canceledUser.id, {
              subscriptionStatus: 'canceled',
              isPremium: false,
              premiumUntil: undefined,
              subscriptionRenewsAt: undefined,
            });
            console.log(`Subscription canceled for user ${canceledUser.id}`);
          }
          break;

        default:
          console.log(`Unhandled event type ${event.type}`);
      }

      res.json({ received: true });
    } catch (error) {
      console.error('Webhook handler error:', error);
      res.status(500).json({ error: 'Webhook handler failed' });
    }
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
      
      // Get user details to check premium status
      const user = await storage.getUser(req.session.userId as number);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // For non-premium users, check if confirming this listing would exceed the limit
      if (!user.isPremium) {
        const activeCount = await storage.countActiveCarBootSalesByUser(user.id);
        const wasActive = storage.isListingActive(sale);
        const wouldBeActive = true; // Confirmed listings are always active
        
        if (!wasActive && wouldBeActive && activeCount >= 5) {
          return res.status(403).json({
            message: "Free accounts are limited to 5 active listings. Confirming this listing would exceed your limit. Upgrade to Premium for unlimited listings.",
            code: "UPGRADE_REQUIRED",
            currentActiveListings: activeCount,
            maxActiveListings: 5,
            isPremium: false
          });
        }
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
  
  // WeatherKit API endpoints with fallback logic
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
      
      // Check if WeatherKit is available
      if (!weatherKitService.isAvailable()) {
        console.log('WeatherKit unavailable, returning synthetic data for summary endpoint');
        // Return synthetic weather data with expected schema
        const syntheticData = {
          tempC: 12,
          tempMaxC: 15,
          tempMinC: 8,
          feelsLikeC: 11,
          conditionCode: "partly-cloudy",
          iconId: 802,
          humidity: 65,
          precipitationChance: 30,
          windSpeedMph: 8,
          uvIndex: 3,
          visibility: 10,
          forecast_meta: {
            is_forecast: dayOfWeek ? true : false,
            target_day: dayOfWeek || undefined,
            source: "synthetic_fallback",
            message: "Weather service temporarily unavailable. Showing typical UK weather conditions."
          }
        };
        return res.json(syntheticData);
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
      // Return synthetic fallback data instead of 500 error
      const fallbackData = {
        tempC: 12,
        tempMaxC: 15,
        tempMinC: 8,
        feelsLikeC: 11,
        conditionCode: "partly-cloudy",
        iconId: 802,
        humidity: 65,
        precipitationChance: 30,
        windSpeedMph: 8,
        uvIndex: 3,
        visibility: 10,
        forecast_meta: {
          is_forecast: false,
          source: "error_fallback",
          message: "Weather service error. Showing typical UK weather conditions."
        }
      };
      res.json(fallbackData);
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
      
      // Check if WeatherKit is available
      if (!weatherKitService.isAvailable()) {
        console.log('WeatherKit unavailable, returning synthetic hourly data');
        // Generate synthetic hourly forecast for the next 12 hours
        const syntheticHours = [];
        const now = new Date();
        for (let i = 0; i < 12; i++) {
          const hourTime = new Date(now.getTime() + (i + 1) * 60 * 60 * 1000);
          syntheticHours.push({
            time: hourTime.toISOString(),
            tempC: Math.round(10 + Math.sin(i * 0.5) * 4), // Varying temp throughout day
            feelsLikeC: Math.round(9 + Math.sin(i * 0.5) * 4),
            conditionCode: i % 4 === 0 ? "rain" : "partly-cloudy",
            iconId: i % 4 === 0 ? 500 : 802,
            precipitationMm: i % 4 === 0 ? 1.2 : 0,
            precipitationChance: i % 4 === 0 ? 0.6 : 0.2, // As decimal for percentage
            windMph: 6 + Math.random() * 4,
            windDirection: 225,
            humidity: 60 + Math.random() * 20,
            uvIndex: Math.max(0, 4 - Math.abs(i - 6)) // Peak at midday
          });
        }
        
        return res.json({
          hours: syntheticHours,
          meta: {
            source: "synthetic_fallback",
            timezone: "Europe/London",
            count: syntheticHours.length,
            message: "Weather service temporarily unavailable. Showing typical UK hourly conditions."
          }
        });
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
      // Return synthetic fallback data instead of 500 error
      const now = new Date();
      const fallbackHours = [];
      for (let i = 0; i < 8; i++) {
        const hourTime = new Date(now.getTime() + (i + 1) * 60 * 60 * 1000);
        fallbackHours.push({
          time: hourTime.toISOString(),
          tempC: 11 + Math.sin(i * 0.4) * 3,
          feelsLikeC: 10 + Math.sin(i * 0.4) * 3,
          conditionCode: "partly-cloudy",
          iconId: 802,
          precipitationMm: 0.1,
          precipitationChance: 25,
          windMph: 7,
          windDirection: 225,
          humidity: 65,
          uvIndex: Math.max(0, 3 - Math.abs(i - 4))
        });
      }
      
      res.json({
        hours: fallbackHours,
        meta: {
          source: "error_fallback",
          timezone: "Europe/London",
          count: fallbackHours.length,
          message: "Weather service error. Showing typical UK hourly conditions."
        }
      });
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
      
      // Check if WeatherKit is available
      if (!weatherKitService.isAvailable()) {
        console.log('WeatherKit unavailable, returning synthetic next-hour data');
        // Generate synthetic next-hour precipitation forecast
        const syntheticMinutes = [];
        const now = new Date();
        for (let i = 0; i < 60; i += 5) {
          const minuteTime = new Date(now.getTime() + i * 60 * 1000);
          syntheticMinutes.push({
            time: minuteTime.toISOString(),
            precipitationChance: 20 + Math.sin(i * 0.1) * 15,
            precipitationIntensity: Math.max(0, Math.sin(i * 0.08) * 0.5)
          });
        }
        
        return res.json({
          summary: "Light rain possible in the next hour with varying intensity.",
          minutes: syntheticMinutes,
          meta: {
            source: "synthetic_fallback",
            timezone: "Europe/London",
            message: "Weather service temporarily unavailable. Showing typical UK precipitation patterns."
          }
        });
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
      // Return synthetic fallback data instead of 500 error
      const now = new Date();
      const fallbackMinutes = [];
      for (let i = 0; i < 60; i += 10) {
        const minuteTime = new Date(now.getTime() + i * 60 * 1000);
        fallbackMinutes.push({
          time: minuteTime.toISOString(),
          precipitationChance: 25,
          precipitationIntensity: 0.1
        });
      }
      
      res.json({
        summary: "Typical UK weather conditions with light precipitation possible.",
        minutes: fallbackMinutes,
        meta: {
          source: "error_fallback",
          timezone: "Europe/London",
          message: "Weather service error. Showing typical UK precipitation patterns."
        }
      });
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
  app.post("/api/car-boot-sales", isAuthenticated, async (req: Request, res: Response) => {
    try {
      // Validate request body
      const validatedData = insertCarBootSaleSchema.parse(req.body);
      
      // Get authenticated user from session
      const userId = req.session.userId as number;
      
      // Get user details to check premium status
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Use atomic creation method with limit checking
      const result = await storage.createCarBootSaleWithLimitCheck(validatedData, userId, user.isPremium || false);
      
      if (!result.success) {
        // Get current active count for better error messaging
        const activeCount = await storage.countActiveCarBootSalesByUser(userId);
        return res.status(403).json({ 
          message: result.error,
          code: result.code,
          currentActiveListings: activeCount,
          maxActiveListings: 1,
          isPremium: user.isPremium || false
        });
      }
      
      res.status(201).json(result.data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      console.error("Create listing error:", error);
      res.status(500).json({ message: "Failed to create car boot sale" });
    }
  });
  
  // Update a car boot sale
  app.patch("/api/car-boot-sales/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID format" });
      }
      
      // Get authenticated user from session
      const userId = req.session.userId as number;
      
      // Check if listing exists and verify ownership
      const existingSale = await storage.getCarBootSale(id);
      if (!existingSale) {
        return res.status(404).json({ message: "Car boot sale not found" });
      }
      
      if (existingSale.userId !== userId) {
        return res.status(403).json({ message: "You don't have permission to update this listing" });
      }
      
      // Get user details to check premium status
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Validate request body
      const validatedData = insertCarBootSaleSchema.parse(req.body);
      
      // Check free tier limits for non-premium users
      if (!user.isPremium) {
        // Check if this update would activate a currently inactive listing
        const wasActive = storage.isListingActive(existingSale);
        
        // Create a temporary updated sale to check if it would become active
        const tempUpdatedSale = { ...existingSale, ...validatedData };
        const wouldBeActive = storage.isListingActive(tempUpdatedSale);
        
        // If the listing is becoming active and wasn't active before
        if (wouldBeActive && !wasActive) {
          const activeCount = await storage.countActiveCarBootSalesByUser(userId);
          if (activeCount >= 5) {
            return res.status(403).json({ 
              message: "Free accounts are limited to 5 active listings. This update would exceed your limit. Upgrade to Premium for unlimited listings.",
              code: "UPGRADE_REQUIRED",
              currentActiveListings: activeCount,
              maxActiveListings: 5,
              isPremium: false
            });
          }
        }
      }
      
      const updatedSale = await storage.updateCarBootSale(id, validatedData);
      if (!updatedSale) {
        return res.status(404).json({ message: "Car boot sale not found" });
      }
      
      res.json(updatedSale);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      console.error("Update listing error:", error);
      res.status(500).json({ message: "Failed to update car boot sale" });
    }
  });
  
  // Delete a car boot sale
  app.delete("/api/car-boot-sales/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "Invalid ID format" });
      }
      
      // Get authenticated user from session
      const userId = req.session.userId as number;
      
      // Check if listing exists and verify ownership
      const existingSale = await storage.getCarBootSale(id);
      if (!existingSale) {
        return res.status(404).json({ message: "Car boot sale not found" });
      }
      
      if (existingSale.userId !== userId) {
        return res.status(403).json({ message: "You don't have permission to delete this listing" });
      }
      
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

  // Geocoding endpoint using Google Places API with caching
  app.get("/api/geocode", async (req: Request, res: Response) => {
    try {
      const { location } = req.query;
      
      if (!location || typeof location !== 'string') {
        return res.status(400).json({ message: "Location parameter is required" });
      }
      
      // Normalize the location string for cache key
      const cacheKey = location.toLowerCase().trim();
      const now = Date.now();
      
      // Check cache first
      const cachedResult = geocodeCache.get(cacheKey);
      if (cachedResult && (now - cachedResult.cached_at) < GEOCODE_CACHE_TTL) {
        console.log(`Using cached geocoding result for: "${location}"`);
        return res.json({
          latitude: cachedResult.latitude,
          longitude: cachedResult.longitude,
          formatted_address: cachedResult.formatted_address,
          place_id: cachedResult.place_id,
          types: cachedResult.types,
          geocoding_meta: {
            original_query: location,
            result_count: 1,
            accuracy: 'CACHED',
            source: 'cache',
            cached_at: new Date(cachedResult.cached_at).toISOString()
          }
        });
      }
      
      if (!process.env.GOOGLE_API_KEY) {
        return res.status(500).json({ message: "Google API key not configured" });
      }
      
      // Use Google Places Geocoding API to get accurate coordinates
      const googleApiKey = process.env.GOOGLE_API_KEY;
      const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(location)}&region=uk&key=${googleApiKey}`;
      
      console.log(`Geocoding location via Google API: "${location}"`);
      
      const response = await fetch(geocodeUrl);
      
      if (!response.ok) {
        console.error(`Google Geocoding API error: ${response.status}`);
        return res.status(response.status).json({ 
          message: `Geocoding API error: ${response.status}`,
          error: await response.text()
        });
      }
      
      const data = await response.json();
      
      if (data.status !== 'OK' || !data.results || data.results.length === 0) {
        console.log(`No geocoding results for location: "${location}". Status: ${data.status}`);
        return res.status(404).json({ 
          message: "Location not found",
          status: data.status,
          location: location
        });
      }
      
      // Get the first (most accurate) result
      const result = data.results[0];
      
      // Cache the result
      const cacheData: GeocodeResult = {
        latitude: result.geometry.location.lat,
        longitude: result.geometry.location.lng,
        formatted_address: result.formatted_address,
        place_id: result.place_id,
        types: result.types,
        cached_at: now
      };
      geocodeCache.set(cacheKey, cacheData);
      
      // Clean up expired cache entries periodically (every 100th request)
      if (Math.random() < 0.01) {
        Array.from(geocodeCache.entries()).forEach(([key, value]) => {
          if ((now - value.cached_at) >= GEOCODE_CACHE_TTL) {
            geocodeCache.delete(key);
          }
        });
      }
      
      const coordinates = {
        latitude: result.geometry.location.lat,
        longitude: result.geometry.location.lng,
        formatted_address: result.formatted_address,
        place_id: result.place_id,
        types: result.types,
        geocoding_meta: {
          original_query: location,
          result_count: data.results.length,
          accuracy: result.geometry.location_type || 'APPROXIMATE',
          source: 'google_geocoding_fresh'
        }
      };
      
      console.log(`Geocoded "${location}" to: ${coordinates.latitude}, ${coordinates.longitude} (${coordinates.formatted_address}) - cached for future use`);
      
      res.json(coordinates);
    } catch (error) {
      console.error("Geocoding error:", error);
      res.status(500).json({ 
        message: "Failed to geocode location",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
