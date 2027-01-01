import "@/styles/tokens.css"
import "@/styles/globals.css"
import { Metadata } from "next"
import { siteConfig } from "@/config"
import { Inter } from "next/font/google"
import HolyLoader from "holy-loader"

import { cn } from "@/lib/utils"
import { Toaster } from "@/components/ui/toaster"
import { AppFrame } from "@/components/app-frame"
import { TailwindIndicator } from "@/components/tailwind-indicator"
import { DynamicProviders } from "@/components/dynamic-providers"
import { ClerkAuthProvider } from "@/components/clerk-auth-provider"

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
  themeColor: "#000000",
}

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400","500","600","700","800"], display: "swap" })

export const runtime = "nodejs"

export const revalidate = 604800 

export const metadata: Metadata = {
  title: {
    default: siteConfig.name,
    template: `%s - ${siteConfig.name}`,
  },
  description: siteConfig.description,
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: ["/icons/icon-192.png"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
}

interface RootLayoutProps {
  children: React.ReactNode
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head />
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          inter.variable
        )}
      >
        <ClerkAuthProvider enabled={Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY)}>
        <HolyLoader color="#D4AF37" />
          <AppFrame>{children}</AppFrame>
          <TailwindIndicator />
          <DynamicProviders />
        
        <Toaster />
        </ClerkAuthProvider>
      </body>
    </html>
  )
}
