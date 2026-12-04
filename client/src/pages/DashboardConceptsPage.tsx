import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Activity,
  CalendarDays,
  Check,
  Clapperboard,
  Clock3,
  FileVideo2,
  FolderKanban,
  Play,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';

const sampleProjects = [
  { title: 'A slower kind of morning', kind: 'Short video · 00:42', color: 'sage' },
  { title: 'Notes from the coast', kind: 'Long video · 18:24', color: 'clay' },
  { title: 'A small idea about focus', kind: 'Prompt video · Draft', color: 'blue' },
];

const Summary = () => (
  <div className="dc-stats"><div><b>08</b><span>Projects</span></div><div><b>24</b><span>Clips made</span></div><div><b>06</b><span>Ready to share</span></div></div>
);

const ProjectRows = () => (
  <div className="dc-project-rows">{sampleProjects.map((project) => <div className="dc-project-row" key={project.title}><i className={`dc-thumb ${project.color}`}><Play size={10} fill="currentColor" /></i><span><b>{project.title}</b><small>{project.kind}</small></span><ArrowRight size={12} /></div>)}</div>
);

export const DashboardConceptsPage: React.FC = () => (
  <main className="dashboard-concepts">
    <header className="dc-header"><Link to="/dashboard" className="dc-brand"><span><Clapperboard size={15} /></span> clipforge<i>.</i></Link><span className="dc-header-label">DASHBOARD DIRECTIONS <b /> 5 CONCEPTS</span><Link to="/dashboard" className="dc-return">Current dashboard <ArrowRight size={13} /></Link></header>
    <section className="dc-intro"><div className="dc-eyebrow"><i /> CREATIVE DIRECTION</div><h1>Five ways to find your flow.</h1><p>Compare different dashboard layouts and typography directions, all grounded in ClipForge’s warm, considered visual style.</p></section>

    <section className="dc-grid">
      <article className="dc-option">
        <div className="dc-option-meta"><span>01 / The Studio</span><small>Workflow-first · balanced</small></div>
        <div className="dc-preview studio-preview">
          <div className="dc-preview-head"><div><span className="dc-dotline" /> YOUR CREATIVE SPACE<h2>Good to see you, <em>Alex.</em></h2><small>Your next good cut starts here. What would you like to make?</small></div><button><Plus size={10} /> Create a video</button></div>
          <div className="dc-action-grid"><div><Scissors size={14} /><small>LONG VIDEO → SHORTS</small><b>Find the moments<br />worth keeping.</b><span>Open clip generator <ArrowRight size={9} /></span></div><div><Sparkles size={14} /><small>START WITH AN IDEA</small><b>Make a story<br />from scratch.</b><span>Create from a prompt <ArrowRight size={9} /></span></div></div>
          <Summary />
          <div className="dc-recent-title">RECENT PROJECTS <span>ALL PROJECTS →</span></div><ProjectRows />
        </div>
        <p className="dc-option-note">Two clear starting points, followed by a compact snapshot of studio activity.</p>
      </article>

      <article className="dc-option">
        <div className="dc-option-meta"><span>02 / The Canvas</span><small>Creation-first · expressive</small></div>
        <div className="dc-preview canvas-preview">
          <div className="dc-preview-head"><div><span className="dc-dotline" /> MONDAY, YOUR WAY<h2>Make room for <em>good work.</em></h2><small>Pick up where you left off or begin with a fresh idea.</small></div><button><Plus size={10} /> New project</button></div>
          <div className="dc-canvas-feature"><div className="dc-canvas-image"><span><Play size={13} fill="currentColor" /></span><i>CONTINUE EDITING</i></div><div className="dc-canvas-copy"><small>LAST OPENED · 12 MIN AGO</small><b>A slower kind of morning</b><span>Vertical cut · 00:42 <i /> Last saved just now</span><button>Continue project <ArrowRight size={10} /></button></div></div>
          <div className="dc-canvas-tools"><div><Scissors size={13} /><b>Find a clip</b><small>From a long video</small></div><div><Sparkles size={13} /><b>Start with a prompt</b><small>Build a video idea</small></div><div><Upload size={13} /><b>Bring your media</b><small>Open your library</small></div></div>
          <div className="dc-recent-title">YOUR RECENT WORK <span>VIEW ALL →</span></div><div className="dc-canvas-mini-projects">{sampleProjects.slice(1).map((p) => <div key={p.title}><i className={`dc-thumb ${p.color}`} /><b>{p.title}</b></div>)}</div>
        </div>
        <p className="dc-option-note">Puts the most recent edit front and center, with creation tools close at hand.</p>
      </article>

      <article className="dc-option">
        <div className="dc-option-meta"><span>03 / The Library</span><small>Project-first · organized</small></div>
        <div className="dc-preview library-preview">
          <div className="dc-preview-head"><div><span className="dc-dotline" /> YOUR WORK, AT A GLANCE<h2>A home for every <em>story.</em></h2><small>All your videos, clips, and ideas in one considered space.</small></div><button><Plus size={10} /> Create new</button></div>
          <div className="dc-library-bar"><span><FolderKanban size={11} /> RECENT PROJECTS <b>08</b></span><span><Search size={11} /> Search projects</span></div>
          <div className="dc-library-table"><div className="dc-library-columns"><span>PROJECT</span><span>TYPE</span><span>UPDATED</span><span>STATUS</span></div>{sampleProjects.map((p, index) => <div className="dc-library-row" key={p.title}><i className={`dc-thumb ${p.color}`}><FileVideo2 size={12} /></i><b>{p.title}</b><span>{index === 2 ? 'Prompt video' : 'Long video'}</span><span>{index === 0 ? 'Today' : index === 1 ? 'Yesterday' : 'Mon'}</span><span className="dc-status"><i />{index === 2 ? 'Draft' : 'In progress'}</span></div>)}</div>
          <div className="dc-library-footer"><span><Check size={10} /> All projects in sync</span><button>Open project library <ArrowRight size={10} /></button></div>
          <div className="dc-library-bottom"><span><CalendarDays size={11} /> NEXT UP</span><b>2 posts scheduled this week</b><ArrowUpRight size={11} /></div>
        </div>
        <p className="dc-option-note">Makes projects the main event, with search, status, and schedule details up front.</p>
      </article>

      <article className="dc-option">
        <div className="dc-option-meta"><span>04 / The Edit</span><small>Typography-led · confident</small></div>
        <div className="dc-preview edit-preview">
          <div className="dc-edit-top"><span>MONDAY, DECEMBER 01 <i /> CREATOR STUDIO</span><button><Plus size={10} /> New cut</button></div>
          <div className="dc-edit-title"><span>YOUR CREATIVE SPACE</span><h2>Make something<br /><em>worth watching.</em></h2><p>One good moment is all it takes.</p></div>
          <div className="dc-edit-continue"><div className="dc-edit-still"><span><Play size={12} fill="currentColor" /></span><i>CONTINUE</i></div><div><small>BACK IN THE EDITOR</small><b>A slower kind of morning</b><span>Last worked on today · 00:42</span></div><ArrowUpRight size={12} /></div>
          <div className="dc-edit-actions"><div><Scissors size={13} /><span><b>Cut a long video</b><small>Find the complete thought</small></span><ArrowRight size={10} /></div><div><Sparkles size={13} /><span><b>Build from an idea</b><small>Write, plan, and create</small></span><ArrowRight size={10} /></div></div>
          <div className="dc-edit-footer"><span>RECENT WORK</span><b>08 PROJECTS</b><span className="dc-edit-line" /></div>
        </div>
        <p className="dc-option-note">A bolder typographic welcome, with one featured edit and two focused next steps.</p>
      </article>

      <article className="dc-option">
        <div className="dc-option-meta"><span>05 / The Rhythm</span><small>Data-aware · structured</small></div>
        <div className="dc-preview rhythm-preview">
          <div className="dc-rhythm-top"><div><span>STUDIO OVERVIEW <i /> MON, DEC 01</span><h2>Your work, <em>in motion.</em></h2><small>A little progress adds up to a lot of story.</small></div><button><Plus size={10} /> Create video</button></div>
          <div className="dc-rhythm-metrics"><div><span>PROJECTS</span><b>08</b><small>+2 this month</small></div><div><span>CLIPS MADE</span><b>24</b><small>Across 6 videos</small></div><div><span>READY TO SHARE</span><b>06</b><small>2 scheduled</small></div></div>
          <div className="dc-rhythm-chart"><div><span><Activity size={11} /> CREATION PACE</span><small>LAST 7 DAYS</small></div><div className="dc-chart-bars">{[32,48,39,71,55,88,63,100,67,79,48,70,91,55,77,43,66,86,59,74,93,62,81,52,68,39,76,100].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div><div className="dc-chart-days"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div></div>
          <div className="dc-rhythm-next"><span><Clock3 size={11} /> UP NEXT</span><b>Notes from the coast</b><small>Ready to schedule</small><ArrowRight size={11} /></div>
        </div>
        <p className="dc-option-note">Pairs crisp editorial typography with a small activity chart and a clear next-up queue.</p>
      </article>
    </section>
    <footer className="dc-footer"><span>CLIPFORGE STUDIO</span><span>SELECT A DIRECTION TO REFINE <i>✳</i></span></footer>
  </main>
);
