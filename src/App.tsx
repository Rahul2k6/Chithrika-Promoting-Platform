import { motion, MotionConfig, useScroll, useSpring } from 'framer-motion';
import { useState } from 'react';
import { AppScreensSection } from './components/AppScreensSection';
import { CineLinkSection } from './components/CineLinkSection';
import { ContactModal } from './components/ContactModal';
import {
  CreatorsSection,
  OfflinePhilosophySection,
} from './components/CreatorsAndOffline';
import { DownloadSection } from './components/DownloadSection';
import { Footer } from './components/Footer';
import { GoldenButterfliesFX } from './components/GoldenButterfliesFX';
import { HeroSection } from './components/HeroSection';
import { IntroSection } from './components/IntroSection';
import { JourneySection } from './components/JourneySection';
import { Navbar } from './components/Navbar';
import { HomePublishSection } from './components/publish/HomePublishSection';
import { TeamSection } from './components/TeamSection';
import { WorkspaceSection } from './components/WorkspaceSection';
import { useAppRoute } from './lib/router';
import { AboutPage } from './pages/AboutPage';
import { AuthorProfilePage, AuthorsDirectoryPage } from './pages/AuthorsPage';
import { BookDetailPage } from './pages/BookDetailPage';
import { ExploreBooksPage } from './pages/ExploreBooksPage';
import { FlipbookReaderPage } from './pages/FlipbookReaderPage';
import { ManagePublicationPage } from './pages/ManagePublicationPage';
import { PublishPage } from './pages/PublishPage';

function ScrollProgressRail() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: 'left center' }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] bg-gradient-to-r from-[#C9AC77] via-[#DCEEFF] to-[#E5CFA0] shadow-[0_0_12px_rgba(201,172,119,0.75)]"
    />
  );
}

export default function App() {
  const [contactOpen, setContactOpen] = useState(false);
  const { route, hash } = useAppRoute();

  // Dedicated full-viewport reading experience without overlays or global chrome
  if (route.name === 'read' || route.name === 'read-private') {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen bg-[#070605] text-[#F5F2EC]">
          <FlipbookReaderPage
            bookId={route.name === 'read' ? route.bookId : undefined}
            privateToken={route.token}
            hash={hash}
          />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#070605] text-[#F5F2EC]">
        <ScrollProgressRail />
        {route.name !== 'manage' && (
          <GoldenButterfliesFX />
        )}
        <Navbar currentRoute={route} />

        {route.name === 'home' && (
          <main>
            <IntroSection />
            <HeroSection />
            <HomePublishSection />
            <JourneySection />
            <WorkspaceSection />
            <AppScreensSection />
            <CineLinkSection />
            <CreatorsSection />
            <OfflinePhilosophySection />
            <DownloadSection />
            <TeamSection />
          </main>
        )}

        {route.name === 'explore' && (
          <main className="pt-16">
            <ExploreBooksPage />
          </main>
        )}

        {route.name === 'publish' && (
          <main className="pt-16">
            <PublishPage />
          </main>
        )}

        {route.name === 'book-detail' && (
          <main className="pt-16">
            <BookDetailPage bookId={route.bookId} token={route.token} />
          </main>
        )}

        {route.name === 'authors' && (
          <main className="pt-16">
            <AuthorsDirectoryPage />
          </main>
        )}

        {route.name === 'author-detail' && (
          <main className="pt-16">
            <AuthorProfilePage slug={route.slug} />
          </main>
        )}

        {route.name === 'manage' && (
          <main className="pt-16">
            <ManagePublicationPage />
          </main>
        )}

        {route.name === 'about' && (
          <main className="pt-16">
            <AboutPage />
          </main>
        )}

        <Footer onOpenContact={() => setContactOpen(true)} />
        <ContactModal
          open={contactOpen}
          onClose={() => setContactOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
