import { getRequestContext } from "@/lib/request-context";
import { MethodologyPage } from "@/app/components/methodology";
export async function generateMetadata() { const { dict } = await getRequestContext(); return { title: dict.meta.pages.methodology }; }
export default function Page() { return <MethodologyPage />; }
