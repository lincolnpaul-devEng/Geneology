import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LandingRedesignPage } from "./components/landing-redesign/LandingRedesignPage";
import { CapabilitiesPage } from "./components/landing-redesign/CapabilitiesPage";
import { BlueprintPage } from "./components/landing-redesign/BlueprintPage";
import { StoryPage } from "./components/landing-redesign/StoryPage";
import { SpotlightPage } from "./components/landing-redesign/SpotlightPage";
import { PhilosophyPage } from "./components/landing-redesign/PhilosophyPage";
import { PricingPage } from "./components/landing-redesign/PricingPage";
import { SprintPage } from "./components/sprint-page/SprintPage";
import { IntakeProvider } from "./context/IntakeContext";

function App() {
  return (
    <IntakeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingRedesignPage />} />
          <Route path="/capabilities" element={<CapabilitiesPage />} />
          <Route path="/services" element={<CapabilitiesPage />} />
          <Route path="/blueprint" element={<BlueprintPage />} />
          <Route path="/story" element={<StoryPage />} />
          <Route path="/about" element={<StoryPage />} />
          <Route path="/spotlight" element={<SpotlightPage />} />
          <Route path="/works" element={<SpotlightPage />} />
          <Route path="/philosophy" element={<PhilosophyPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/packages" element={<PricingPage />} />
          <Route path="/contact" element={<LandingRedesignPage />} />
          <Route path="/sprint" element={<SprintPage />} />
          <Route path="/sprint/*" element={<SprintPage />} />
          <Route path="*" element={<LandingRedesignPage />} />
        </Routes>
      </BrowserRouter>
    </IntakeProvider>
  );
}

export default App;
