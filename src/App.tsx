import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './i18n/index.ts';
import { AuthProvider } from './context/AuthContext.tsx';
import { CatalogProvider } from './context/CatalogContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { StorePage } from './pages/StorePage.tsx';
import { GameDetailsPage } from './pages/GameDetailsPage.tsx';
import { LibraryPage } from './pages/LibraryPage.tsx';
import { CommunityPage } from './pages/CommunityPage.tsx';
import { MyAccountPage } from './pages/MyAccountPage.tsx';
import { DevelopersPage } from './pages/DevelopersPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <CatalogProvider>
          <BrowserRouter>
            <div className="min-h-screen flex bg-[var(--p-canvas)] text-[var(--p-text)]">
              <Sidebar
                mobileOpen={mobileMenuOpen}
                onCloseMobile={() => setMobileMenuOpen(false)}
              />
              <div className="flex-1 min-w-0 flex flex-col">
                <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/store" element={<StorePage />} />
                    <Route path="/game/:slug" element={<GameDetailsPage />} />
                    <Route path="/library" element={<LibraryPage />} />
                    <Route path="/community" element={<CommunityPage />} />
                    <Route path="/account" element={<MyAccountPage />} />
                    <Route path="/developers" element={<DevelopersPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                  </Routes>
                </main>
                <Footer />
              </div>
            </div>
          </BrowserRouter>
        </CatalogProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
