"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { PaymentErrorDialog } from "./PaymentErrorDialog";

interface PaymentErrorOptions {
  title?: string;
  description?: string;
}

interface PaymentErrorContextValue {
  openPaymentError: (options?: PaymentErrorOptions) => void;
  closePaymentError: () => void;
}

const PaymentErrorContext = createContext<PaymentErrorContextValue | null>(null);

/**
 * Global static payment error trigger (`D-007`).
 * Mounted once inside `Providers`, so any client component can call
 * `usePaymentError().openPaymentError()` for pay / boost / upgrade actions.
 */
export function PaymentErrorProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<PaymentErrorOptions | null>(null);

  const openPaymentError = useCallback((next?: PaymentErrorOptions) => {
    setOptions(next ?? {});
  }, []);

  const closePaymentError = useCallback(() => {
    setOptions(null);
  }, []);

  const value = useMemo(
    () => ({ openPaymentError, closePaymentError }),
    [openPaymentError, closePaymentError],
  );

  return (
    <PaymentErrorContext.Provider value={value}>
      {children}
      <PaymentErrorDialog
        open={options !== null}
        onOpenChange={(next) => {
          if (!next) setOptions(null);
        }}
        title={options?.title}
        description={options?.description}
      />
    </PaymentErrorContext.Provider>
  );
}

export function usePaymentError(): PaymentErrorContextValue {
  const context = useContext(PaymentErrorContext);
  if (!context) {
    throw new Error("usePaymentError must be used within a PaymentErrorProvider");
  }
  return context;
}
