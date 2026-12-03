import type { Metadata } from "next";
import { AuthPageShell } from "@/components/info/AuthPageShell";
import { registerMetadata } from "@/lib/seo/info";

export const metadata: Metadata = registerMetadata;

export default function RegisterPage() {
  return <AuthPageShell variant="register" />;
}
