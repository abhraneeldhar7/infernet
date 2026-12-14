import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";

import { Toaster } from "@/components/ui/sonner";

import "./globals.css";


const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Infernet",
  description: "AI tokens flexible like money",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5" />
      </head>
      <body className="min-h-full flex flex-col">
        <Toaster position="top-center" />
        <ClerkProvider
          afterSignOutUrl="/login"
          signInForceRedirectUrl={process.env.NEXT_PUBLIC_APP_HOME_ROUTE!}
          signUpForceRedirectUrl={process.env.NEXT_PUBLIC_APP_HOME_ROUTE!}
          appearance={{ theme: shadcn }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
