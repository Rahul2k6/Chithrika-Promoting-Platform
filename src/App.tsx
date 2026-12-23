import { motion, MotionConfig, useScroll, useSpring } from 'framer-motion';
import { useState } from 'react';
import { CineLinkSection } from './components/CineLinkSection';
import { ContactModal } from './components/ContactModal';
import {
  CreatorsSection,
  OfflinePhilosophySection,
} from './components/CreatorsAndOffline';
import { DownloadSection } from './components/DownloadSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { IntroSection } from './components/IntroSection';
import { JourneySection } from './components/JourneySection';
import { Navbar } from './components/Navbar';
import { TeamSection } from './components/TeamSection';
import { CinemaFXProvider } from './components/ThunderGlitchFX';
import { WorkspaceSection } from './components/WorkspaceSection';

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

  return (
    <MotionConfig reducedMotion="user">
      <CinemaFXProvider>
        <div className="min-h-screen bg-[#070605] text-[#F5F2EC]">
          <ScrollProgressRail />
          <Navbar />
          <main>
            <IntroSection />
            <HeroSection />
            <JourneySection />
            <WorkspaceSection />
            <CineLinkSection />
            <CreatorsSection />
            <OfflinePhilosophySection />
            <DownloadSection />
            <TeamSection />
          </main>
          <Footer onOpenContact={() => setContactOpen(true)} />
          <ContactModal
            open={contactOpen}
            onClose={() => setContactOpen(false)}
          />
        </div>
      </CinemaFXProvider>
    </MotionConfig>
  );
}
