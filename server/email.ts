// Email service using SendGrid
// Based on blueprint:javascript_sendgrid integration
import { MailService } from '@sendgrid/mail';

// Initialize SendGrid service
let mailService: MailService | null = null;

function initializeMailService() {
  if (!mailService && process.env.SENDGRID_API_KEY) {
    mailService = new MailService();
    mailService.setApiKey(process.env.SENDGRID_API_KEY!);
  }
  return mailService;
}

interface EmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

// Base email sending function
async function sendEmail(params: EmailParams): Promise<boolean> {
  try {
    const service = initializeMailService();
    
    if (!service) {
      console.warn('SendGrid API key not configured - email not sent');
      return false;
    }

    await service.send({
      to: params.to,
      from: params.from,
      subject: params.subject,
      text: params.text || '',
      html: params.html || '',
    });
    
    console.log(`Email sent successfully to ${params.to}`);
    return true;
  } catch (error) {
    console.error('SendGrid email error:', error);
    return false;
  }
}

// Email confirmation template
function getConfirmationEmailTemplate(userName: string, confirmationToken: string) {
  const confirmationUrl = `${process.env.APP_URL || 'http://localhost:5000'}/confirm-email?token=${confirmationToken}`;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Confirm Your Email - Car Boot Sales UK</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 20px; border-radius: 10px; margin-top: 20px; }
        .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { padding: 30px 20px; }
        .button { display: inline-block; background-color: #2563eb; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .button:hover { background-color: #1d4ed8; }
        .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; border-radius: 0 0 10px 10px; }
        .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚗 Car Boot Sales UK</h1>
        </div>
        
        <div class="content">
          <h2>Welcome ${userName}!</h2>
          <p>Thank you for joining Car Boot Sales UK! We're excited to have you as part of our community.</p>
          
          <p>To complete your registration and start listing car boot sales, please confirm your email address by clicking the button below:</p>
          
          <div style="text-align: center;">
            <a href="${confirmationUrl}" class="button">Confirm Email Address</a>
          </div>
          
          <div class="warning">
            <strong>⚠️ Important:</strong> This confirmation link will expire in 24 hours. If you didn't create this account, you can safely ignore this email.
          </div>
          
          <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #2563eb;">${confirmationUrl}</p>
          
          <p>Once confirmed, you'll be able to:</p>
          <ul>
            <li>📍 List your car boot sales with location details</li>
            <li>🔍 Search for car boot sales near you</li>
            <li>☀️ Get weather forecasts for your events</li>
            <li>📱 Manage your listings from your dashboard</li>
          </ul>
        </div>
        
        <div class="footer">
          <p>This email was sent to ${confirmationUrl.includes('@') ? 'your email address' : 'you'}</p>
          <p>Car Boot Sales UK - Find and list car boot sales across the UK</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  const text = `
    Welcome to Car Boot Sales UK, ${userName}!
    
    Thank you for joining our community. To complete your registration, please confirm your email address by visiting this link:
    
    ${confirmationUrl}
    
    This link will expire in 24 hours. If you didn't create this account, you can safely ignore this email.
    
    Once confirmed, you'll be able to list and search for car boot sales across the UK!
    
    Car Boot Sales UK Team
  `;
  
  return { html, text };
}

// Welcome email template
function getWelcomeEmailTemplate(userName: string) {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Welcome to Car Boot Sales UK!</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 20px; border-radius: 10px; margin-top: 20px; }
        .header { background-color: #059669; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { padding: 30px 20px; }
        .button { display: inline-block; background-color: #059669; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .button:hover { background-color: #047857; }
        .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; border-radius: 0 0 10px 10px; }
        .feature-box { background-color: #f0f9ff; border-left: 4px solid #2563eb; padding: 15px; margin: 15px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎉 Welcome to Car Boot Sales UK!</h1>
        </div>
        
        <div class="content">
          <h2>Hi ${userName}!</h2>
          <p>Your email has been confirmed and your account is now active! Welcome to the UK's premier car boot sale community.</p>
          
          <div style="text-align: center;">
            <a href="${process.env.APP_URL || 'http://localhost:5000'}/dashboard" class="button">Go to Your Dashboard</a>
          </div>
          
          <h3>🚀 Get Started:</h3>
          
          <div class="feature-box">
            <strong>📍 List Your First Car Boot Sale</strong><br>
            Add details about location, timing, prices, and facilities to help buyers find you easily.
          </div>
          
          <div class="feature-box">
            <strong>🔍 Search Nearby Sales</strong><br>
            Find car boot sales near you with our advanced location-based search and weather forecasts.
          </div>
          
          <div class="feature-box">
            <strong>☀️ Weather Integration</strong><br>
            Get accurate weather forecasts for your events to help plan the perfect car boot sale day.
          </div>
          
          <div class="feature-box">
            <strong>📱 Manage Everything</strong><br>
            Use your dashboard to edit listings, view analytics, and connect with the community.
          </div>
          
          <p>Need help getting started? Check out our <a href="${process.env.APP_URL || 'http://localhost:5000'}/help">help center</a> or simply reply to this email.</p>
          
          <p>Happy boot sailing! 🛒</p>
        </div>
        
        <div class="footer">
          <p>Car Boot Sales UK - Find and list car boot sales across the UK</p>
          <p>Questions? Contact us at support@carbootsales.uk</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  const text = `
    Welcome to Car Boot Sales UK, ${userName}!
    
    Your email has been confirmed and your account is now active!
    
    Get Started:
    • List your first car boot sale with location and timing details
    • Search for car boot sales near you
    • Get weather forecasts for your events
    • Use your dashboard to manage everything
    
    Visit your dashboard: ${process.env.APP_URL || 'http://localhost:5000'}/dashboard
    
    Need help? Visit our help center or reply to this email.
    
    Happy boot sailing!
    Car Boot Sales UK Team
  `;
  
  return { html, text };
}

// Enhanced payment receipt data interface
export interface PaymentReceiptData {
  amount: number;
  currency: string;
  renewalDate: Date;
  invoiceUrl?: string;
  invoiceNumber?: string;
  paymentDate: Date;
  billingReason: string;
}

// Payment receipt email template with enhanced features
function getPaymentReceiptTemplate(userName: string, receiptData: PaymentReceiptData) {
  const { amount, currency, renewalDate, invoiceUrl, invoiceNumber, paymentDate, billingReason } = receiptData;
  
  // Use dynamic currency formatting
  const formattedAmount = new Intl.NumberFormat('en-GB', { 
    style: 'currency', 
    currency: currency 
  }).format(amount);
  
  const formattedRenewalDate = new Intl.DateTimeFormat('en-GB', { 
    weekday: 'long',
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  }).format(renewalDate);
  
  const formattedPaymentDate = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'long', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(paymentDate);
  
  // Determine payment type for better UX
  const paymentType = billingReason === 'subscription_create' ? 'Initial Payment' : 
                     billingReason === 'subscription_cycle' ? 'Renewal Payment' : 
                     'Subscription Payment';
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Payment Receipt - Car Boot Sales UK</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 20px; border-radius: 10px; margin-top: 20px; }
        .header { background-color: #7c3aed; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { padding: 30px 20px; }
        .receipt-box { background-color: #f8f9fa; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .receipt-item { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
        .receipt-item:last-child { border-bottom: none; font-weight: bold; font-size: 18px; }
        .button { display: inline-block; background-color: #7c3aed; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { background-color: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 14px; border-radius: 0 0 10px 10px; }
        .premium-benefits { background-color: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>💎 Premium Payment Received</h1>
        </div>
        
        <div class="content">
          <h2>Thank you ${userName}!</h2>
          <p>We've successfully processed your premium subscription payment. Here's your receipt:</p>
          
          <div class="receipt-box">
            <h3>📋 Payment Summary</h3>
            <div class="receipt-item">
              <span>Premium Subscription (Annual)</span>
              <span>${formattedAmount}</span>
            </div>
            <div class="receipt-item">
              <span>Payment Type</span>
              <span>${paymentType}</span>
            </div>
            ${invoiceNumber ? `<div class="receipt-item">
              <span>Invoice Number</span>
              <span>${invoiceNumber}</span>
            </div>` : ''}
            <div class="receipt-item">
              <span>Payment Date</span>
              <span>${formattedPaymentDate}</span>
            </div>
            <div class="receipt-item">
              <span>Next Renewal</span>
              <span>${formattedRenewalDate}</span>
            </div>
            <div class="receipt-item">
              <span>Total Paid</span>
              <span>${formattedAmount}</span>
            </div>
          </div>
          
          ${invoiceUrl ? `<div style="text-align: center; margin: 20px 0;">
            <a href="${invoiceUrl}" class="button" style="background-color: #6b7280; color: white; text-decoration: none;">View Official Invoice</a>
          </div>` : ''}
          
          <div class="premium-benefits">
            <h3>✨ Your Premium Benefits:</h3>
            <ul>
              <li>🌟 <strong>Featured Listings</strong> - Get priority placement in search results</li>
              <li>📸 <strong>Unlimited Photos</strong> - Upload as many images as you want</li>
              <li>📈 <strong>Advanced Analytics</strong> - Track views and engagement</li>
              <li>⚡ <strong>Priority Support</strong> - Get help when you need it</li>
              <li>🎨 <strong>Custom Branding</strong> - Make your listings stand out</li>
              <li>📊 <strong>Detailed Reports</strong> - Monitor your sales performance</li>
            </ul>
          </div>
          
          <div style="text-align: center;">
            <a href="${process.env.APP_URL || 'http://localhost:5000'}/dashboard" class="button">Access Premium Dashboard</a>
          </div>
          
          <p><strong>Need to manage your subscription?</strong> Visit your <a href="${process.env.APP_URL || 'http://localhost:5000'}/account">account settings</a> to update billing information or modify your plan.</p>
          
          <p>Your premium features are now active and will remain so until ${formattedRenewalDate}. We'll send you a reminder before renewal.</p>
          
          ${invoiceUrl ? `<p><strong>Official Receipt:</strong> You can view and download your official invoice at <a href="${invoiceUrl}">this link</a> for your records.</p>` : ''}
        </div>
        
        <div class="footer">
          <p>Car Boot Sales UK - Premium Subscription Service</p>
          <p>Questions about your payment? Contact us at billing@carbootsales.uk</p>
          ${invoiceNumber ? `<p>Reference: ${invoiceNumber}</p>` : ''}
          <p>This receipt was sent to: ${userName}</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  const text = `
    Premium Payment Receipt - Car Boot Sales UK
    
    Hi ${userName},
    
    Thank you for your premium subscription payment!
    
    PAYMENT SUMMARY:
    Premium Subscription (Annual): ${formattedAmount}
    Payment Type: ${paymentType}
    ${invoiceNumber ? `Invoice Number: ${invoiceNumber}\n    ` : ''}Payment Date: ${formattedPaymentDate}
    Next Renewal: ${formattedRenewalDate}
    Total Paid: ${formattedAmount}
    
    YOUR PREMIUM BENEFITS:
    • Featured listings with priority placement
    • Unlimited photo uploads
    • Advanced analytics and reporting
    • Priority customer support
    • Custom branding options
    • Detailed performance reports
    
    Your premium features are now active until ${formattedRenewalDate}.
    
    Manage your subscription: ${process.env.APP_URL || 'http://localhost:5000'}/account
    ${invoiceUrl ? `\n    Official Invoice: ${invoiceUrl}` : ''}
    
    Questions? Contact billing@carbootsales.uk
    ${invoiceNumber ? `Reference: ${invoiceNumber}` : ''}
    
    Car Boot Sales UK Team
  `;
  
  return { html, text };
}

// Email service functions
export async function sendConfirmationEmail(
  to: string, 
  confirmationToken: string, 
  userName: string
): Promise<boolean> {
  const { html, text } = getConfirmationEmailTemplate(userName, confirmationToken);
  
  return await sendEmail({
    to,
    from: process.env.FROM_EMAIL || 'noreply@carbootsales.uk',
    subject: 'Confirm Your Email - Car Boot Sales UK',
    html,
    text
  });
}

export async function sendWelcomeEmail(
  to: string, 
  userName: string
): Promise<boolean> {
  const { html, text } = getWelcomeEmailTemplate(userName);
  
  return await sendEmail({
    to,
    from: process.env.FROM_EMAIL || 'welcome@carbootsales.uk',
    subject: 'Welcome to Car Boot Sales UK! 🎉',
    html,
    text
  });
}

export async function sendPaymentReceiptEmail(
  to: string, 
  userName: string, 
  receiptData: PaymentReceiptData
): Promise<boolean> {
  const { html, text } = getPaymentReceiptTemplate(userName, receiptData);
  
  // Use dynamic currency in subject line
  const formattedAmount = new Intl.NumberFormat('en-GB', { 
    style: 'currency', 
    currency: receiptData.currency 
  }).format(receiptData.amount);
  
  const subject = receiptData.invoiceNumber 
    ? `Payment Receipt - ${formattedAmount} - Invoice ${receiptData.invoiceNumber} - Car Boot Sales UK`
    : `Payment Receipt - ${formattedAmount} - Car Boot Sales UK`;
  
  return await sendEmail({
    to,
    from: process.env.FROM_EMAIL || 'billing@carbootsales.uk',
    subject,
    html,
    text
  });
}

// Utility function to check if email service is configured
export function isEmailServiceConfigured(): boolean {
  return !!process.env.SENDGRID_API_KEY;
}