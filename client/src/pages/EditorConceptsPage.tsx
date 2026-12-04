import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Captions,
  Clapperboard,
  Download,
  Film,
  Gauge,
  Layers,
  Move,
  Music2,
  Palette,
  Play,
  Redo2,
  Save,
  Scissors,
  ShieldCheck,
  Sparkles,
  Type,
  Undo2,
  Volume2,
  Workflow,
} from 'lucide-react';

const tools = [
  { label: 'Clips', icon: Scissors }, { label: 'Audit', icon: ShieldCheck }, { label: 'Motion', icon: Move },
  { label: 'Speed', icon: Gauge }, { label: 'Color', icon: Palette }, { label: 'Captions', icon: Captions },
  { label: 'Audio', icon: Music2 }, { label: 'Graph', icon: Workflow }, { label: 'Text/PiP', icon: Type }, { label: 'AI Meta', icon: Sparkles },
];

const Tracks = () => (
  <div className="ec-timeline">
    <div className="ec-timeline-toolbar"><span>TIMELINE <i /> 00:18.4 / 00:42.0</span><span><button>−</button><i /><button>+</button><button>FIT</button></span></div>
    <div className="ec-ruler"><span>00:00</span><span>00:10</span><span>00:20</span><span>00:30</span><span>00:40</span></div>
    <div className="ec-track"><b>VIDEO</b><i /><i /><i /><span /></div>
    <div className="ec-track ec-track-audio"><b>AUDIO</b><i /><span /></div>
    <div className="ec-track ec-track-captions"><b>CAPTIONS</b><i /><i /><i /></div>
    <div className="ec-playhead" />
  </div>
);

const PreviewPanel = () => (
  <div className="ec-stage">
    <div className="ec-stage-head"><span>PREVIEW <i /> 9:16</span><span><button>SAFE AREA</button><button>COMPARE</button><button>FIT</button></span></div>
    <div className="ec-video-wrap"><div className="ec-video"><div className="ec-video-window"/><div className="ec-video-hill"/><div className="ec-person"/><span className="ec-video-title">make room for <b>good ideas</b></span><span className="ec-video-play"><Play size={12} fill="currentColor" /></span></div></div>
    <div className="ec-transport"><button><Undo2 size={10} /></button><button><Play size={11} fill="currentColor" /></button><button><Redo2 size={10} /></button><span>00:18.4</span><span>1×</span><span><Volume2 size={11} /></span></div>
  </div>
);

const Inspector = () => (
  <aside className="ec-inspector"><div className="ec-panel-heading">PROPERTIES <span>⋯</span></div><small>SELECTED ELEMENT</small><b>Caption · Main line</b><label>Text</label><div className="ec-input">make room for good ideas</div><div className="ec-two-input"><div><label>Font size</label><span>28 px</span></div><div><label>Weight</label><span>Bold</span></div></div><label>Alignment</label><div className="ec-align"><i/><i/><i/></div><label>Position · X / Y</label><div className="ec-range"><i/></div><label>Color</label><div className="ec-color-line"><i/><span>#F4F3EC</span></div><div className="ec-inspector-footer"><span>TRANSFORM</span><span>ANIMATION</span></div></aside>
);

const MiniEditor = ({ variant }: { variant: string }) => (
  <div className={`ec-mock ec-mock-${variant}`}>
    <div className="ec-topbar"><div className="ec-top-brand"><Clapperboard size={11} /> CLIPFORGE <i>/</i> EDITOR</div><span className="ec-project-name">A slower kind of morning <b>· Saved</b></span><div className="ec-top-actions"><button><Undo2 size={9}/></button><button><Redo2 size={9}/></button><button><Save size={9}/> Save</button><button className="ec-export"><Download size={9}/> Export 1080p</button></div></div>
    <div className="ec-presetbar"><span>STYLE PRESET</span><button>Hormozi Viral　⌄</button><span className="ec-preset-sep"/><span>PROJECT</span><b>9:16 Vertical</b><span className="ec-preset-spacer"/><small>Unsaved changes</small></div>
    <div className="ec-tool-tabs">{tools.map(({ label, icon: Icon }, index) => <div className={index === 5 ? 'active' : ''} key={label}><Icon size={9}/><span>{label}</span></div>)}</div>
    <div className="ec-workspace"><div className="ec-tool-panel"><div className="ec-panel-heading">CAPTION STYLE <span>RESET</span></div><small>PRESET</small><div className="ec-preset-grid"><i>Bold</i><i>Clean</i><i>Neon</i><i>Podcast</i></div><label>Highlight color</label><div className="ec-color-line"><i/><span>Olive gold</span></div><label>Animation</label><div className="ec-input">Word pop　⌄</div><div className="ec-control-row"><span>Word-by-word</span><b>ON</b></div><div className="ec-panel-spacer"/><div className="ec-panel-heading">CAPTIONS <span>12</span></div><div className="ec-caption-row"><span>00:18</span><b>make room for good ideas</b></div><div className="ec-caption-row"><span>00:22</span><b>start with one small step</b></div><div className="ec-caption-row"><span>00:27</span><b>keep showing up</b></div></div><PreviewPanel/><Inspector/></div>
    <Tracks/>
    <div className="ec-statusbar"><span>READY <i/> ALL CHANGES SAVED</span><span>VIDEO 1080 × 1920 <i/> 30 FPS <i/> {variant.toUpperCase()} WORKSPACE</span></div>
  </div>
);

const concepts = [
  { id: 'film', name: '01 / The Film Suite', tag: 'Balanced · three-panel', note: 'Familiar studio layout. Tools and properties flank a centered preview, with the full timeline anchored below.', type: 'Serif display + quiet labels' },
  { id: 'monitor', name: '02 / The Monitor', tag: 'Preview-first · spacious', note: 'A generous canvas leads. Tool controls stay in a scrollable inspector while the playback surface remains the focus.', type: 'Modern sans + editorial title' },
  { id: 'track', name: '03 / The Track Room', tag: 'Timeline-first · precise', note: 'The multitrack edit gets more room without removing the preview, inspector, or any tool category.', type: 'Technical mono + compact sans' },
  { id: 'caption', name: '04 / The Caption Desk', tag: 'Content-first · crafted', note: 'Caption styling and transcript editing become easier to scan beside the vertical preview and complete timeline.', type: 'Expressive serif + clear sans' },
  { id: 'focus', name: '05 / The Focus Edit', tag: 'Minimal chrome · all tools', note: 'A quieter frame trims visual noise while keeping presets, transport, every tool tab, properties, and tracks present.', type: 'Minimal sans + measured mono' },
];

export const EditorConceptsPage: React.FC = () => (
  <main className="editor-concepts">
    <header className="ec-gallery-header"><Link to="/editor" className="dc-brand"><span><Clapperboard size={15}/></span> clipforge<i>.</i></Link><span>EDITOR DIRECTIONS <b/> 5 CONCEPTS</span><Link to="/editor" className="dc-return">Back to editor <ArrowRight size={13}/></Link></header>
    <section className="ec-gallery-intro"><div><span>THE EDITING WORKSPACE</span><h1>Keep every tool.<br/><em>Find your flow.</em></h1></div><p>Five layout and typography directions for your most important workspace. Each preview keeps the timeline, preview, tool tabs, properties, and export controls visible.</p></section>
    <section className="ec-gallery-grid">{concepts.map((concept) => <article className={`ec-option ec-option-${concept.id}`} key={concept.id}>
      <div className="ec-option-title"><div><span>{concept.name}</span><small>{concept.tag}</small></div><b>{concept.type}</b></div>
      <MiniEditor variant={concept.id}/>
      <p>{concept.note}</p>
    </article>)}</section>
    <footer className="dc-footer"><span>CLIPFORGE VIDEO EDITOR</span><span>CHOOSE A DIRECTION TO REFINE <i>✳</i></span></footer>
  </main>
);
