import { HomeExperience } from "@/components/home-experience";
import { PublicHeader } from "@/components/public-header";

export default function HomePage() {
  return (
    <main className="app-shell">
      <PublicHeader active="home" />
      <HomeExperience />
    </main>
  );
}
