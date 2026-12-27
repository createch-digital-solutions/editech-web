import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, Inter, Outfit, Sora } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { QueryProvider } from '@/components/providers/query-provider';
import { AuthProvider } from '@/contexts/auth-context';
import { RegisterServiceWorker } from '@/components/pwa/register-service-worker';
import { ProgressSync } from '@/components/pwa/progress-sync';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

// Design fonts from the Figma file: Outfit for display headings, Inter for body copy.
const outfit = Outfit({
  variable: '--font-outfit',
  subsets: ['latin'],
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

// The sign-up panel heading ("Join thousands learning skills that pay.") is set in Sora in the design.
const sora = Sora({
  variable: '--font-sora-heading',
  subsets: ['latin'],
  weight: '800',
});

export const metadata: Metadata = {
  title: 'Createch — AI-Powered Learning Marketplace',
  description: 'Next-generation AI-powered learning marketplace for skills and mastery.',
};

// Fit the screen's width (pinch-zoom stays available for anyone who needs it).
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html
        lang="en"
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} ${inter.variable} ${sora.variable} h-full antialiased`}
      >
        <body className="min-h-full flex flex-col bg-background text-foreground transition-colors">
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <QueryProvider>
              <AuthProvider>
                {children}
              </AuthProvider>
              <ProgressSync />
            </QueryProvider>
            <RegisterServiceWorker />
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
