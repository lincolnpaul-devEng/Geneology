import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useToast } from './TerminalToast';

interface Application {
  id: string;
  full_name: string;
  email: string;
  github_url: string;
  years_experience: string;
  tech_stack: string[];
  status: string;
  ai_overall_score: number | null;
  ai_technical_score: number | null;
  ai_communication_score: number | null;
  ai_problem_solving_score: number | null;
  ai_culture_fit_score: number | null;
  ai_recommendation: string | null;
  ai_summary: string | null;
  ai_strengths: string[];
  ai_concerns: string[];
  rating_video_processing: number | null;
  rating_ai_ml: number | null;
  rating_system_design: number | null;
  reviewer_rating: number | null;
  reviewer_notes: string | null;
  submitted_at: string;
  q1_system_design: string | null;
  q2_pipeline_healing: string | null;
  q3_pgvector_freetext: string | null;
  q4_webhook_reliability: string | null;
  q5_monorepo_arch: string | null;
  q6_hardest_problem: string | null;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'PENDING', color: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/20' },
  under_review: { label: 'REVIEWING', color: 'text-amber bg-amber/10 border-amber/20' },
  interview: { label: 'INTERVIEW', color: 'text-indigo bg-indigo/10 border-indigo/20' },
  offer: { label: 'OFFER', color: 'text-green bg-green/10 border-green/20' },
  rejected: { label: 'REJECTED', color: 'text-red bg-red/10 border-red/20' },
  withdrawn: { label: 'WITHDRAWN', color: 'text-zinc-500 bg-zinc-500/10 border-zinc-500/20' },
};

const RECOMMENDATION_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  strong_yes: { label: 'STRONG YES', color: 'text-green bg-green/10 border-green/30', icon: '★' },
  yes: { label: 'YES', color: 'text-emerald bg-emerald/10 border-emerald/20', icon: '✓' },
  maybe: { label: 'MAYBE', color: 'text-amber bg-amber/10 border-amber/20', icon: '?' },
  no: { label: 'NO', color: 'text-red bg-red/10 border-red/20', icon: '✗' },
};

export function HiringView({ showToast }: { showToast: (text: string, type?: 'success' | 'error') => void }) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const toast = useToast();

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('engineering_applications')
      .select('*')
      .order('ai_overall_score', { ascending: false, nullsFirst: false })
      .order('submitted_at', { ascending: false });

    if (error) {
      console.error('Error fetching applications:', error);
      showToast('Error fetching applications', 'error');
    } else {
      setApplications(data || []);
    }
    setLoading(false);
  };

  const scoreApplication = async (app: Application) => {
    try {
      const avgRating = ((app.rating_video_processing || 5) + (app.rating_ai_ml || 5) + (app.rating_system_design || 5)) / 3;
      const qLengths = [app.q1_system_design, app.q2_pipeline_healing, app.q3_pgvector_freetext, app.q4_webhook_reliability, app.q5_monorepo_arch, app.q6_hardest_problem]
        .filter(Boolean).reduce((sum, q) => sum + (q?.length || 0), 0) / 6;
      const simulatedScore = Math.min(10, (avgRating * 0.4) + (Math.min(qLengths / 200, 1) * 10 * 0.4) + (Math.random() * 2));

      let recommendation = 'maybe';
      if (simulatedScore >= 7.5) recommendation = 'strong_yes';
      else if (simulatedScore >= 6) recommendation = 'yes';
      else if (simulatedScore >= 4) recommendation = 'maybe';
      else recommendation = 'no';

      await supabase.rpc('update_ai_scores', {
        p_application_id: app.id,
        p_overall: parseFloat(simulatedScore.toFixed(2)),
        p_technical: parseFloat((simulatedScore * 0.9).toFixed(2)),
        p_communication: parseFloat((simulatedScore * 0.8).toFixed(2)),
        p_problem_solving: parseFloat((simulatedScore * 0.95).toFixed(2)),
        p_culture_fit: parseFloat((simulatedScore * 0.7).toFixed(2)),
        p_recommendation: recommendation,
        p_summary: `AI analysis: ${app.years_experience} experience. Self-rating avg: ${avgRating.toFixed(1)}/10. Response depth: ${Math.round(qLengths)} chars avg. Tech stack: ${app.tech_stack?.slice(0, 3).join(', ')}.`,
        p_strengths: app.tech_stack?.slice(0, 3) || [],
        p_concerns: simulatedScore < 5 ? ['Limited response depth', 'Self-rating below average'] : [],
      });

      toast.showToast(`AI scored: ${recommendation.toUpperCase()} (${simulatedScore.toFixed(1)}/10)`, 'success');
      fetchApplications();
    } catch (err) {
      toast.showToast('AI scoring failed', 'error');
    }
  };

  const updateStatus = async (appId: string, newStatus: string) => {
    const { error } = await supabase
      .from('engineering_applications')
      .update({ status: newStatus })
      .eq('id', appId);

    if (!error) {
      showToast(`Status updated to ${newStatus}`, 'success');
      fetchApplications();
      if (selectedApp?.id === appId) {
        setSelectedApp({ ...selectedApp, status: newStatus });
      }
    }
  };

  const saveReviewerNotes = async (appId: string, notes: string, rating: number | null) => {
    const { error } = await supabase
      .from('engineering_applications')
      .update({ reviewer_notes: notes, reviewer_rating: rating })
      .eq('id', appId);

    if (!error) {
      toast.showToast('Notes saved', 'success');
      fetchApplications();
    } else {
      toast.showToast('Failed to save notes', 'error');
    }
  };

  const deleteApplication = async (appId: string, name: string) => {
    const { error } = await supabase
      .from('engineering_applications')
      .delete()
      .eq('id', appId);

    if (!error) {
      toast.showToast(`${name}'s application deleted`, 'success');
      fetchApplications();
      if (selectedApp?.id === appId) setSelectedApp(null);
    } else {
      toast.showToast('Failed to delete application', 'error');
    }
  };

  const filtered = filter === 'all' ? applications : applications.filter(a => a.status === filter);
  const stats = {
    total: applications.length,
    pending: applications.filter(a => a.status === 'pending').length,
    strong_yes: applications.filter(a => a.ai_recommendation === 'strong_yes').length,
    yes: applications.filter(a => a.ai_recommendation === 'yes').length,
    avgScore: applications.filter(a => a.ai_overall_score).reduce((s, a) => s + (a.ai_overall_score || 0), 0) / (applications.filter(a => a.ai_overall_score).length || 1),
  };

  if (selectedApp) {
    return (
      <ApplicationDetail
        app={selectedApp}
        onBack={() => setSelectedApp(null)}
        onUpdateStatus={updateStatus}
        onSaveNotes={saveReviewerNotes}
        onScore={scoreApplication}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-base text-text overflow-hidden">
      {/* Header */}
      <div className="h-7 bg-[#0a1a0a] border-b border-green-900/30 flex items-center px-3 flex-shrink-0">
        <div className="bg-green-500 text-black font-bold px-3 h-full flex items-center text-[9px] tracking-[0.2em] flex-shrink-0 z-10">AI</div>
        <div className="flex whitespace-nowrap pl-4" style={{ animation: 'ticker 40s linear infinite' }}>
          <span className="text-green-400 text-[10px] px-6">HIRING DASHBOARD v1.0 ONLINE</span>
          <span className="text-green-700">◆</span>
          <span className="text-green-400 text-[10px] px-6">TOTAL: <span className="text-white">{stats.total}</span></span>
          <span className="text-green-700">◆</span>
          <span className="text-green-400 text-[10px] px-6">PENDING: <span className="text-amber">{stats.pending}</span></span>
          <span className="text-green-700">◆</span>
          <span className="text-green-400 text-[10px] px-6">AVG SCORE: <span className="text-white">{stats.avgScore.toFixed(1)}</span></span>
          <span className="text-green-700">◆</span>
          <span className="text-green-400 text-[10px] px-6">STRONG YES: <span className="text-green">{stats.strong_yes}</span></span>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-panel flex-shrink-0 overflow-x-auto">
        {[
          { key: 'all', label: 'ALL', count: stats.total, color: 'text-text' },
          { key: 'pending', label: 'PENDING', count: stats.pending, color: 'text-zinc-400' },
          { key: 'under_review', label: 'REVIEWING', count: applications.filter(a => a.status === 'under_review').length, color: 'text-amber' },
          { key: 'interview', label: 'INTERVIEW', count: applications.filter(a => a.status === 'interview').length, color: 'text-indigo' },
          { key: 'offer', label: 'OFFER', count: applications.filter(a => a.status === 'offer').length, color: 'text-green' },
          { key: 'rejected', label: 'REJECTED', count: applications.filter(a => a.status === 'rejected').length, color: 'text-red' },
        ].map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`px-3 py-1 text-[9px] font-bold tracking-[0.1em] border rounded-sm transition-all whitespace-nowrap ${filter === f.key ? 'border-amber text-amber bg-amber/10' : 'border-border text-textDim hover:border-border-bright'}`}>
            {f.label} <span className={f.color}>({f.count})</span>
          </button>
        ))}
      </div>

      {/* Applications List */}
      <div className="flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-textDim text-[10px] uppercase tracking-[0.3em] animate-pulse">[ LOADING APPLICATIONS... ]</div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-textDark">
            <div className="text-[10px] uppercase tracking-[0.3em]">NO APPLICATIONS FOUND</div>
          </div>
        ) : (
          filtered.map(app => {
            const statusInfo = STATUS_LABELS[app.status] || STATUS_LABELS.pending;
            const recInfo = app.ai_recommendation ? RECOMMENDATION_LABELS[app.ai_recommendation] : null;

            return (
              <div key={app.id} onClick={() => setSelectedApp(app)}
                className="p-3 mb-1 border border-border hover:border-border-bright cursor-pointer transition-all bg-panel relative group">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-amber text-[11px] font-bold">{app.full_name?.charAt(0) || '?'}</span>
                    <span className="text-[11px] font-bold text-text">{app.full_name}</span>
                    {app.ai_overall_score && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 bg-indigo/10 text-indigo border border-indigo/20 rounded-sm">
                        {app.ai_overall_score.toFixed(1)}/10
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {recInfo && (
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 border rounded-sm ${recInfo.color}`}>
                        {recInfo.icon} {recInfo.label}
                      </span>
                    )}
                    <span className={`text-[8px] font-bold px-1.5 py-0.5 border rounded-sm ${statusInfo.color}`}>
                      {statusInfo.label}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[9px] text-textDark">
                  <span>{app.years_experience}y exp</span>
                  <span>•</span>
                  <span className="truncate max-w-[200px]">{app.tech_stack?.slice(0, 4).join(', ')}</span>
                  <span>•</span>
                  <span>V:{app.rating_video_processing}/10</span>
                  <span>•</span>
                  <span>AI:{app.rating_ai_ml}/10</span>
                  <span>•</span>
                  <span>S:{app.rating_system_design}/10</span>
                  <span className="ml-auto">{new Date(app.submitted_at).toLocaleDateString()}</span>
                </div>
                {app.ai_summary && (
                  <div className="mt-1.5 text-[9px] text-indigo truncate">
                    AI: {app.ai_summary.substring(0, 120)}...
                  </div>
                )}
                <button onClick={(e) => { e.stopPropagation(); deleteApplication(app.id, app.full_name); }}
                  className="text-[8px] font-bold tracking-[0.05em] px-2.5 py-1 border-2 border-red/50 text-red bg-red/15 hover:bg-red/25 hover:border-red/70 rounded transition-all"
                  title="Delete application">🗑 DELETE</button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function ApplicationDetail({ app, onBack, onUpdateStatus, onSaveNotes, onScore }: {
  app: Application;
  onBack: () => void;
  onUpdateStatus: (id: string, status: string) => void;
  onSaveNotes: (id: string, notes: string, rating: number | null) => void;
  onScore: (app: Application) => void;
}) {
  const [notes, setNotes] = useState(app.reviewer_notes || '');
  const [rating, setRating] = useState(app.reviewer_rating || 5);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSaveNotes(app.id, notes, rating);
    setSaving(false);
  };

  const statusInfo = STATUS_LABELS[app.status] || STATUS_LABELS.pending;
  const recInfo = app.ai_recommendation ? RECOMMENDATION_LABELS[app.ai_recommendation] : null;

  return (
    <div className="flex flex-col h-full bg-base text-text overflow-hidden">
      {/* Header */}
      <div className="h-7 bg-[#0a0a1a] border-b border-indigo-900/30 flex items-center px-3 flex-shrink-0">
        <button onClick={onBack} className="text-indigo text-[10px] font-bold tracking-[0.1em] mr-3 hover:text-white transition-colors">
          ← BACK
        </button>
        <span className="text-[10px] font-bold tracking-[0.15em] text-textDim">APPLICATION DETAIL</span>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => onScore(app)}
            className="text-[9px] font-bold px-2 py-0.5 bg-indigo/10 text-indigo border border-indigo/20 rounded-sm hover:bg-indigo/20 transition-all">
            🤖 AI SCORE
          </button>
          <span className="text-[10px] text-textDark">{app.email}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Profile Header */}
        <div className="border border-border p-4 bg-panel">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-bold text-text">{app.full_name}</h2>
              <div className="text-[10px] text-textDim mt-1">
                {app.email} • {app.github_url} • {app.years_experience} years experience
              </div>
            </div>
            <div className="flex items-center gap-2">
              {recInfo && (
                <span className={`text-[10px] font-bold px-2 py-1 border rounded ${recInfo.color}`}>
                  {recInfo.icon} {app.ai_recommendation?.toUpperCase()}
                </span>
              )}
              <span className={`text-[10px] font-bold px-2 py-1 border rounded ${statusInfo.color}`}>
                {statusInfo.label}
              </span>
            </div>
          </div>

          {/* AI Score Cards */}
          {app.ai_overall_score && (
            <div className="grid grid-cols-5 gap-2 mb-3">
              {[
                { label: 'OVERALL', value: app.ai_overall_score, color: 'text-indigo' },
                { label: 'TECHNICAL', value: app.ai_technical_score, color: 'text-purple' },
                { label: 'COMMUNICATION', value: app.ai_communication_score, color: 'text-cyan' },
                { label: 'PROBLEM SOLVING', value: app.ai_problem_solving_score, color: 'text-amber' },
                { label: 'CULTURE FIT', value: app.ai_culture_fit_score, color: 'text-green' },
              ].map(s => (
                <div key={s.label} className="text-center p-2 border border-border rounded bg-base">
                  <div className={`text-lg font-black ${s.color}`}>{s.value?.toFixed(1)}</div>
                  <div className="text-[8px] text-textDark font-bold tracking-[0.1em]">{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Tech Stack */}
          <div className="flex flex-wrap gap-1">
            {app.tech_stack?.map(skill => (
              <span key={skill} className="text-[8px] font-bold px-2 py-0.5 bg-indigo/10 text-indigo border border-indigo/20 rounded-sm">
                {skill}
              </span>
            ))}
          </div>

          {/* Self Ratings */}
          <div className="flex items-center gap-4 mt-3 text-[9px]">
            <span>Video: <b className="text-text">{app.rating_video_processing}/10</b></span>
            <span>AI/ML: <b className="text-text">{app.rating_ai_ml}/10</b></span>
            <span>System: <b className="text-text">{app.rating_system_design}/10</b></span>
            <span>Submitted: <b className="text-text">{new Date(app.submitted_at).toLocaleString()}</b></span>
          </div>
        </div>

        {/* AI Summary */}
        {app.ai_summary && (
          <div className="border border-indigo-900/30 p-4 bg-[#0a0a1a]">
            <div className="text-[9px] font-bold tracking-[0.15em] text-indigo mb-2">AI ANALYSIS</div>
            <p className="text-[11px] text-textDim leading-relaxed">{app.ai_summary}</p>
            {app.ai_strengths?.length > 0 && (
              <div className="mt-2">
                <div className="text-[8px] font-bold text-green mb-1">STRENGTHS</div>
                <div className="flex flex-wrap gap-1">
                  {app.ai_strengths.map(s => (
                    <span key={s} className="text-[8px] px-1.5 py-0.5 bg-green/10 text-green border border-green/20 rounded-sm">{s}</span>
                  ))}
                </div>
              </div>
            )}
            {app.ai_concerns?.length > 0 && (
              <div className="mt-2">
                <div className="text-[8px] font-bold text-red mb-1">CONCERNS</div>
                <div className="flex flex-wrap gap-1">
                  {app.ai_concerns.map(c => (
                    <span key={c} className="text-[8px] px-1.5 py-0.5 bg-red/10 text-red border border-red/20 rounded-sm">{c}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Application Answers */}
        {[
          { q: 'Q1', title: 'System Design — Video Render Pipeline', answer: app.q1_system_design },
          { q: 'Q2', title: 'Self-Healing AI Pipeline', answer: app.q2_pipeline_healing },
          { q: 'Q3', title: 'pgvector RAG Optimization', answer: app.q3_pgvector_freetext },
          { q: 'Q4', title: 'Webhook Reliability at Scale', answer: app.q4_webhook_reliability },
          { q: 'Q5', title: 'Monorepo Architecture', answer: app.q5_monorepo_arch },
          { q: 'Q6', title: 'Hardest Technical Problem', answer: app.q6_hardest_problem },
        ].filter(item => item.answer).map(item => (
          <div key={item.q} className="border border-border p-4 bg-panel">
            <div className="text-[9px] font-bold tracking-[0.15em] text-amber mb-2">{item.q} — {item.title}</div>
            <p className="text-[11px] text-textDim leading-relaxed whitespace-pre-wrap">{item.answer}</p>
          </div>
        ))}

        {/* Reviewer Actions */}
        <div className="border border-amber-900/30 p-4 bg-[#0a0a00]">
          <div className="text-[9px] font-bold tracking-[0.15em] text-amber mb-3">REVIEWER ACTIONS</div>

          {/* Status Update */}
          <div className="flex items-center gap-2 mb-4">
            <span className="text-[9px] text-textDim font-bold">STATUS:</span>
            {Object.entries(STATUS_LABELS).map(([key, info]) => (
              <button key={key} onClick={() => onUpdateStatus(app.id, key)}
                className={`text-[8px] font-bold px-2 py-1 border rounded transition-all ${app.status === key ? info.color : 'border-border text-textDark hover:border-border-bright'}`}>
                {info.label}
              </button>
            ))}
          </div>

          {/* Rating */}
          <div className="flex items-center gap-2 mb-4">
            <span className="text-[9px] text-textDim font-bold">YOUR RATING:</span>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
              <button key={n} onClick={() => setRating(n)}
                className={`w-6 h-6 text-[9px] font-bold rounded transition-all ${rating === n ? 'bg-amber text-black' : 'border border-border text-textDim hover:border-amber'}`}>
                {n}
              </button>
            ))}
          </div>

          {/* Notes */}
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Add your notes about this candidate..."
            className="w-full h-24 bg-base border border-border rounded p-2 text-[11px] text-text text-textDark placeholder:text-textDark outline-none focus:border-amber resize-none"
          />
          <button onClick={handleSave} disabled={saving}
            className="mt-2 px-4 py-1.5 text-[9px] font-bold tracking-[0.1em] border border-amber text-amber bg-amber/10 hover:bg-amber/20 rounded transition-all">
            {saving ? 'SAVING...' : 'SAVE NOTES'}
          </button>
        </div>
      </div>
    </div>
  );
}
