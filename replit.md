# Overview

CarBootSale.com is a comprehensive UK-based platform for discovering and listing car boot sales. The application allows users to search for local car boot sales by location and radius, view detailed listings with weather forecasts, and create their own car boot sale listings. The platform features a modern, responsive design with comprehensive search capabilities, user authentication, and premium features for enhanced visibility.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
The frontend is built with React and TypeScript, utilizing a component-based architecture with modern tooling:

- **Framework**: React with TypeScript for type safety and better development experience
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Styling**: Tailwind CSS with shadcn/ui component library for consistent, modern UI components
- **Form Handling**: React Hook Form with Zod validation for robust form management
- **Build Tool**: Vite for fast development and optimized builds

## Backend Architecture
The backend follows a RESTful API design pattern using Node.js and Express:

- **Runtime**: Node.js with TypeScript and ESM modules
- **Framework**: Express.js for HTTP server and API routes
- **Database ORM**: Drizzle ORM for type-safe database operations
- **Authentication**: Session-based authentication using express-session with PostgreSQL session store
- **Password Security**: bcrypt for password hashing
- **File Structure**: Modular architecture separating routes, storage layer, and database configuration

## Database Design
PostgreSQL database with three main tables:

- **users**: User accounts with authentication details and premium status
- **carBootSales**: Car boot sale listings with comprehensive details including location, pricing, amenities, and images
- **sessions**: Session management for user authentication

The schema includes support for:
- Location-based searches with coordinates
- Image storage as URL arrays
- Premium features and pricing tiers
- Comprehensive venue details (indoor/outdoor, facilities, pricing)

## Search and Location Services
Advanced search functionality with multiple integration points:

- **Google Places API**: For address autocomplete and geocoding
- **Location-based Search**: Radius-based filtering using geographical coordinates
- **Weather Integration**: OpenWeather API for real-time weather forecasts
- **UK-specific Features**: Tailored for UK postcodes, phone number formats, and location data

## Authentication System
Session-based authentication with:
- User registration and login
- Password security with bcrypt hashing
- Session persistence using PostgreSQL session store
- Protected routes for authenticated users
- User dashboard for managing listings

## Premium Features
Two-tier system with free and premium accounts:
- **Free**: Basic listings with limited image uploads (2 images)
- **Premium**: Enhanced visibility, more images (up to 10), and featured placement
- Pricing integration for premium upgrades

# External Dependencies

## Third-party APIs
- **Google Maps API**: Places autocomplete, geocoding, and map display
- **OpenWeather API**: Weather forecasting for car boot sale locations

## Database
- **Neon Database**: PostgreSQL serverless database with connection pooling
- **Drizzle ORM**: Type-safe database operations and migrations

## Authentication & Sessions
- **connect-pg-simple**: PostgreSQL session store for Express sessions
- **bcrypt**: Password hashing and verification

## UI Libraries
- **shadcn/ui**: Pre-built accessible UI components based on Radix UI
- **Radix UI**: Headless UI primitives for complex components
- **Tailwind CSS**: Utility-first CSS framework for styling
- **Lucide React**: Icon library for consistent iconography

## Development Tools
- **Vite**: Build tool and development server
- **TypeScript**: Type safety across the entire stack
- **Replit Integration**: Development environment with runtime error handling