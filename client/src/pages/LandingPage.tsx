// import React from 'react';
// import { useNavigate } from 'react-router-dom';
// import { motion } from 'framer-motion';
// import { ArrowDownRight, ArrowRight, Captions, Check, Clapperboard, Film, Layers, Play, Scissors, Smartphone } from 'lucide-react';
// import { useAuthStore } from '../store/authStore';

// const features = [
//   { icon: Scissors, title: 'Thoughtful cuts', desc: 'Keep the whole idea. Find natural pauses and complete moments worth sharing.' },
//   { icon: Captions, title: 'Expressive captions', desc: 'Make every word count with animated captions in English and Hindi.' },
//   { icon: Smartphone, title: 'Ready to share', desc: 'Frame, refine, and export videos made for the feeds you use.' },
// ];

// export const LandingPage: React.FC = () => {
//   const navigate = useNavigate();
//   const { user, demoLogin } = useAuthStore();

//   const openStudio = async () => {
//     if (user) return navigate('/dashboard');
//     try {
//       await demoLogin();
//       navigate('/dashboard');
//     } catch {
//       navigate('/auth');
//     }
//   };

//   return (
//     <main className="gallery-site">
//       <header className="gallery-site-header">
//         <button className="gallery-site-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="ClipForge home">
//           <span><Clapperboard size={16} /></span> clipforge<i>.</i>
//         </button>
//         <nav><a href="#workflow">Workflow</a><a href="#features">Features</a></nav>
//         <div className="gallery-header-actions">
//           <button className="gallery-sign-in" onClick={() => navigate(user ? '/dashboard' : '/auth')}>{user ? 'Open studio' : 'Sign in'}</button>
//           <button className="gallery-try-button" onClick={openStudio}>Try the studio <ArrowRight size={13} /></button>
//         </div>
//       </header>

//       <section id="workflow" className="gallery-site-hero">
//         <motion.div className="gallery-site-copy" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }}>
//           <div className="gallery-site-eyebrow"><i /> A calmer way to create</div>
//           <h1>Find the story<br />inside the <em>footage.</em></h1>
//           <p>Turn long videos into thoughtful short-form stories. Find the moment, shape the cut, and get it ready to share—all in one focused studio.</p>
//           <div className="gallery-site-ctas">
//             <button className="gallery-try-button" onClick={openStudio}><Play size={12} fill="currentColor" /> Try the demo <ArrowRight size={13} /></button>
//             <a href="#features">Explore the studio <ArrowDownRight size={14} /></a>
//           </div>
//           <div className="gallery-site-trust"><span><Check size={11} /></span> Free demo included <i /> No API key needed</div>
//         </motion.div>

//         <motion.div className="gallery-site-visual" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55, delay: .08 }} aria-label="ClipForge video editing preview">
//           <img className="gallery-site-photo" src="https://images.unsplash.com/photo-1492619375914-88005aa9e8fb?auto=format&fit=crop&w=1400&q=90" alt="Video editing workstation with editing software open" />
//           <div className="gallery-site-frame">
//             <div className="gallery-site-frame-top"><span>CLIPFORGE STUDIO</span><span>9:16 · 1080p</span></div>
//             <span className="gallery-site-play"><Play size={17} fill="currentColor" /></span>
//             <span className="gallery-site-caption">make space for <b>good ideas</b></span>
//             <div className="gallery-site-clips"><i /><i /><i /><i /><b /></div>
//           </div>
//         </motion.div>
//       </section>

//       <section id="features" className="gallery-site-features">
//         <div className="gallery-features-heading"><div><span>MADE FOR THE WHOLE CREATIVE FLOW</span><h2>From footage to <em>finished.</em></h2></div><p>Find the moment. Make it yours. Share it with the world.</p></div>
//         <div className="gallery-features-grid">
//           {features.map(({ icon: Icon, title, desc }, index) => <article key={title}>
//             <div className="gallery-feature-icon"><Icon size={17} strokeWidth={1.7} /><span>0{index + 1}</span></div>
//             <h3>{title}</h3><p>{desc}</p>
//           </article>)}
//         </div>
//         <div className="gallery-site-foot"><span>CLIPFORGE STUDIO</span><span>MAKE SOMETHING THAT STAYS WITH YOU <i>✳</i></span></div>
//       </section>
//     </main>
//   );
// };



import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Play, Youtube } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const BARS = Array.from({ length: 96 }, (_, i) => 18 + Math.abs(Math.sin(i * 1.7) * 38 + Math.sin(i * 0.43) * 30));
const CLIPS = [
  { from: 9, to: 18, label: 'Clip 1', score: 96 },
  { from: 41, to: 52, label: 'Clip 2', score: 91 },
  { from: 72, to: 79, label: 'Clip 3', score: 84 },
];
const CAPTIONS = {
  en: ['Find', 'the', 'best', 'moment'],
  hi: ['सबसे', 'अच्छा', 'पल', 'चुनें'],
};
const STEPS = [
  ['Add your video', 'Upload any video. Length does not matter.'],
  ['AI picks the viral parts', 'CliX watches the whole video and cuts the moments most likely to hold attention.'],
  ['Captions appear live', 'Every word is timed to the speech, in English and Hindi, while you preview.'],
  ['Post to YouTube', 'Connect your channel once. After that, publish straight from CliX in one click.'],
];

const css = `
@import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;700;800;900&family=Noto+Sans+Devanagari:wght@700;900&display=swap');
.cx{--red:#FF4126;--k:#000;--w:#fff;font-family:'Archivo','Noto Sans Devanagari',system-ui,sans-serif;color:var(--k);background:var(--w);-webkit-font-smoothing:antialiased}
.cx *{box-sizing:border-box;margin:0;border-radius:0}
.cx button{font:inherit;cursor:pointer;border:0;background:none;color:inherit}
.cx a{color:inherit;text-decoration:none}
.cx :focus-visible{outline:3px solid var(--red);outline-offset:3px}
.cx-wrap{max-width:1360px;margin:0 auto;padding:0 32px}
.cx-head{position:sticky;top:0;z-index:20;background:var(--w);border-bottom:2px solid var(--k)}
.cx-head .cx-wrap{display:flex;align-items:center;height:68px;gap:40px}
.cx-logo{font-weight:900;font-size:30px;letter-spacing:-.05em}
.cx-logo b{color:var(--red)}
.cx-nav{display:flex;gap:28px;font-weight:500;margin-right:auto}
.cx-nav a:hover{text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:2px}
.cx-btn{display:inline-flex;align-items:center;gap:10px;padding:14px 22px;font-weight:700;background:var(--k);color:var(--w);border:2px solid var(--k);transition:background .15s,color .15s}
.cx-btn:hover{background:var(--red);border-color:var(--red)}
.cx-btn.line{background:var(--w);color:var(--k)}
.cx-btn.line:hover{background:var(--k);color:var(--w);border-color:var(--k)}
.cx-btn.sm{padding:9px 16px}
.cx-hero{padding:72px 0 0}
.cx-hero-top{display:grid;grid-template-columns:1fr 330px;gap:56px;align-items:start}
.cx-h1{font-weight:900;font-size:clamp(56px,10.4vw,168px);line-height:.86;letter-spacing:-.06em}
.cx-h1 span{display:block;color:var(--red)}
.cx-sub{max-width:560px;margin:36px 0 32px;font-size:21px;line-height:1.4}
.cx-ctas{display:flex;gap:14px;flex-wrap:wrap;align-items:center}
.cx-fine{margin-top:18px;font-weight:500}
.cx-phone{background:var(--k);padding:12px;width:330px;aspect-ratio:9/16;position:relative}
.cx-screen{background:var(--red);height:100%;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}
.cx-screen .tag{position:absolute;top:14px;left:14px;background:var(--k);color:var(--w);padding:6px 10px;font-weight:700;font-size:14px}
.cx-screen .play{width:84px;height:84px;background:var(--w);color:var(--k);display:grid;place-items:center}
.cx-cap{position:absolute;left:14px;right:14px;bottom:44px;display:flex;flex-wrap:wrap;gap:4px 8px;font-weight:900;font-size:34px;line-height:1.1;letter-spacing:-.02em;color:var(--w)}
.cx-cap span{padding:0 6px}
.cx-cap .on{background:var(--k)}
.cx-tl{margin-top:72px;border-top:2px solid var(--k);padding:22px 0 0}
.cx-tl-top{display:flex;justify-content:space-between;font-weight:700;margin-bottom:56px}
.cx-tl-bars{position:relative;height:150px;display:flex;align-items:center;gap:3px}
.cx-bar{flex:1;background:var(--k);opacity:.18;transition:background .01s,opacity .01s}
.cx-bar.on{background:var(--red);opacity:1}
.cx-play-head{position:absolute;top:-14px;bottom:-14px;width:3px;background:var(--k)}
.cx-clip-label{position:absolute;top:-48px;background:var(--k);color:var(--w);padding:5px 9px;font-weight:700;font-size:14px;white-space:nowrap;opacity:0;transition:opacity .3s}
.cx-clip-label.on{opacity:1}
.cx-clip-label b{color:var(--red)}
.cx-marq{margin-top:56px;background:var(--red);color:var(--w);overflow:hidden;white-space:nowrap;border-top:2px solid var(--k);border-bottom:2px solid var(--k)}
.cx-marq div{display:inline-block;padding:18px 0;font-weight:900;font-size:42px;letter-spacing:-.03em;animation:cxm 28s linear infinite}
.cx-marq span{padding-right:40px}
@keyframes cxm{to{transform:translateX(-50%)}}
.cx-dark{background:var(--k);color:var(--w);padding:120px 0}
.cx-h2{font-weight:900;font-size:clamp(44px,7vw,110px);line-height:.9;letter-spacing:-.05em;max-width:1000px}
.cx-steps{margin-top:80px;border-top:2px solid var(--w)}
.cx-step{display:grid;grid-template-columns:140px 1fr 1fr;gap:32px;padding:36px 0;border-bottom:2px solid var(--w);align-items:baseline}
.cx-step .n{font-weight:900;font-size:96px;line-height:.8;color:var(--red);letter-spacing:-.05em}
.cx-step h3{font-weight:800;font-size:34px;letter-spacing:-.03em;line-height:1.05}
.cx-step p{font-size:19px;line-height:1.45;max-width:480px}
.cx-feat{padding:120px 0}
.cx-grid{margin-top:72px;display:grid;grid-template-columns:repeat(12,1fr);border:2px solid var(--k)}
.cx-cell{padding:36px;border:1px solid var(--k);min-height:420px;display:flex;flex-direction:column;justify-content:space-between;gap:36px}
.cx-cell.a{grid-column:span 7}.cx-cell.b{grid-column:span 5;background:var(--red);color:var(--w)}
.cx-cell.c{grid-column:span 5;background:var(--k);color:var(--w)}.cx-cell.d{grid-column:span 7}
.cx-cell h3{font-weight:900;font-size:44px;line-height:.95;letter-spacing:-.04em}
.cx-cell p{font-size:19px;line-height:1.45;margin-top:14px;max-width:440px}
.cx-score{display:grid;grid-template-columns:70px 1fr 40px;gap:14px;align-items:center;font-weight:700;margin-top:10px}
.cx-score i{display:block;height:22px;background:var(--red)}
.cx-seg{display:flex;gap:0;margin-bottom:18px}
.cx-seg button{padding:8px 16px;font-weight:700;border:2px solid var(--w)}
.cx-seg button.on{background:var(--w);color:var(--red)}
.cx-live{font-weight:900;font-size:46px;line-height:1.1;display:flex;flex-wrap:wrap;gap:6px 12px;letter-spacing:-.02em}
.cx-live span{padding:0 8px}.cx-live .on{background:var(--k)}
.cx-ratio{display:flex;align-items:flex-end;gap:16px}
.cx-ratio div{border:3px solid var(--w);display:grid;place-items:center;font-weight:800}
.cx-ratio .r1{width:200px;height:112px}.cx-ratio .r2{width:63px;height:112px;background:var(--red);border-color:var(--red)}
.cx-post{align-self:flex-start;min-width:290px;justify-content:center}
.cx-post.done{background:var(--red);border-color:var(--red)}
.cx-cta{background:var(--red);color:var(--w);padding:120px 0;border-top:2px solid var(--k)}
.cx-cta .cx-h2{font-size:clamp(52px,9vw,150px);max-width:1200px}
.cx-cta .cx-btn{margin-top:48px;font-size:20px;padding:20px 30px}
.cx-cta .cx-btn:hover{background:var(--w);color:var(--k);border-color:var(--w)}
.cx-foot{background:var(--k);color:var(--w);overflow:hidden}
.cx-foot-row{display:flex;justify-content:space-between;padding:28px 0;font-weight:500;gap:20px;flex-wrap:wrap}
.cx-foot-row nav{display:flex;gap:28px}
.cx-big{font-weight:900;font-size:34vw;line-height:.74;letter-spacing:-.07em;margin:0 0 -.08em -.03em;white-space:nowrap}
.cx-big b{color:var(--red)}
@media(max-width:980px){
.cx-hero-top{grid-template-columns:1fr}.cx-phone{width:min(330px,100%)}
.cx-step{grid-template-columns:70px 1fr}.cx-step p{grid-column:2}.cx-step .n{font-size:56px}
.cx-cell.a,.cx-cell.b,.cx-cell.c,.cx-cell.d{grid-column:span 12;min-height:0}
.cx-nav{display:none}.cx-head .cx-wrap{gap:12px}.cx-head .cx-logo{margin-right:auto}
.cx-live{font-size:34px}.cx-marq div{font-size:28px}
}
@media(max-width:560px){.cx-wrap{padding:0 18px}.cx-sign{display:none}.cx-tl-bars{height:110px}.cx-clip-label{font-size:11px}}
@media(prefers-reduced-motion:reduce){.cx-marq div{animation:none}}
`;

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, demoLogin } = useAuthStore();
  const [lit, setLit] = useState(false);
  const [word, setWord] = useState(0);
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [post, setPost] = useState<'idle' | 'busy' | 'done'>('idle');

  useEffect(() => {
    const a = setTimeout(() => setLit(true), 400);
    const b = setInterval(() => setWord((w) => (w + 1) % 4), 700);
    return () => { clearTimeout(a); clearInterval(b); };
  }, []);

  const openStudio = async () => {
    if (user) return navigate('/dashboard');
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch {
      navigate('/auth');
    }
  };

  const runPost = () => {
    if (post === 'busy') return;
    if (post === 'done') return setPost('idle');
    setPost('busy');
    setTimeout(() => setPost('done'), 1400);
  };

  const sweep = 3.4;
  const strip = 'Auto cut the best parts   Live captions   Post to YouTube in one click   ';

  return (
    <main className="cx">
      <style>{css}</style>

      <header className="cx-head">
        <div className="cx-wrap">
          <button className="cx-logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="CliX home">Cli<b>X</b></button>
          <nav className="cx-nav"><a href="#how">How it works</a><a href="#features">Features</a></nav>
          <button className="cx-btn line sm cx-sign" onClick={() => navigate(user ? '/dashboard' : '/auth')}>{user ? 'Open studio' : 'Sign in'}</button>
          <button className="cx-btn sm" onClick={openStudio}>Try the demo</button>
        </div>
      </header>

      <section className="cx-hero">
        <div className="cx-wrap">
          <div className="cx-hero-top">
            <div>
              <h1 className="cx-h1">Long video in.<span>Viral shorts out.</span></h1>
              <p className="cx-sub">Give CliX any video. It cuts the best parts, adds live captions, and posts the finished short to your YouTube in one click.</p>
              <div className="cx-ctas">
                <button className="cx-btn" onClick={openStudio}><Play size={16} fill="currentColor" /> Try the demo</button>
                <a className="cx-btn line" href="#how">See how it works <ArrowRight size={16} /></a>
              </div>
              <p className="cx-fine">Free demo included. No API key needed.</p>
            </div>

            <motion.div className="cx-phone" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .6, ease: 'easeOut' }} aria-label="CliX short preview with live captions">
              <div className="cx-screen">
                <span className="tag">Clip 1 · 0:42</span>
                <span className="play"><Play size={34} fill="currentColor" /></span>
                <div className="cx-cap">{CAPTIONS.en.map((w, i) => <span key={w} className={i === word ? 'on' : ''}>{w}</span>)}</div>
              </div>
            </motion.div>
          </div>

          <div className="cx-tl" aria-label="CliX scanning a long video and selecting the best moments">
            <div className="cx-tl-top"><span>Your video</span><span>58:12</span></div>
            <div className="cx-tl-bars">
              {BARS.map((h, i) => {
                const on = lit && CLIPS.some((c) => i >= c.from && i <= c.to);
                return <div key={i} className={`cx-bar${on ? ' on' : ''}`} style={{ height: `${h}%`, transitionDelay: on ? `${(i / 96) * sweep}s` : '0s' }} />;
              })}
              {CLIPS.map((c) => (
                <span key={c.label} className={`cx-clip-label${lit ? ' on' : ''}`} style={{ left: `${(c.from / 96) * 100}%`, transitionDelay: lit ? `${(c.to / 96) * sweep}s` : '0s' }}>{c.label} <b>{c.score}</b></span>
              ))}
              <motion.span className="cx-play-head" initial={{ left: '0%' }} animate={lit ? { left: '100%' } : {}} transition={{ duration: sweep, ease: 'linear' }} />
            </div>
          </div>
        </div>
        <div className="cx-marq" aria-hidden="true"><div>{[0, 1, 2, 3].map((k) => <span key={k}>{strip}</span>)}</div></div>
      </section>

      <section id="how" className="cx-dark">
        <div className="cx-wrap">
          <h2 className="cx-h2">From one long upload to a posted short.</h2>
          <div className="cx-steps">
            {STEPS.map(([t, d], i) => (
              <div className="cx-step" key={t}><span className="n">{i + 1}</span><h3>{t}</h3><p>{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="cx-feat">
        <div className="cx-wrap">
          <h2 className="cx-h2">Everything a short needs.</h2>
          <div className="cx-grid">
            <article className="cx-cell a">
              <div><h3>Auto cuts of the viral parts</h3><p>CliX scores every moment of your video and keeps the ones people are most likely to watch to the end. Each cut is a complete idea, not a random slice.</p></div>
              <div>
                {CLIPS.map((c) => (
                  <div className="cx-score" key={c.label}><span>{c.label}</span><i style={{ width: `${c.score}%` }} /><span>{c.score}</span></div>
                ))}
              </div>
            </article>

            <article className="cx-cell b">
              <div><h3>Live auto captions</h3><p>Words appear as they are spoken. Pick English or Hindi.</p></div>
              <div>
                <div className="cx-seg" role="tablist" aria-label="Caption language">
                  <button role="tab" aria-selected={lang === 'en'} className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
                  <button role="tab" aria-selected={lang === 'hi'} className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')}>हिन्दी</button>
                </div>
                <div className="cx-live">{CAPTIONS[lang].map((w, i) => <span key={w} className={i === word ? 'on' : ''}>{w}</span>)}</div>
              </div>
            </article>

            <article className="cx-cell c">
              <div><h3>Made for vertical</h3><p>Your wide video is reframed to 9:16 and ready for Shorts, with the speaker kept in view.</p></div>
              <div className="cx-ratio"><div className="r1">16:9</div><div className="r2">9:16</div></div>
            </article>

            <article className="cx-cell d">
              <div><h3>Post to YouTube in one click</h3><p>Connect your channel once. Review the short, press the button, and it goes live on your channel without leaving CliX.</p></div>
              <button className={`cx-btn cx-post${post === 'done' ? ' done' : ''}`} onClick={runPost} aria-live="polite">
                <Youtube size={20} />
                {post === 'idle' && 'Post to YouTube'}
                {post === 'busy' && 'Posting...'}
                {post === 'done' && 'Posted. Click to reset'}
              </button>
            </article>
          </div>
        </div>
      </section>

      <section className="cx-cta">
        <div className="cx-wrap">
          <h2 className="cx-h2">Cut it. Caption it. Post it.</h2>
          <button className="cx-btn" onClick={openStudio}>Try the demo <ArrowRight size={20} /></button>
        </div>
      </section>

      <footer className="cx-foot">
        <div className="cx-wrap">
          <div className="cx-foot-row">
            <nav><a href="#how">How it works</a><a href="#features">Features</a><button onClick={() => navigate(user ? '/dashboard' : '/auth')}>{user ? 'Open studio' : 'Sign in'}</button></nav>
            <span>2026 CliX</span>
          </div>
          <div className="cx-big" aria-hidden="true">Cli<b>X</b></div>
        </div>
      </footer>
    </main>
  );
};