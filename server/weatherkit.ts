import jwt from "jsonwebtoken";
import crypto from "crypto";

interface WeatherKitConfig {
  teamId: string;
  keyId: string;
  privateKey: crypto.KeyObject;
  bundleId: string;
}

interface WeatherKitToken {
  token: string;
  expiresAt: number;
}

interface WeatherKitRequest {
  lat: number;
  lon: number;
  dataSets: string[];
  timezone?: string;
  language?: string;
}

interface WeatherKitCondition {
  conditionCode: string;
  temperature: number;
  temperatureApparent?: number;
  humidity?: number;
  precipitationChance?: number;
  precipitationAmount?: number;
  windSpeed?: number;
  windDirection?: number;
  uvIndex?: number;
  visibility?: number;
}

interface WeatherKitHourlyForecast {
  forecastStart: string;
  temperature: number;
  temperatureApparent: number;
  conditionCode: string;
  humidity: number;
  precipitationChance: number;
  precipitationAmount: number;
  windSpeed: number;
  windDirection: number;
  uvIndex: number;
}

interface WeatherKitDayWeather {
  forecastStart: string;
  temperatureMax: number;
  temperatureMin: number;
  conditionCode: string;
  precipitationChance: number;
  precipitationAmount: number;
  windSpeedMax: number;
  sunrise?: string;
  sunset?: string;
}

interface WeatherKitNextHourPrecipitation {
  startTime: string;
  precipitationChance: number;
  precipitationIntensity: number;
}

interface WeatherKitResponse {
  currentWeather?: WeatherKitCondition;
  forecastHourly?: {
    hours: WeatherKitHourlyForecast[];
  };
  forecastDaily?: {
    days: WeatherKitDayWeather[];
  };
  forecastNextHour?: {
    summary: string;
    minutes: WeatherKitNextHourPrecipitation[];
  };
}

export class WeatherKitService {
  private config: WeatherKitConfig | null = null;
  private cachedToken: WeatherKitToken | null = null;
  private responseCache = new Map<string, { data: any; expiresAt: number }>();
  private isConfigured: boolean = false;
  private configError: string | null = null;

  constructor() {
    try {
      this.config = {
        teamId: process.env.WEATHERKIT_TEAM_ID!,
        keyId: process.env.WEATHERKIT_KEY_ID!,
        privateKey: this.loadPrivateKey(process.env.WEATHERKIT_PRIVATE_KEY!),
        bundleId: "com.carbootsale.weather"
      };

      if (!this.config.teamId || !this.config.keyId || !this.config.privateKey) {
        throw new Error("Missing required WeatherKit environment variables");
      }

      this.isConfigured = true;
      console.log("WeatherKit service initialized successfully with ES256 private key");
    } catch (error) {
      this.isConfigured = false;
      this.configError = error instanceof Error ? error.message : 'Unknown configuration error';
      console.warn("WeatherKit service initialization failed:", this.configError);
      console.warn("WeatherKit features will be disabled. Weather data will fall back to basic service.");
    }
  }

  isAvailable(): boolean {
    return this.isConfigured && this.config !== null;
  }

  getConfigError(): string | null {
    return this.configError;
  }

  private loadPrivateKey(privateKeyEnv: string): crypto.KeyObject {
    if (!privateKeyEnv || privateKeyEnv.trim().length === 0) {
      throw new Error(
        "WEATHERKIT_PRIVATE_KEY environment variable is required and cannot be empty. " +
        "Please set it to a valid ES256 private key in PEM format or base64-encoded PEM format."
      );
    }

    try {
      let keyContent = privateKeyEnv.trim();
      
      console.log("WeatherKit key loading - input type:", typeof keyContent, "length:", keyContent.length);
      
      // Normalize escape sequences
      keyContent = keyContent.replace(/\\n/g, '\n').replace(/\r\n?/g, '\n');
      
      // Case 1: Already properly formatted PEM content
      if (keyContent.includes('-----BEGIN PRIVATE KEY-----') || keyContent.includes('-----BEGIN EC PRIVATE KEY-----')) {
        console.log("WeatherKit: Using direct PEM content");
        return crypto.createPrivateKey({
          key: keyContent,
          format: 'pem'
        });
      }
      
      // Case 2: Base64 encoded key (common for environment variables)
      try {
        // Try to decode as base64 first
        const decoded = Buffer.from(keyContent, 'base64').toString('utf8');
        
        // Check if the decoded content looks like PEM
        if (decoded.includes('-----BEGIN PRIVATE KEY-----')) {
          console.log("WeatherKit: Decoded base64 PEM content");
          return crypto.createPrivateKey({
            key: decoded,
            format: 'pem'
          });
        }
        
        // If decoded content doesn't have headers, treat the original as raw base64 key material
        console.log("WeatherKit: Creating PEM from base64 key material");
        
        // Clean up the base64 string - remove any whitespace
        const cleanBase64 = keyContent.replace(/\s/g, '');
        
        // Format as proper PEM with line breaks every 64 characters
        const base64Lines = [];
        for (let i = 0; i < cleanBase64.length; i += 64) {
          base64Lines.push(cleanBase64.substring(i, i + 64));
        }
        
        const pemContent = [
          '-----BEGIN PRIVATE KEY-----',
          ...base64Lines,
          '-----END PRIVATE KEY-----'
        ].join('\n');
        
        console.log("WeatherKit: Formatted PEM content from base64");
        
        return crypto.createPrivateKey({
          key: pemContent,
          format: 'pem'
        });
      } catch (base64Error) {
        console.log("WeatherKit: Base64 decode failed, trying as raw content");
        
        // Case 4: Raw key material - format as PEM
        const pemContent = [
          '-----BEGIN PRIVATE KEY-----',
          keyContent,
          '-----END PRIVATE KEY-----'
        ].join('\n');
        
        return crypto.createPrivateKey({
          key: pemContent,
          format: 'pem'
        });
      }
    } catch (error) {
      console.error("WeatherKit private key loading failed:", error);
      
      // Try one more time with DER format if PEM fails
      try {
        console.log("WeatherKit: Attempting DER format as fallback");
        const keyBuffer = Buffer.from(privateKeyEnv, 'base64');
        return crypto.createPrivateKey({
          key: keyBuffer,
          format: 'der',
          type: 'pkcs8'
        });
      } catch (derError) {
        console.error("WeatherKit DER fallback also failed:", derError);
      }
      
      throw new Error(
        `Failed to load WeatherKit private key: ${error instanceof Error ? error.message : 'Unknown error'}. ` +
        `Please ensure WEATHERKIT_PRIVATE_KEY environment variable contains a valid ES256 private key in PEM format or base64-encoded PEM format. ` +
        `Do not store private keys in files within the repository for security reasons.`
      );
    }
  }

  private generateJWT(): string {
    if (!this.isConfigured || !this.config) {
      throw new Error(`WeatherKit service not properly configured: ${this.configError}`);
    }

    const now = Math.floor(Date.now() / 1000);
    const expirationTime = now + (20 * 60); // 20 minutes

    const payload = {
      iss: this.config.teamId,
      iat: now,
      exp: expirationTime,
      sub: this.config.bundleId,
      aud: "https://weatherkit.apple.com"
    };

    return jwt.sign(payload, this.config.privateKey, {
      algorithm: "ES256",
      keyid: this.config.keyId
    });
  }

  private getValidToken(): string {
    const now = Date.now();
    
    // Check if we have a cached token that's still valid (with 2 min buffer)
    if (this.cachedToken && this.cachedToken.expiresAt > now + (2 * 60 * 1000)) {
      return this.cachedToken.token;
    }

    // Generate new token
    const token = this.generateJWT();
    this.cachedToken = {
      token,
      expiresAt: now + (18 * 60 * 1000) // 18 minutes (2 min buffer)
    };

    return token;
  }

  private getCacheKey(request: WeatherKitRequest): string {
    return `${request.lat},${request.lon},${request.dataSets.join(',')}`;
  }

  private getCachedResponse(cacheKey: string): any | null {
    const cached = this.responseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    return null;
  }

  private setCachedResponse(cacheKey: string, data: any, ttlMinutes: number = 5): void {
    this.responseCache.set(cacheKey, {
      data,
      expiresAt: Date.now() + (ttlMinutes * 60 * 1000)
    });
  }

  async fetchWeather(request: WeatherKitRequest): Promise<WeatherKitResponse> {
    if (!this.isConfigured) {
      throw new Error(`WeatherKit service not available: ${this.configError}`);
    }

    const cacheKey = this.getCacheKey(request);
    const cached = this.getCachedResponse(cacheKey);
    if (cached) {
      return cached;
    }

    const token = this.getValidToken();
    const { lat, lon, dataSets, timezone = "Europe/London", language = "en-GB" } = request;

    const url = new URL("https://weatherkit.apple.com/api/v1/weather/en/51.507/-0.128");
    url.pathname = `/api/v1/weather/${language}/${lat}/${lon}`;
    url.searchParams.set("dataSets", dataSets.join(","));
    url.searchParams.set("timezone", timezone);

    const response = await fetch(url.toString(), {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`WeatherKit API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    this.setCachedResponse(cacheKey, data);
    return data;
  }

  // Normalize WeatherKit condition codes to OpenWeather-like icons for compatibility
  mapConditionCodeToIcon(conditionCode: string): number {
    const mapping: { [key: string]: number } = {
      // Clear
      "Clear": 800,
      "MostlyClear": 801,
      // Cloudy
      "PartlyCloudy": 802,
      "MostlyCloudy": 803,
      "Cloudy": 804,
      // Rain
      "Drizzle": 300,
      "LightRain": 500,
      "Rain": 501,
      "HeavyRain": 502,
      "Showers": 520,
      // Snow
      "Flurries": 600,
      "LightSnow": 600,
      "Snow": 601,
      "HeavySnow": 602,
      "Blizzard": 602,
      // Storms
      "Thunderstorms": 200,
      "SevereThunderstorms": 210,
      // Atmospheric
      "Foggy": 701,
      "Haze": 721,
      "Smoky": 711,
      "Breezy": 701,
      "Windy": 771,
      "Hot": 800,
      "Cold": 600
    };

    return mapping[conditionCode] || 800; // Default to clear
  }

  // Convert WeatherKit temperature (Celsius) for compatibility
  kelvinToCelsius(kelvin: number): number {
    return Math.round(kelvin - 273.15);
  }

  celsiusToKelvin(celsius: number): number {
    return celsius + 273.15;
  }
}

export const weatherKitService = new WeatherKitService();