import type { Metadata } from "next";
import { AuthPageShell } from "@/components/info/AuthPageShell";
import { loginMetadata } from "@/lib/seo/info";

export const metadata: Metadata = loginMetadata;

export default function LoginPage() {
  return <AuthPageShell variant="login" />;
}
