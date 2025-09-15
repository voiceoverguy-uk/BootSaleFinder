import { Calendar, Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  createCalendarEvent, 
  generateGoogleCalendarUrl, 
  generateIcsDataUrl,
  CalendarEvent
} from "@/lib/utils";
import { CarBootSale } from "@shared/schema";
import { useState, useEffect } from "react";

interface AddToCalendarProps {
  sale: CarBootSale;
  className?: string;
}

export function AddToCalendar({ sale, className = "" }: AddToCalendarProps) {
  const [downloadUrls, setDownloadUrls] = useState<{[key: string]: string}>({});

  // Cleanup blob URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(downloadUrls).forEach(url => {
        if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      });
    };
  }, [downloadUrls]);

  // Create calendar event from sale data
  const calendarEvent: CalendarEvent = createCalendarEvent(
    {
      name: sale.name,
      location: sale.location,
      address: sale.address,
      dayOfWeek: sale.dayOfWeek,
      startTime: sale.startTime,
      endTime: sale.endTime,
      carPrice: sale.carPrice,
      vanPrice: sale.vanPrice,
      organiserEmail: sale.organiserEmail ?? undefined,
      organiserPhone: sale.organiserPhone ?? undefined,
      otherInfo: sale.otherInfo,
      what3words: sale.what3words,
    },
    typeof window !== 'undefined' ? window.location.href : undefined
  );

  // Handle Google Calendar
  const handleGoogleCalendar = () => {
    const googleUrl = generateGoogleCalendarUrl(calendarEvent);
    window.open(googleUrl, '_blank', 'noopener,noreferrer');
  };

  // Handle .ics file download for Apple Calendar and Outlook
  const handleIcsDownload = (calendarType: 'apple' | 'outlook') => {
    try {
      // Check if we already have a URL for this type
      if (downloadUrls[calendarType] && downloadUrls[calendarType].startsWith('blob:')) {
        URL.revokeObjectURL(downloadUrls[calendarType]);
      }

      const dataUrl = generateIcsDataUrl(calendarEvent);
      setDownloadUrls(prev => ({ ...prev, [calendarType]: dataUrl }));

      // Create temporary download link
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${sale.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_car_boot_sale.ics`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error(`Error generating ${calendarType} calendar file:`, error);
    }
  };

  // Format the next event date for display
  const nextEventDate = calendarEvent.startDate.toLocaleDateString('en-UK', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const nextEventTime = `${sale.startTime} - ${sale.endTime}`;

  // Cleanup URLs on unmount
  useState(() => {
    return () => {
      Object.values(downloadUrls).forEach(url => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  });

  return (
    <Card className={`w-full ${className}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Add to Calendar</CardTitle>
        </div>
        <div className="text-sm text-muted-foreground">
          <div className="font-medium">Next Event: {nextEventDate}</div>
          <div className="flex items-center gap-2 mt-1">
            <span>{nextEventTime}</span>
            <Badge variant="outline" className="text-xs">
              Every {sale.dayOfWeek}
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-0">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Google Calendar Button */}
          <Button
            onClick={handleGoogleCalendar}
            variant="outline"
            className="h-auto p-3 flex flex-col items-center gap-2 hover:bg-blue-50 hover:border-blue-200 transition-colors"
            data-testid="button-google-calendar"
          >
            <div className="flex items-center gap-2">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="currentColor"
              >
                <path d="M19.5 3H18V1.5c0-.4-.3-.75-.75-.75S16.5 1.1 16.5 1.5V3H7.5V1.5C7.5 1.1 7.2.75 6.75.75S6 1.1 6 1.5V3H4.5C3.1 3 2 4.1 2 5.5v14c0 1.4 1.1 2.5 2.5 2.5h15c1.4 0 2.5-1.1 2.5-2.5v-14C22 4.1 20.9 3 19.5 3zM20 19.5c0 .3-.2.5-.5.5h-15c-.3 0-.5-.2-.5-.5V8h16v11.5zM20 6H4V5.5c0-.3.2-.5.5-.5H6v.75c0 .4.3.75.75.75S7.5 6.15 7.5 5.75V5h9v.75c0 .4.3.75.75.75s.75-.35.75-.75V5h1.5c.3 0 .5.2.5.5V6z"/>
              </svg>
              <ExternalLink className="h-3 w-3" />
            </div>
            <div className="text-center">
              <div className="font-medium text-xs">Google</div>
              <div className="text-xs text-muted-foreground">Calendar</div>
            </div>
          </Button>

          {/* Apple Calendar Button */}
          <Button
            onClick={() => handleIcsDownload('apple')}
            variant="outline"
            className="h-auto p-3 flex flex-col items-center gap-2 hover:bg-gray-50 hover:border-gray-200 transition-colors"
            data-testid="button-apple-calendar"
          >
            <div className="flex items-center gap-2">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="currentColor"
              >
                <path d="M18.5 2c.28 0 .5.22.5.5v3c0 .28-.22.5-.5.5h-13c-.28 0-.5-.22-.5-.5v-3c0-.28.22-.5.5-.5h13zm-13-1c-.83 0-1.5.67-1.5 1.5v3c0 .83.67 1.5 1.5 1.5h13c.83 0 1.5-.67 1.5-1.5v-3c0-.83-.67-1.5-1.5-1.5h-13zm0 8c-.28 0-.5.22-.5.5v11c0 .28.22.5.5.5h13c.28 0 .5-.22.5-.5v-11c0-.28-.22-.5-.5-.5h-13zm13 12h-13c-.83 0-1.5-.67-1.5-1.5v-11c0-.83.67-1.5 1.5-1.5h13c.83 0 1.5.67 1.5 1.5v11c0 .83-.67 1.5-1.5 1.5z"/>
              </svg>
              <Download className="h-3 w-3" />
            </div>
            <div className="text-center">
              <div className="font-medium text-xs">Apple</div>
              <div className="text-xs text-muted-foreground">Calendar</div>
            </div>
          </Button>

          {/* Outlook Calendar Button */}
          <Button
            onClick={() => handleIcsDownload('outlook')}
            variant="outline"
            className="h-auto p-3 flex flex-col items-center gap-2 hover:bg-blue-50 hover:border-blue-200 transition-colors"
            data-testid="button-outlook-calendar"
          >
            <div className="flex items-center gap-2">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="currentColor"
              >
                <path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4H7zm3 6h4v2h-4v-2zm0 3h4v2h-4v-2z"/>
              </svg>
              <Download className="h-3 w-3" />
            </div>
            <div className="text-center">
              <div className="font-medium text-xs">Outlook</div>
              <div className="text-xs text-muted-foreground">Calendar</div>
            </div>
          </Button>
        </div>

        <div className="mt-3 text-xs text-muted-foreground text-center">
          <div className="mb-1">
            📅 Never miss this weekly car boot sale
          </div>
          <div>
            The calendar event includes all details: location, pricing, and contact info
          </div>
        </div>
      </CardContent>
    </Card>
  );
}