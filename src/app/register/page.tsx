import type { Metadata } from "next";
import LandingWithAuth from "@/components/landing/LandingWithAuth";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return <LandingWithAuth initialAuthMode="register" routeMode />;
}
