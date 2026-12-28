import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import Spinner from "@/components/shared/Spinner";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import AIChatButton from "@/components/ai/AIChatButton";
import { StoreVisit } from "@/components/home/StoreVisit";

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="flex-1">
        <Suspense fallback={<Spinner fullScreen />}>
          <Outlet />
        </Suspense>
      </main>

      <Footer />

      <AIChatButton />
      <StoreVisit />
    </div>
  );
}