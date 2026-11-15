import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LandingRedesignPage } from "./components/landing-redesign/LandingRedesignPage";
import { SprintPage } from "./components/sprint-page/SprintPage";
import { IntakeProvider } from "./context/IntakeContext";

function App() {
  return (
    <IntakeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingRedesignPage />} />
          <Route path="/sprint" element={<SprintPage />} />
          <Route path="/sprint/*" element={<SprintPage />} />
          <Route path="*" element={<LandingRedesignPage />} />
        </Routes>
      </BrowserRouter>
    </IntakeProvider>
  );
}

export default App;
