import type { Metadata } from "next";
import LandingWithAuth from "@/components/landing/LandingWithAuth";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return <LandingWithAuth initialAuthMode="login" routeMode />;
}
