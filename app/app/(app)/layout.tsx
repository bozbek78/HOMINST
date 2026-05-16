import BottomNav from "@/components/BottomNav";
import Header from "@/components/Header";
import { FeedFilterProvider } from "@/contexts/FeedFilterContext";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <FeedFilterProvider>
      <div className="bg-gray-50 max-w-md mx-auto min-h-screen shadow-2xl relative flex flex-col">
        <Header />
        {children}
        <BottomNav />
      </div>
    </FeedFilterProvider>
  );
}
