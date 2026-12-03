"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PaymentErrorBanner } from "@/components/payment/PaymentErrorBanner";
import { usePaymentError } from "@/components/payment/payment-error-provider";

export function PaymentDemo() {
  const { openPaymentError } = usePaymentError();
  const [showBanner, setShowBanner] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => openPaymentError()}>Open payment dialog</Button>
        <Button
          variant="outline"
          onClick={() => setShowBanner((previous) => !previous)}
          aria-expanded={showBanner}
          aria-controls="payment-error-banner-demo"
        >
          {showBanner ? "Hide inline banner" : "Show inline banner"}
        </Button>
      </div>

      <div id="payment-error-banner-demo" aria-live="polite">
        {showBanner ? (
          <PaymentErrorBanner
            onDismiss={() => setShowBanner(false)}
            dismissLabel="Dismiss payment notice"
          />
        ) : null}
      </div>
    </div>
  );
}
