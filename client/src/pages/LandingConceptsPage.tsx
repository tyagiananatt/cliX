import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, AudioLines, Captions, Clapperboard, Film, Play, Scissors, Smartphone, Sparkles } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const concepts = [
  {
    key: 'editorial', name: '01 / The Editorial', note: 'Warm · considered · creative studio',
    headline: <>Make every<br />moment <em>matter.</em></>,
    copy: 'Turn long videos and bright ideas into thoughtful, platform-ready shorts. Find the story, shape the cut, and finish in one calm creative space.',
    badge: 'A CONSIDERED WAY TO MAKE SHORT VIDEO',
    colors: ['#f5f3ed', '#151713', '#bc6848'],
    image: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=85',
  },
  {
    key: 'noir', name: '02 / The Screening Room', note: 'Cinematic · bold · refined',
    headline: <>Your story,<br />in its <em>best light.</em></>,
    copy: 'Find the scenes worth sharing. Shape cinematic shorts with intelligent cuts, expressive captions, and a focused editing suite.',
    badge: 'A NEW CUT OF YOUR STORY',
    colors: ['#171918', '#f1efe7', '#d6a36c'],
    image: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=900&q=85',
  },
  {
    key: 'coast', name: '03 / The Modern Coast', note: 'Airy · optimistic · approachable',
    headline: <>Good stories<br />travel <em>further.</em></>,
    copy: 'Turn a long conversation into a short worth sharing. Your creative toolkit makes each cut feel clear, natural, and ready to go.',
    badge: 'FROM LONG FORM TO THE MOMENT',
    colors: ['#f2f6f4', '#183a38', '#bf7155'],
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
  },
  {
    key: 'gallery', name: '04 / The Gallery', note: 'Minimal · confident · product-led',
    headline: <>Find the story<br />inside the <em>footage.</em></>,
    copy: 'A quieter, more focused way to make short video. Let the footage lead while smart tools take care of the busywork.',
    badge: 'LESS SEARCHING. MORE STORY.',
    colors: ['#faf9f6', '#20201d', '#7b8468'],
    image: 'https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=900&q=85',
  },
];

export const LandingConceptsPage: React.FC<{ galleryOnly?: boolean }> = ({ galleryOnly = false }) => {
  const navigate = useNavigate();
  const { user, demoLogin } = useAuthStore();
  const handleTryStudio = async () => {
    if (user) {
      navigate('/dashboard');
      return;
    }
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch {
      navigate('/auth');
    }
  };

  return (
  <main className={`concepts-page${galleryOnly ? ' concepts-gallery-only' : ''}`}>
    {!galleryOnly && <header className="concepts-header">
      <Link to="/" className="concepts-brand"><span><Clapperboard size={16} /></span> clipforge<span className="concept-period">.</span></Link>
      <div className="concepts-header-note">LANDING PAGE DIRECTIONS <i /> 4 CONCEPTS</div>
      <Link to="/" className="concepts-back">Current landing page <ArrowRight size={14} /></Link>
    </header>}
    {!galleryOnly && <section className="concepts-intro">
      <div className="concept-kicker"><span /> CREATIVE DIRECTION</div>
      <h1>Choose the feeling.</h1>
      <p>Four distinct directions for ClipForge. Each one pairs a restrained palette with a different character. Pick the one that feels right.</p>
    </section>}
    <section className="concepts-grid">
      {concepts.filter((concept) => !galleryOnly || concept.key === 'gallery').map((concept) => (
        <article className={`concept-card concept-${concept.key}`} key={concept.key} style={{ '--concept-bg': concept.colors[0], '--concept-ink': concept.colors[1], '--concept-accent': concept.colors[2] } as React.CSSProperties}>
          <div className="concept-card-meta"><span>{concept.name}</span><small>{concept.note}</small></div>
          <div className="mini-landing">
            <div className="mini-nav"><Link to="/" className="mini-brand"><i><Clapperboard size={11} /></i> clipforge<span>.</span></Link><span className="mini-links"><a href="#workflow">WORKFLOW</a>　<a href="#features">FEATURES</a></span><button type="button" onClick={handleTryStudio} className="mini-button">TRY THE STUDIO <ArrowRight size={9} /></button></div>
            <div id="workflow" className="mini-hero">
              <div className="mini-copy"><span className="mini-badge"><i />{concept.badge}</span><h2>{concept.headline}</h2><p>{concept.copy}</p><button type="button" onClick={handleTryStudio} className="mini-cta"><Play size={10} fill="currentColor" /> Try the demo <ArrowRight size={11} /></button></div>
              <div className="mini-visual"><img src={concept.image} alt="" /><div className="mini-image-shade" /><div className="mini-film-frame"><div className="mini-frame-top"><span>CLIPFORGE STUDIO</span><span>9:16 · 1080p</span></div><div className="mini-preview-content"><span className="mini-play"><Play size={13} fill="currentColor" /></span><span className="mini-subtitle">make space for <b>good ideas</b></span></div><div className="mini-timeline"><i /><i /><i /><i /><b /></div></div><div className="mini-visual-caption"><Sparkles size={10} /> COMPLETE THOUGHT <span>00:18 — 00:42</span></div></div>
            </div>
            <div id="features" className="mini-features"><div><Scissors size={13} /><b>Thoughtful cuts</b><span>Keep the whole idea.</span></div><div><Captions size={13} /><b>Expressive captions</b><span>Make every word count.</span></div><div><Smartphone size={13} /><b>Ready to share</b><span>Made for every feed.</span></div></div>
          </div>
          <div className="concept-palette"><span>PALETTE</span>{concept.colors.map((color) => <i key={color} style={{ background: color }} />)}<code>{concept.colors.join('  /  ')}</code></div>
        </article>
      ))}
    </section>
    {!galleryOnly && <footer className="concepts-footer"><span>CLIPFORGE CREATIVE DIRECTIONS</span><span>SELECT A DIRECTION TO REFINE <span className="concept-period">✳</span></span></footer>}
  </main>
  );
};
