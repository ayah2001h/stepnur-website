import type { Metadata } from "next";
import { AdminPage } from "@/app/components/admin";
export const metadata: Metadata = { title: "Monitoring", robots: { index: false, follow: false } };
export default function Page() { return <AdminPage />; }
