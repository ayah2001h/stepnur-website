import { getRequestContext } from "@/lib/request-context";
import { SolutionsPage } from "@/app/components/solutions";
export async function generateMetadata() { const { dict } = await getRequestContext(); return { title: dict.meta.pages.solutions }; }
export default function Page() { return <SolutionsPage />; }
