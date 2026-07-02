import { HomeExperience } from "@/components/home-experience";
import { PublicHeader } from "@/components/public-header";

export default function HomePage() {
  return (
    <main className="home-shell">
      <PublicHeader active="home" />
      <HomeExperience />
    </main>
  );
}
