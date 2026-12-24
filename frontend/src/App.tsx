import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { AdvisorPage } from './pages/AdvisorPage';
import { ScenariosPage } from './pages/ScenariosPage';
import { SharedScenarioPage } from './pages/SharedScenarioPage';
import { ComparePage } from './pages/ComparePage';
import { HowWeDecidePage } from './pages/HowWeDecidePage';
import { LoginPage } from './pages/LoginPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col">
          <Navbar />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            <Routes>
              <Route path="/" element={<AdvisorPage />} />
              <Route path="/scenarios" element={<ScenariosPage />} />
              <Route path="/scenario/:id" element={<SharedScenarioPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/how-we-decide" element={<HowWeDecidePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="*"
                element={
                  <div className="card mx-auto max-w-md space-y-3 p-8 text-center">
                    <h1 className="text-xl font-bold">Page Not Found</h1>
                    <p className="text-sm text-[var(--text-muted)]">
                      The page you requested does not exist.
                    </p>
                    <Link to="/" className="btn-primary inline-flex">
                      Return to Advisor
                    </Link>
                  </div>
                }
              />
            </Routes>
          </main>
          <footer className="border-t border-[var(--border-color)] py-5 text-center text-xs text-[var(--text-muted)]">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
              <span>CloudWise · Problem 2 · ABES Cloud Hackathon 2026</span>
              <span>Simulated pricing using the fictional ABES Cloud rate card — no real charges.</span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
export default App;
