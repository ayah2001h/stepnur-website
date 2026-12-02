import { getRequestContext } from "@/lib/request-context";
import { BookingPage } from "@/app/components/booking";
export async function generateMetadata() { const { dict } = await getRequestContext(); return { title: dict.meta.pages.book }; }
export default function Page() { return <BookingPage />; }
