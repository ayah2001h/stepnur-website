import { getRequestContext } from "@/lib/request-context";
import { PrivacyPage } from "@/app/components/privacy";
export async function generateMetadata() { const { dict } = await getRequestContext(); return { title: dict.meta.pages.privacy }; }
export default function Page() { return <PrivacyPage />; }
