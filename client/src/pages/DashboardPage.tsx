import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Clock3,
  FileVideo2,
  FolderKanban,
  Layers3,
  Plus,
  Scissors,
  Sparkles,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import type { DashboardStats, Project } from '../types';
import { useAuthStore } from '../store/authStore';

const EMPTY_STATS: DashboardStats = {
  totalProjects: 0,
  uploadedVideos: 0,
  generatedClips: 0,
  draftVideos: 0,
  exportedVideos: 0,
  scheduledPosts: 0,
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ projects: Project[]; stats: DashboardStats }>('/projects')
      .then((res) => {
        setProjects(res.projects);
        setStats(res.stats);
      })
      .catch(() => {
        setProjects([]);
        setStats(EMPTY_STATS);
      })
      .finally(() => setLoading(false));
  }, []);

  const statCards = [
    { label: 'Projects', value: stats.totalProjects, icon: FolderKanban },
    { label: 'Uploaded', value: stats.uploadedVideos, icon: Upload },
    { label: 'Clips made', value: stats.generatedClips, icon: Scissors },
    { label: 'Drafts', value: stats.draftVideos, icon: FileVideo2 },
    { label: 'Exported', value: stats.exportedVideos, icon: CheckCircle2 },
    { label: 'Scheduled', value: stats.scheduledPosts, icon: CalendarClock },
  ];

  const openProject = (project: Project) =>
    navigate(project.type === 'ai_generated' ? `/editor/${project._id}` : `/clip-generator?project=${project._id}`);
  const featuredProject = projects[0];

  return (
    <div className="dashboard-page">
      <div className="dashboard-inner">
        <header className="dashboard-heading">
          <div>
            <div className="dashboard-eyebrow"><span /> YOUR CREATIVE SPACE</div>
            <h1>Good to see you, <em>{user?.name?.split(' ')[0] || 'Creator'}.</em></h1>
            <p>Your next good cut starts here. What would you like to make?</p>
          </div>
          <button className="dashboard-create-button" onClick={() => navigate('/clip-generator')}>
            <Plus size={16} /> Create a video <ArrowRight size={14} />
          </button>
        </header>

        <section className="dashboard-continue" aria-label="Continue your recent project">
          <div className="continue-visual" style={featuredProject?.thumbnailUrl ? { backgroundImage: `linear-gradient(180deg,transparent 45%,#17191499),url("${featuredProject.thumbnailUrl}")` } : undefined}>
            <span className="continue-visual-label"><span /> {featuredProject ? 'LAST OPENED PROJECT' : loading ? 'YOUR STUDIO' : 'YOUR FIRST PROJECT'}</span>
            <span className="continue-play"><Clapperboard size={17} /></span>
            <span className="continue-visual-bottom">CLIPFORGE <i>·</i> STUDIO</span>
          </div>
          <div className="continue-content">
            <div className="continue-content-top"><span>{featuredProject ? 'PICK UP WHERE YOU LEFT OFF' : loading ? 'LOADING YOUR WORK' : 'A GOOD PLACE TO BEGIN'}</span><span>{featuredProject ? featuredProject.status.replace(/_/g, ' ') : loading ? ' ' : 'YOUR NEXT STORY'}</span></div>
            <h2>{featuredProject?.title || (loading ? 'Finding your latest project…' : 'A story starts with a moment.')}</h2>
            <p>{featuredProject ? `${featuredProject.type === 'ai_generated' ? 'Created from an idea' : 'Long video clips'} · ${featuredProject.duration ? `${Math.round(featuredProject.duration)} sec` : 'Draft'} · ${featuredProject.language.toUpperCase()}` : loading ? 'Your recent work will be ready here.' : 'Bring in a long video and find the moments worth sharing.'}</p>
            <button disabled={loading} onClick={() => featuredProject ? openProject(featuredProject) : navigate('/clip-generator')}>
              {featuredProject ? 'Continue editing' : loading ? 'Loading projects' : 'Start your first clip'} <ArrowRight size={14} />
            </button>
            <span className="continue-index">01</span>
          </div>
        </section>

        <section className="dashboard-workflows" aria-label="Start a creative workflow">
          <button className="dashboard-workflow-card workflow-clips" onClick={() => navigate('/clip-generator')}>
            <div className="workflow-card-head"><span className="workflow-icon"><Scissors size={18} /></span><ArrowUpRight size={17} /></div>
            <span className="workflow-kicker">LONG VIDEO → SHORTS</span>
            <h2>Find the moments<br />worth keeping.</h2>
            <p>Upload a video and turn complete thoughts into ready-to-share clips.</p>
            <span className="workflow-link">Open clip generator <ArrowRight size={13} /></span>
            <span className="workflow-index">01</span>
          </button>
          <button className="dashboard-workflow-card workflow-prompt" onClick={() => navigate('/create-video')}>
            <div className="workflow-card-head"><span className="workflow-icon"><Sparkles size={18} /></span><ArrowUpRight size={17} /></div>
            <span className="workflow-kicker">START WITH AN IDEA</span>
            <h2>Make a story<br />from scratch.</h2>
            <p>Shape a prompt into a script, storyboard, and finished vertical video.</p>
            <span className="workflow-link">Create from a prompt <ArrowRight size={13} /></span>
            <span className="workflow-index">02</span>
          </button>
        </section>

        <section className="dashboard-stats" aria-label="Studio activity">
          <div className="dashboard-section-label"><span>AT A GLANCE</span><i /></div>
          <div className="dashboard-stats-grid">
            {statCards.map(({ label, value, icon: Icon }) => (
              <article className="dashboard-stat" key={label}>
                <div><Icon size={15} /><span>{label}</span></div>
                <strong>{loading ? '—' : value}</strong>
              </article>
            ))}
          </div>
        </section>

        <section className="dashboard-projects">
          <div className="dashboard-projects-heading">
            <div><div className="dashboard-section-label"><span>KEEP THE MOMENTUM</span><i /></div><h2>Recent projects</h2></div>
            <button onClick={() => navigate('/projects')}>All projects <ArrowRight size={13} /></button>
          </div>
          {loading ? (
            <div className="dashboard-project-empty"><span className="dashboard-empty-mark"><Clock3 size={19} /></span><p>Gathering your recent work…</p></div>
          ) : projects.length === 0 ? (
            <div className="dashboard-project-empty"><span className="dashboard-empty-mark"><Clapperboard size={19} /></span><h3>Your studio is ready.</h3><p>Start with a long video or bring a new idea to life.</p><button onClick={() => navigate('/clip-generator')}>Make your first clip <ArrowRight size={13} /></button></div>
          ) : (
            <div className="dashboard-project-list">
              {projects.slice(0, 5).map((project, index) => (
                <button className="dashboard-project-row" key={project._id} onClick={() => openProject(project)}>
                  <span className={`project-thumb project-thumb-${index % 3}`}><Layers3 size={17} /></span>
                  <span className="project-main"><strong>{project.title}</strong><small>{project.type === 'ai_generated' ? 'Created from an idea' : 'Long video clips'} <i>·</i> {project.language.toUpperCase()}</small></span>
                  <span className="project-duration">{project.duration ? `${Math.round(project.duration)} sec` : 'Draft'}</span>
                  <span className="project-status"><i />{project.status.replace(/_/g, ' ')}</span>
                  <ArrowRight className="project-arrow" size={15} />
                </button>
              ))}
            </div>
          )}
        </section>

        <footer className="dashboard-footer"><span>CLIPFORGE STUDIO</span><span>MAKE SOMETHING THAT STAYS WITH YOU <i>✳</i></span></footer>
      </div>
    </div>
  );
};
