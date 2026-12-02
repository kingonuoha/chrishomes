"use client";

import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { PaymentErrorProvider } from "@/components/payment/payment-error-provider";
import { CurrencyProvider } from "./CurrencyProvider";
import { SavedProvider } from "./SavedProvider";
import { ThemeProvider, useTheme } from "./ThemeProvider";

function AppToaster() {
  const { resolvedTheme } = useTheme();

  return (
    <Toaster
      position="bottom-right"
      richColors
      closeButton
      theme={resolvedTheme}
      toastOptions={{
        classNames: {
          toast: "!border-border !bg-card !text-foreground !shadow-popover",
          title: "!text-foreground !font-semibold",
          description: "!text-muted-foreground",
          actionButton: "!bg-primary !text-primary-foreground",
          cancelButton: "!bg-muted !text-foreground",
          closeButton: "!border-border !bg-card !text-foreground",
          icon: "!text-primary",
        },
      }}
    />
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <CurrencyProvider>
        <SavedProvider>
          <PaymentErrorProvider>
            {children}
            <AppToaster />
          </PaymentErrorProvider>
        </SavedProvider>
      </CurrencyProvider>
    </ThemeProvider>
  );
}
