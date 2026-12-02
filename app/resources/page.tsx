import { getRequestContext } from "@/lib/request-context";
import { ResourcesPage } from "@/app/components/resources";
export async function generateMetadata() { const { dict } = await getRequestContext(); return { title: dict.meta.pages.resources }; }
export default function Page() { return <ResourcesPage />; }
