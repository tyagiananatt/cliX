import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowRight, Captions, Check, Clapperboard, Film, Layers, Play, Scissors, Smartphone } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const features = [
  { icon: Scissors, title: 'Thoughtful cuts', desc: 'Keep the whole idea. Find natural pauses and complete moments worth sharing.' },
  { icon: Captions, title: 'Expressive captions', desc: 'Make every word count with animated captions in English and Hindi.' },
  { icon: Smartphone, title: 'Ready to share', desc: 'Frame, refine, and export videos made for the feeds you use.' },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, demoLogin } = useAuthStore();

  const openStudio = async () => {
    if (user) return navigate('/dashboard');
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch {
      navigate('/auth');
    }
  };

  return (
    <main className="gallery-site">
      <header className="gallery-site-header">
        <button className="gallery-site-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="ClipForge home">
          <span><Clapperboard size={16} /></span> clipforge<i>.</i>
        </button>
        <nav><a href="#workflow">Workflow</a><a href="#features">Features</a></nav>
        <div className="gallery-header-actions">
          <button className="gallery-sign-in" onClick={() => navigate(user ? '/dashboard' : '/auth')}>{user ? 'Open studio' : 'Sign in'}</button>
          <button className="gallery-try-button" onClick={openStudio}>Try the studio <ArrowRight size={13} /></button>
        </div>
      </header>

      <section id="workflow" className="gallery-site-hero">
        <motion.div className="gallery-site-copy" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }}>
          <div className="gallery-site-eyebrow"><i /> A calmer way to create</div>
          <h1>Find the story<br />inside the <em>footage.</em></h1>
          <p>Turn long videos into thoughtful short-form stories. Find the moment, shape the cut, and get it ready to share—all in one focused studio.</p>
          <div className="gallery-site-ctas">
            <button className="gallery-try-button" onClick={openStudio}><Play size={12} fill="currentColor" /> Try the demo <ArrowRight size={13} /></button>
            <a href="#features">Explore the studio <ArrowDownRight size={14} /></a>
          </div>
          <div className="gallery-site-trust"><span><Check size={11} /></span> Free demo included <i /> No API key needed</div>
        </motion.div>

        <motion.div className="gallery-site-visual" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55, delay: .08 }} aria-label="ClipForge video editing preview">
          <img className="gallery-site-photo" src="https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=1400&q=90" alt="Video editing workstation with editing software open" />
          <div className="gallery-site-frame">
            <div className="gallery-site-frame-top"><span>CLIPFORGE STUDIO</span><span>9:16 · 1080p</span></div>
            <span className="gallery-site-play"><Play size={17} fill="currentColor" /></span>
            <span className="gallery-site-caption">make space for <b>good ideas</b></span>
            <div className="gallery-site-clips"><i /><i /><i /><i /><b /></div>
          </div>
        </motion.div>
      </section>

      <section id="features" className="gallery-site-features">
        <div className="gallery-features-heading"><div><span>MADE FOR THE WHOLE CREATIVE FLOW</span><h2>From footage to <em>finished.</em></h2></div><p>Find the moment. Make it yours. Share it with the world.</p></div>
        <div className="gallery-features-grid">
          {features.map(({ icon: Icon, title, desc }, index) => <article key={title}>
            <div className="gallery-feature-icon"><Icon size={17} strokeWidth={1.7} /><span>0{index + 1}</span></div>
            <h3>{title}</h3><p>{desc}</p>
          </article>)}
        </div>
        <div className="gallery-site-foot"><span>CLIPFORGE STUDIO</span><span>MAKE SOMETHING THAT STAYS WITH YOU <i>✳</i></span></div>
      </section>
    </main>
  );
};
