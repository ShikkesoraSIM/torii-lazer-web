import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  adminAPI,
  type AdminPoll,
  type AdminPollPayload,
  type AdminPollResults,
  type PollIconKey,
  type PollOnlineMode,
  type PollOptionColor,
  type PollQuestion,
  type PollQuestionType,
} from '../../utils/api/admin';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const ONLINE_MODES: Array<{ value: PollOnlineMode; label: string; hint: string }> = [
  {
    value: 'active_online',
    label: 'Online + Active Play (Recommended)',
    hint: 'Player must be logged into Torii for these hours since creation AND play maps (blocks AFK menu idling).',
  },
  {
    value: 'gameplay',
    label: 'In-Map Gameplay Time Only',
    hint: 'Counts only active beatmap play time earned after this poll was created.',
  },
  {
    value: 'online_only',
    label: 'Client Online Time Only',
    hint: 'Counts all time connected in the Torii client after this poll was created.',
  },
];

function formatHoursDuration(hours: number): string {
  if (!hours || hours <= 0) return 'Immediate (no delay)';
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

const OPTION_COLORS: Array<{ value: PollOptionColor; label: string; hex: string }> = [
  { value: 'default', label: 'Default', hex: '#94a3b8' },
  { value: 'gain', label: 'Mint (Positive)', hex: '#8bffcf' },
  { value: 'cyan', label: 'Cyan', hex: '#69d7ff' },
  { value: 'sky', label: 'Sky Blue', hex: '#73b7ff' },
  { value: 'amber', label: 'Amber (Neutral)', hex: '#ffd36e' },
  { value: 'loss', label: 'Coral (Negative)', hex: '#ff8f9c' },
  { value: 'pink', label: 'Pink', hex: '#ff66b3' },
  { value: 'purple', label: 'Purple', hex: '#b88bff' },
];

const ICON_OPTIONS: Array<{ value: PollIconKey; label: string }> = [
  { value: 'poll', label: 'Poll Bars' },
  { value: 'server', label: 'Server' },
  { value: 'bolt', label: 'Speed / Bolt' },
  { value: 'star', label: 'Star' },
  { value: 'heart', label: 'Heart' },
  { value: 'chart', label: 'Chart' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'chat', label: 'Feedback' },
];

const QUESTION_TYPES: Array<{ value: PollQuestionType; label: string; desc: string }> = [
  { value: 'single_choice', label: 'Single Choice', desc: 'Pick 1 option from 2-10 choices' },
  { value: 'multi_choice', label: 'Multi Choice', desc: 'Pick multiple options with min/max' },
  { value: 'scale', label: 'Scale (1-5 / 1-10)', desc: 'Numeric rating bar with end labels' },
  { value: 'stars', label: 'Star Rating (1-5)', desc: 'Interactive 5-star row' },
  { value: 'yes_no', label: 'Yes / No', desc: 'Two big expressive cards' },
  { value: 'text', label: 'Free Text', desc: 'Short or long text feedback box' },
];

const PRESETS: Array<{ name: string; payload: AdminPollPayload }> = [
  {
    name: 'Server Speed Check',
    payload: {
      title: 'How do the new servers feel?',
      subtitle: 'We recently migrated our infrastructure. Tell us how it feels to you.',
      icon: 'server',
      estimated_seconds: 10,
      reward_points: 50,
      is_active: true,
      priority: 10,
      min_playcount: 0,
      min_online_hours: 0,
      min_online_mode: 'active_online',
      questions: [
        {
          id: 'q1',
          type: 'single_choice',
          prompt: 'Do the Torii servers feel faster after the migration?',
          required: true,
          options: [
            { id: 'much_faster', label: 'Much faster', color: 'gain' },
            { id: 'faster', label: 'Faster', color: 'cyan' },
            { id: 'same', label: 'About the same', color: 'amber' },
            { id: 'worse', label: 'Worse / slower', color: 'loss' },
          ],
        },
      ],
    },
  },
  {
    name: 'Client Optimization Feel',
    payload: {
      title: 'How smooth is this update?',
      subtitle: 'We just shipped a big round of performance and rendering optimizations.',
      icon: 'bolt',
      estimated_seconds: 15,
      reward_points: 60,
      is_active: true,
      priority: 10,
      min_playcount: 0,
      min_online_hours: 0.5,
      min_online_mode: 'active_online',
      questions: [
        {
          id: 'q1',
          type: 'scale',
          prompt: 'From 1 to 10, how smooth does the client feel right now?',
          required: true,
          min: 1,
          max: 10,
          min_label: 'Laggy',
          max_label: 'Butter smooth',
        },
        {
          id: 'q2',
          type: 'text',
          prompt: 'Anything that still feels slow or off? (optional)',
          required: false,
          placeholder: 'Song select, overlays, audio, specific maps...',
          max_length: 400,
        },
      ],
    },
  },
  {
    name: 'Quick 5-Star + Multi-Choice',
    payload: {
      title: 'Rate the latest Torii update',
      subtitle: 'Two quick questions to help us prioritize the next patch.',
      icon: 'star',
      estimated_seconds: 15,
      reward_points: 75,
      is_active: true,
      priority: 5,
      min_playcount: 0,
      min_online_hours: 0,
      min_online_mode: 'active_online',
      questions: [
        {
          id: 'q1',
          type: 'stars',
          prompt: 'Overall rating of this update',
          required: true,
          max: 5,
          labels: ['Poor', 'Fair', 'Good', 'Great', 'Amazing'],
        },
        {
          id: 'q2',
          type: 'multi_choice',
          prompt: 'Which areas should we focus on next? (pick up to 3)',
          required: true,
          min_select: 1,
          max_select: 3,
          options: [
            { id: 'perf', label: 'FPS & input latency', color: 'gain' },
            { id: 'audio', label: 'Audio & offset stability', color: 'cyan' },
            { id: 'ui', label: 'UI & LiquidGlass polish', color: 'pink' },
            { id: 'practice', label: 'Practice & training tools', color: 'amber' },
            { id: 'multi', label: 'Multiplayer & Ranked Play', color: 'purple' },
          ],
        },
      ],
    },
  },
  {
    name: 'Quick Yes / No',
    payload: {
      title: 'Quick audio check',
      subtitle: 'One click and you are done.',
      icon: 'sparkles',
      estimated_seconds: 5,
      reward_points: 30,
      is_active: true,
      priority: 5,
      min_playcount: 0,
      min_online_hours: 0,
      min_online_mode: 'active_online',
      questions: [
        {
          id: 'q1',
          type: 'yes_no',
          prompt: 'Did the new low-latency audio fix resolve rate-change desync for you?',
          required: true,
          yes_label: 'Yes, feels synced',
          no_label: 'No, still notice issues',
        },
      ],
    },
  },
  {
    name: '3-Question Release Bundle',
    payload: {
      title: 'Quick Update Feedback Bundle',
      subtitle: '3 short questions (servers, smoothness & audio) - takes ~20 seconds.',
      icon: 'bolt',
      estimated_seconds: 20,
      reward_points: 100,
      is_active: true,
      priority: 15,
      min_playcount: 0,
      min_online_hours: 0.5,
      min_online_mode: 'active_online',
      questions: [
        {
          id: 'q1',
          type: 'single_choice',
          prompt: 'How do the Torii servers feel compared to before?',
          required: true,
          options: [
            { id: 'much_faster', label: 'Much faster than before', color: 'gain' },
            { id: 'faster', label: 'Noticeably faster', color: 'cyan' },
            { id: 'same', label: 'About the same', color: 'amber' },
            { id: 'worse', label: 'Slower or having issues', color: 'loss' },
          ],
        },
        {
          id: 'q2',
          type: 'scale',
          prompt: 'From 1 to 10, how smooth does the client feel after the latest optimizations?',
          required: true,
          min: 1,
          max: 10,
          min_label: 'Stuttery / worse',
          max_label: 'Silky smooth',
        },
        {
          id: 'q3',
          type: 'text',
          prompt: 'Anything else you noticed or want us to improve? (optional)',
          required: false,
          placeholder: 'Any bugs, lag spots, or ideas...',
          max_length: 400,
        },
      ],
    },
  },
];

function makeDefaultQuestion(type: PollQuestionType, idx: number): PollQuestion {
  const id = `q${idx + 1}`;
  switch (type) {
    case 'single_choice':
      return {
        id,
        type,
        prompt: '',
        required: true,
        options: [
          { id: 'opt1', label: 'Option 1' },
          { id: 'opt2', label: 'Option 2' },
        ],
      };
    case 'multi_choice':
      return {
        id,
        type,
        prompt: '',
        required: true,
        min_select: 1,
        max_select: 3,
        options: [
          { id: 'opt1', label: 'Option 1' },
          { id: 'opt2', label: 'Option 2' },
          { id: 'opt3', label: 'Option 3' },
        ],
      };
    case 'scale':
      return {
        id,
        type,
        prompt: '',
        required: true,
        min: 1,
        max: 10,
        min_label: 'Not satisfied',
        max_label: 'Very satisfied',
      };
    case 'stars':
      return {
        id,
        type,
        prompt: '',
        required: true,
        max: 5,
        labels: ['Poor', 'Fair', 'Good', 'Great', 'Amazing'],
      };
    case 'yes_no':
      return {
        id,
        type,
        prompt: '',
        required: true,
        yes_label: 'Yes',
        no_label: 'No',
      };
    case 'text':
      return {
        id,
        type,
        prompt: '',
        required: false,
        placeholder: 'Write your feedback here...',
        max_length: 400,
      };
  }
}

const EMPTY_FORM: AdminPollPayload = {
  title: '',
  subtitle: '',
  icon: 'poll',
  estimated_seconds: 10,
  reward_points: 50,
  is_active: true,
  priority: 0,
  min_playcount: 0,
  min_online_hours: 0,
  min_online_mode: 'active_online',
  starts_at: null,
  ends_at: null,
  questions: [makeDefaultQuestion('single_choice', 0)],
};

const AdminPolls: React.FC = () => {
  const [polls, setPolls] = useState<AdminPoll[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'list' | 'editor' | 'results'>('list');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<AdminPollPayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [resultsData, setResultsData] = useState<{ poll: AdminPoll; results: AdminPollResults } | null>(null);
  const [loadingResults, setLoadingResults] = useState(false);
  const [textFilter, setTextFilter] = useState('');

  const loadPolls = async () => {
    setLoading(true);
    try {
      const data = await adminAPI.getPolls();
      setPolls(data.polls || []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load polls');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPolls();
  }, []);

  const openNew = (preset?: AdminPollPayload) => {
    setEditingId(null);
    setForm(
      preset
        ? JSON.parse(JSON.stringify(preset))
        : JSON.parse(JSON.stringify(EMPTY_FORM))
    );
    setMode('editor');
  };

  const openEdit = (poll: AdminPoll) => {
    setEditingId(poll.id);
    setForm({
      title: poll.title,
      subtitle: poll.subtitle || '',
      icon: poll.icon || 'poll',
      estimated_seconds: poll.estimated_seconds,
      reward_points: poll.reward_points,
      is_active: poll.is_active,
      priority: poll.priority,
      min_playcount: poll.min_playcount,
      min_online_hours: poll.min_online_hours ?? 0,
      min_online_mode: poll.min_online_mode || 'active_online',
      starts_at: poll.starts_at,
      ends_at: poll.ends_at,
      questions: JSON.parse(JSON.stringify(poll.questions || [])),
    });
    setMode('editor');
  };

  const openResults = async (pollId: number) => {
    setMode('results');
    setLoadingResults(true);
    setTextFilter('');
    try {
      const data = await adminAPI.getPollResults(pollId);
      setResultsData(data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load poll results');
      setMode('list');
    } finally {
      setLoadingResults(false);
    }
  };

  const handleToggle = async (poll: AdminPoll) => {
    try {
      const res = await adminAPI.togglePoll(poll.id);
      setPolls((prev) => prev.map((p) => (p.id === poll.id ? { ...p, is_active: res.is_active } : p)));
      toast.success(res.is_active ? 'Poll activated' : 'Poll paused');
    } catch {
      toast.error('Failed to toggle poll');
    }
  };

  const handleDelete = async (poll: AdminPoll) => {
    if (!window.confirm(`Delete poll "${poll.title}" and all ${poll.response_count} responses?`)) return;
    try {
      await adminAPI.deletePoll(poll.id);
      toast.success('Poll deleted');
      loadPolls();
    } catch {
      toast.error('Failed to delete poll');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (form.questions.length === 0) {
      toast.error('Add at least one question');
      return;
    }
    for (const q of form.questions) {
      if (!q.prompt.trim()) {
        toast.error(`Question ${q.id} needs a prompt`);
        return;
      }
    }
    setSaving(true);
    try {
      if (editingId != null) {
        await adminAPI.updatePoll(editingId, form);
        toast.success('Poll updated');
      } else {
        await adminAPI.createPoll(form);
        toast.success('Poll created');
      }
      setMode('list');
      await loadPolls();
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail || 'Failed to save poll');
    } finally {
      setSaving(false);
    }
  };

  const updateQuestion = (index: number, patch: Partial<PollQuestion>) => {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === index ? { ...q, ...patch } : q)),
    }));
  };

  const changeQuestionType = (index: number, newType: PollQuestionType) => {
    const prevQ = form.questions[index];
    const nextQ = makeDefaultQuestion(newType, index);
    nextQ.id = prevQ.id;
    nextQ.prompt = prevQ.prompt;
    updateQuestion(index, nextQ);
  };

  const moveQuestion = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= form.questions.length) return;
    const copy = [...form.questions];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setForm((prev) => ({ ...prev, questions: copy }));
  };

  const exportResultsCsv = () => {
    if (!resultsData) return;
    const lines = ['Question,Type,Item,Count,Percent'];
    for (const q of resultsData.results.questions) {
      const qp = `"${q.prompt.replace(/"/g, '""')}"`;
      if (q.options) {
        for (const o of q.options) {
          lines.push(`${qp},${q.type},"${o.label.replace(/"/g, '""')}",${o.count},${o.pct}%`);
        }
      } else if (q.distribution) {
        for (const b of q.distribution) {
          lines.push(`${qp},${q.type},${b.value},${b.count},${b.pct}%`);
        }
      } else if (q.type === 'yes_no') {
        lines.push(`${qp},${q.type},"${q.yes_label}",${q.yes_count},${q.yes_pct}%`);
        lines.push(`${qp},${q.type},"${q.no_label}",${q.no_count},${q.no_pct}%`);
      } else if (q.responses) {
        for (const r of q.responses) {
          lines.push(`${qp},text,"${r.username}: ${r.value.replace(/"/g, '""')}",1,`);
        }
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `torii-poll-${resultsData.poll.id}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'results') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setMode('list')}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium"
          >
            Back to Polls
          </button>
          {resultsData && (
            <button
              onClick={exportResultsCsv}
              className="px-3 py-1.5 rounded-lg bg-torii/20 hover:bg-torii/30 text-torii text-sm font-medium"
            >
              Export CSV
            </button>
          )}
        </div>

        {loadingResults || !resultsData ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-white/10 bg-white/5 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold">{resultsData.poll.title}</h3>
                  {resultsData.poll.subtitle && (
                    <p className="text-sm text-white/60 mt-1">{resultsData.poll.subtitle}</p>
                  )}
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    resultsData.poll.is_active
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-white/10 text-white/60 border border-white/10'
                  }`}
                >
                  {resultsData.poll.is_active ? 'Active' : 'Paused'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
                <div className="rounded-lg bg-black/25 border border-white/10 p-3">
                  <div className="text-xs uppercase tracking-wider text-white/50">Total Responses</div>
                  <div className="text-2xl font-bold mt-1">{resultsData.results.total_responses.toLocaleString()}</div>
                </div>
                <div className="rounded-lg bg-black/25 border border-white/10 p-3">
                  <div className="text-xs uppercase tracking-wider text-white/50">Points Awarded</div>
                  <div className="text-2xl font-bold text-amber-300 mt-1">
                    {resultsData.results.total_points_awarded.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-black/25 border border-white/10 p-3">
                  <div className="text-xs uppercase tracking-wider text-white/50">Questions</div>
                  <div className="text-2xl font-bold mt-1">{resultsData.results.questions.length}</div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {resultsData.results.questions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-white/10 bg-white/5 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold">
                      <span className="text-white/40 mr-2">Q{idx + 1}.</span>
                      {q.prompt}
                    </div>
                    <span className="text-xs text-white/50">
                      {q.answered} answered ({q.type})
                    </span>
                  </div>

                  {q.options && (
                    <div className="space-y-2">
                      {q.options.map((opt) => (
                        <div key={opt.id} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span>{opt.label}</span>
                            <span className="text-white/70 font-mono">
                              {opt.count} ({opt.pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-pink-500 to-cyan-400"
                              style={{ width: `${Math.min(100, opt.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {q.distribution && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-4 text-sm text-white/70">
                        <span>
                          Average: <strong className="text-amber-300">{q.mean ?? '-'}</strong> / {q.max}
                        </span>
                        <span>
                          Median: <strong className="text-cyan-300">{q.median ?? '-'}</strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 items-end pt-2">
                        {q.distribution.map((b) => (
                          <div key={b.value} className="flex flex-col items-center gap-1">
                            <span className="text-[11px] text-white/60 font-mono">{b.count}</span>
                            <div className="w-full h-24 rounded-md bg-white/10 flex items-end overflow-hidden">
                              <div
                                className="w-full bg-gradient-to-t from-pink-500 to-amber-300 rounded-t"
                                style={{ height: `${Math.max(b.count > 0 ? 6 : 0, b.pct)}%` }}
                              />
                            </div>
                            <span className="text-xs font-semibold">{b.value}</span>
                          </div>
                        ))}
                      </div>
                      {(q.min_label || q.max_label) && (
                        <div className="flex justify-between text-xs text-white/50">
                          <span>{q.min_label}</span>
                          <span>{q.max_label}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {q.type === 'yes_no' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 p-3 flex justify-between items-center">
                        <span className="font-medium text-emerald-200">{q.yes_label}</span>
                        <span className="font-mono text-emerald-300">
                          {q.yes_count} ({q.yes_pct}%)
                        </span>
                      </div>
                      <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 flex justify-between items-center">
                        <span className="font-medium text-rose-200">{q.no_label}</span>
                        <span className="font-mono text-rose-300">
                          {q.no_count} ({q.no_pct}%)
                        </span>
                      </div>
                    </div>
                  )}

                  {q.type === 'text' && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={textFilter}
                        onChange={(e) => setTextFilter(e.target.value)}
                        placeholder="Filter text responses..."
                        className="w-full sm:w-72 px-3 py-1.5 rounded-lg bg-black/30 border border-white/10 text-sm"
                      />
                      <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                        {(q.responses || [])
                          .filter(
                            (r) =>
                              !textFilter.trim() ||
                              r.value.toLowerCase().includes(textFilter.toLowerCase()) ||
                              r.username.toLowerCase().includes(textFilter.toLowerCase())
                          )
                          .map((r) => (
                            <div key={r.response_id} className="rounded-lg bg-black/25 border border-white/10 p-3 text-sm">
                              <div className="flex justify-between text-xs text-white/50 mb-1">
                                <span className="font-semibold text-white/80">{r.username}</span>
                                <span>{new Date(r.submitted_at).toLocaleString()}</span>
                              </div>
                              <p className="whitespace-pre-wrap text-white/90">{r.value}</p>
                            </div>
                          ))}
                        {(q.responses || []).length === 0 && (
                          <div className="text-sm text-white/40 py-2">No text answers yet.</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  if (mode === 'editor') {
    return (
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium"
            >
              Back
            </button>
            <h3 className="text-lg font-bold">{editingId ? `Edit Poll #${editingId}` : 'Create New Poll'}</h3>
          </div>
          {!editingId && (
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((pr) => (
                <button
                  key={pr.name}
                  type="button"
                  onClick={() => openNew(pr.payload)}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-torii/20 hover:text-torii text-xs font-medium transition-colors"
                >
                  Template: {pr.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Metadata */}
        <div className="rounded-xl border border-white/10 bg-white/5 p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">Poll Title *</label>
            <input
              type="text"
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. How do the new Torii servers feel?"
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">Subtitle (optional)</label>
            <input
              type="text"
              maxLength={320}
              value={form.subtitle || ''}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder="Short friendly context shown in the popup header"
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">Icon</label>
            <select
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value as PollIconKey })}
              className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm"
            >
              {ICON_OPTIONS.map((ic) => (
                <option key={ic.value} value={ic.value}>
                  {ic.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">Reward Points</label>
              <input
                type="number"
                min={0}
                max={5000}
                value={form.reward_points}
                onChange={(e) => setForm({ ...form, reward_points: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">Est. Seconds</label>
              <input
                type="number"
                min={5}
                max={600}
                value={form.estimated_seconds}
                onChange={(e) => setForm({ ...form, estimated_seconds: Number(e.target.value) || 10 })}
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">Priority</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">Min Playcount (All-time)</label>
              <input
                type="number"
                min={0}
                value={form.min_playcount}
                onChange={(e) => setForm({ ...form, min_playcount: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:col-span-2">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs uppercase tracking-wider text-white/60">
                  Min Online Hours (Since Created)
                </label>
                <span className="text-[11px] font-medium text-cyan-300">
                  {formatHoursDuration(form.min_online_hours)}
                </span>
              </div>
              <input
                type="number"
                min={0}
                max={720}
                step={0.25}
                value={form.min_online_hours}
                onChange={(e) => setForm({ ...form, min_online_hours: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
              />
              <p className="text-[11px] text-white/50 mt-1">
                Wait until the player logs this many hours after the poll is created before showing it (0 = immediate, 0.5 = 30m).
              </p>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-white/60 mb-1">
                Hours Counting Mode
              </label>
              <select
                value={form.min_online_mode || 'active_online'}
                onChange={(e) => setForm({ ...form, min_online_mode: e.target.value as PollOnlineMode })}
                disabled={(form.min_online_hours || 0) <= 0}
                className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-sm disabled:opacity-45"
              >
                {ONLINE_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-white/50 mt-1">
                {(ONLINE_MODES.find((m) => m.value === (form.min_online_mode || 'active_online')) || ONLINE_MODES[0]).hint}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-4">
            <input
              id="poll-active-toggle"
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="w-4 h-4 accent-pink-500"
            />
            <label htmlFor="poll-active-toggle" className="text-sm font-medium">
              Active immediately (players will see this poll)
            </label>
          </div>
        </div>

        {/* Questions Builder */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-base">Questions ({form.questions.length})</h4>
            <div className="flex flex-wrap gap-2">
              {QUESTION_TYPES.map((qt) => (
                <button
                  key={qt.value}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      questions: [...prev.questions, makeDefaultQuestion(qt.value, prev.questions.length)],
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg bg-torii/15 hover:bg-torii/25 text-torii text-xs font-medium"
                >
                  + {qt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bundle / Append helper: stack multiple polls or presets into one multi-step poll */}
          <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 px-4 py-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-cyan-300 font-semibold mr-1">Bundle questions into this poll:</span>
            {PRESETS.slice(0, 4).map((preset) => (
              <button
                key={`append-${preset.name}`}
                type="button"
                onClick={() => {
                  setForm((prev) => {
                    const existingIds = new Set(prev.questions.map((q) => q.id));
                    let nextNum = prev.questions.length + 1;
                    const appended = preset.payload.questions.map((pq) => {
                      const clone = JSON.parse(JSON.stringify(pq)) as PollQuestion;
                      let candidateId = `q${nextNum++}`;
                      while (existingIds.has(candidateId)) candidateId = `q${nextNum++}`;
                      existingIds.add(candidateId);
                      clone.id = candidateId;
                      return clone;
                    });
                    return {
                      ...prev,
                      questions: [...prev.questions, ...appended].slice(0, 20),
                      estimated_seconds: Math.min(600, prev.estimated_seconds + preset.payload.estimated_seconds),
                    };
                  });
                  toast.success(`Appended "${preset.name}" questions into this poll`);
                }}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-cyan-400/20 text-white/85 transition"
              >
                + {preset.name}
              </button>
            ))}
            {polls.length > 0 && (
              <select
                defaultValue=""
                onChange={(e) => {
                  const sourceId = Number(e.target.value);
                  e.target.value = '';
                  const source = polls.find((p) => p.id === sourceId);
                  if (!source) return;
                  setForm((prev) => {
                    const existingIds = new Set(prev.questions.map((q) => q.id));
                    let nextNum = prev.questions.length + 1;
                    const appended = source.questions.map((pq) => {
                      const clone = JSON.parse(JSON.stringify(pq)) as PollQuestion;
                      let candidateId = `q${nextNum++}`;
                      while (existingIds.has(candidateId)) candidateId = `q${nextNum++}`;
                      existingIds.add(candidateId);
                      clone.id = candidateId;
                      return clone;
                    });
                    return {
                      ...prev,
                      questions: [...prev.questions, ...appended].slice(0, 20),
                      estimated_seconds: Math.min(600, prev.estimated_seconds + source.estimated_seconds),
                    };
                  });
                  toast.success(`Bundled ${source.questions.length} question(s) from "${source.title}"`);
                }}
                className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 text-xs text-white/85"
              >
                <option value="">+ Import from existing poll...</option>
                {polls.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.id} {p.title} ({p.questions.length}Q)
                  </option>
                ))}
              </select>
            )}
          </div>

          {form.questions.map((q, idx) => (
            <div key={`${q.id}-${idx}`} className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-white/10 text-xs font-mono">Q{idx + 1}</span>
                  <select
                    value={q.type}
                    onChange={(e) => changeQuestionType(idx, e.target.value as PollQuestionType)}
                    className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 text-xs"
                  >
                    {QUESTION_TYPES.map((qt) => (
                      <option key={qt.value} value={qt.value}>
                        {qt.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs text-white/70 ml-2">
                    <input
                      type="checkbox"
                      checked={q.required}
                      onChange={(e) => updateQuestion(idx, { required: e.target.checked })}
                      className="accent-pink-500"
                    />
                    Required
                  </label>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveQuestion(idx, -1)}
                    className="px-2 py-1 rounded bg-white/10 hover:bg-white/15 disabled:opacity-30 text-xs"
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    disabled={idx === form.questions.length - 1}
                    onClick={() => moveQuestion(idx, 1)}
                    className="px-2 py-1 rounded bg-white/10 hover:bg-white/15 disabled:opacity-30 text-xs"
                  >
                    Down
                  </button>
                  <button
                    type="button"
                    disabled={form.questions.length <= 1}
                    onClick={() =>
                      setForm((prev) => ({ ...prev, questions: prev.questions.filter((_, i) => i !== idx) }))
                    }
                    className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 disabled:opacity-30 text-xs"
                  >
                    Remove
                  </button>
                </div>
              </div>

              <input
                type="text"
                required
                maxLength={240}
                value={q.prompt}
                onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                placeholder="Question prompt..."
                className="w-full px-3 py-2 rounded-lg bg-black/30 border border-white/15 text-sm"
              />

              {(q.type === 'single_choice' || q.type === 'multi_choice') && (
                <div className="space-y-2 pl-2 border-l-2 border-white/10">
                  {(q.options || []).map((opt, oidx) => {
                    const colMeta = OPTION_COLORS.find((c) => c.value === (opt.color || 'default')) || OPTION_COLORS[0];
                    return (
                    <div key={oidx} className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: colMeta.hex }}
                        title={colMeta.label}
                      />
                      <input
                        type="text"
                        value={opt.label}
                        onChange={(e) => {
                          const next = [...(q.options || [])];
                          next[oidx] = { ...opt, label: e.target.value };
                          updateQuestion(idx, { options: next });
                        }}
                        placeholder={`Option ${oidx + 1}`}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-black/30 border border-white/15 text-sm"
                      />
                      <select
                        value={(opt.color as PollOptionColor) || 'default'}
                        onChange={(e) => {
                          const next = [...(q.options || [])];
                          const val = e.target.value as PollOptionColor;
                          next[oidx] = { ...opt, color: val === 'default' ? undefined : val };
                          updateQuestion(idx, { options: next });
                        }}
                        className="px-2 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white/85"
                        title="Option accent color"
                      >
                        {OPTION_COLORS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={(q.options || []).length <= 2}
                        onClick={() => {
                          const next = (q.options || []).filter((_, i) => i !== oidx);
                          updateQuestion(idx, { options: next });
                        }}
                        className="px-2 py-1 rounded bg-white/10 hover:bg-rose-500/25 text-xs disabled:opacity-30"
                      >
                        X
                      </button>
                    </div>
                    );
                  })}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={(q.options || []).length >= 10}
                      onClick={() => {
                        const opts = q.options || [];
                        updateQuestion(idx, {
                          options: [...opts, { id: `opt${opts.length + 1}_${Date.now() % 1000}`, label: '' }],
                        });
                      }}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-xs"
                    >
                      + Add Option
                    </button>
                    {q.type === 'multi_choice' && (
                      <>
                        <label className="text-xs text-white/60 flex items-center gap-1">
                          Min:
                          <input
                            type="number"
                            min={0}
                            max={(q.options || []).length}
                            value={q.min_select ?? 1}
                            onChange={(e) => updateQuestion(idx, { min_select: Number(e.target.value) || 0 })}
                            className="w-14 px-2 py-1 rounded bg-black/30 border border-white/15 text-xs"
                          />
                        </label>
                        <label className="text-xs text-white/60 flex items-center gap-1">
                          Max:
                          <input
                            type="number"
                            min={1}
                            max={(q.options || []).length}
                            value={q.max_select ?? (q.options || []).length}
                            onChange={(e) => updateQuestion(idx, { max_select: Number(e.target.value) || 1 })}
                            className="w-14 px-2 py-1 rounded bg-black/30 border border-white/15 text-xs"
                          />
                        </label>
                      </>
                    )}
                  </div>
                </div>
              )}

              {q.type === 'scale' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-white/60 mb-1">Range</label>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => updateQuestion(idx, { min: 1, max: 5 })}
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          q.max === 5 ? 'bg-torii text-white' : 'bg-white/10 text-white/70'
                        }`}
                      >
                        1 - 5
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQuestion(idx, { min: 1, max: 10 })}
                        className={`px-2.5 py-1 rounded text-xs font-semibold ${
                          q.max === 10 ? 'bg-torii text-white' : 'bg-white/10 text-white/70'
                        }`}
                      >
                        1 - 10
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-white/60 mb-1">Min Label</label>
                    <input
                      type="text"
                      value={q.min_label || ''}
                      onChange={(e) => updateQuestion(idx, { min_label: e.target.value })}
                      className="w-full px-2.5 py-1 rounded bg-black/30 border border-white/15 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-white/60 mb-1">Max Label</label>
                    <input
                      type="text"
                      value={q.max_label || ''}
                      onChange={(e) => updateQuestion(idx, { max_label: e.target.value })}
                      className="w-full px-2.5 py-1 rounded bg-black/30 border border-white/15 text-xs"
                    />
                  </div>
                </div>
              )}

              {q.type === 'yes_no' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-white/60 mb-1">Yes Label</label>
                    <input
                      type="text"
                      value={q.yes_label || 'Yes'}
                      onChange={(e) => updateQuestion(idx, { yes_label: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded bg-black/30 border border-white/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/60 mb-1">No Label</label>
                    <input
                      type="text"
                      value={q.no_label || 'No'}
                      onChange={(e) => updateQuestion(idx, { no_label: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded bg-black/30 border border-white/15 text-sm"
                    />
                  </div>
                </div>
              )}

              {q.type === 'text' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-white/60 mb-1">Placeholder</label>
                    <input
                      type="text"
                      value={q.placeholder || ''}
                      onChange={(e) => updateQuestion(idx, { placeholder: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded bg-black/30 border border-white/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/60 mb-1">Max Chars (20-1000)</label>
                    <input
                      type="number"
                      min={20}
                      max={1000}
                      value={q.max_length || 400}
                      onChange={(e) => updateQuestion(idx, { max_length: Number(e.target.value) || 400 })}
                      className="w-full px-2.5 py-1.5 rounded bg-black/30 border border-white/15 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => setMode('list')}
            className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-torii hover:bg-torii/90 text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Poll'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/60">
          Create server-driven in-game surveys with Torii Points rewards. Players see active polls automatically without needing a client update.
        </p>
        <button
          onClick={() => openNew()}
          className="px-4 py-2 rounded-lg bg-torii hover:bg-torii/90 text-white text-sm font-semibold"
        >
          + New Poll
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : polls.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 p-8 text-center space-y-4">
          <div className="text-white/60">No polls created yet. Start from a template or create a custom poll:</div>
          <div className="flex flex-wrap justify-center gap-2">
            {PRESETS.map((pr) => (
              <button
                key={pr.name}
                onClick={() => openNew(pr.payload)}
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-torii/20 hover:text-torii text-sm font-medium transition-colors"
              >
                {pr.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {polls.map((poll) => (
            <div
              key={poll.id}
              className="rounded-xl border border-white/10 bg-white/5 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      poll.is_active
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-white/10 text-white/50 border border-white/10'
                    }`}
                  >
                    {poll.is_active ? 'Active' : 'Paused'}
                  </span>
                  <span className="font-bold text-base truncate">{poll.title}</span>
                  {poll.reward_points > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold">
                      +{poll.reward_points} pts
                    </span>
                  )}
                  {(poll.min_online_hours ?? 0) > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-500/30 text-xs font-semibold">
                      {`>= ${formatHoursDuration(poll.min_online_hours)} ${
                        poll.min_online_mode === 'gameplay'
                          ? 'gameplay'
                          : poll.min_online_mode === 'online_only'
                            ? 'online'
                            : 'active online'
                      }`}
                    </span>
                  )}
                  {poll.min_playcount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-xs font-medium">
                      {`>= ${poll.min_playcount} plays`}
                    </span>
                  )}
                </div>
                {poll.subtitle && <p className="text-xs text-white/60 truncate">{poll.subtitle}</p>}
                <div className="text-xs text-white/50 flex flex-wrap gap-3 pt-1">
                  <span>{poll.questions.length} question(s)</span>
                  <span>~{poll.estimated_seconds}s</span>
                  <span>
                    <strong className="text-white/80">{poll.response_count}</strong> responses
                  </span>
                  <span>{poll.total_points_awarded.toLocaleString()} pts paid</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => openResults(poll.id)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-xs font-semibold"
                >
                  Results
                </button>
                <button
                  onClick={() => openEdit(poll)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleToggle(poll)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium"
                >
                  {poll.is_active ? 'Pause' : 'Activate'}
                </button>
                <button
                  onClick={() => handleDelete(poll)}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-medium"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminPolls;
