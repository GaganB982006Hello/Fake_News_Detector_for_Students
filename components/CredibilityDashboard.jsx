'use client';
import { useState } from 'react';
import FactCheckingChecklist from './FactCheckingChecklist';

export default function CredibilityDashboard() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  function guessIsUrl(value) {
    try {
      const u = new URL(value);
      return !!u.hostname;
    } catch (e) {
      return false;
    }
  }

  async function handleSubmit(e) {
    e?.preventDefault();
    setError(null);
    setReport(null);
    setLoading(true);
    try {
      const payload = guessIsUrl(input) ? { url: input } : { text: input };
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j?.error || 'Analyze failed');
      setReport(j.report);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function scoreColor(score) {
    if (score >= 75) return 'text-emerald-600';
    if (score >= 45) return 'text-amber-600';
    return 'text-rose-600';
  }

  function progressColor(score) {
    if (score >= 75) return 'bg-emerald-500';
    if (score >= 45) return 'bg-amber-400';
    return 'bg-rose-500';
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <div className="text-center mb-12 animate-fade-in">
        <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-violet-600">
          VeriFact AI
        </h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto">
          Empowering students to navigate the digital world with confidence. Analyze articles, detect bias, and master fact-checking.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-8">
          <section className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 transition-all hover:shadow-2xl">
            <form onSubmit={handleSubmit}>
              <label className="block text-sm font-semibold text-slate-700 mb-3 ml-1">Paste article URL or full text</label>
              <textarea
                rows={6}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="https://example.com/news-article or 'Breaking news: Scientists discover...'"
                className="w-full border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50/50 rounded-2xl p-4 mb-6 transition-all bg-slate-50/50"
              />
              <div className="flex gap-4">
                <button
                  type="submit"
                  className="btn-primary flex-1 py-4 text-lg"
                  disabled={loading || !input.trim()}
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Analyzing Reliability...
                    </span>
                  ) : 'Verify Now'}
                </button>
                <button
                  type="button"
                  onClick={() => { setInput(''); setReport(null); setError(null); }}
                  className="px-6 py-4 border-2 border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition-colors"
                >
                  Clear
                </button>
              </div>
            </form>
          </section>

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl flex items-center gap-3 animate-fade-in">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          )}

          {report && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-100 overflow-hidden">
                <div className="flex flex-col md:flex-row items-center gap-10">
                  <div className="relative w-48 h-48 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-slate-100" />
                      <circle cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="12" fill="transparent"
                        strokeDasharray={552.92}
                        strokeDashoffset={552.92 * (1 - report.credibility_score / 100)}
                        className={`${scoreColor(report.credibility_score).replace('text-', 'stroke-')} transition-all duration-1000 ease-out`}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className={`text-5xl font-black ${scoreColor(report.credibility_score)}`}>{report.credibility_score}%</span>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Reliability</span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-6">
                    <div>
                      <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">Analysis Summary</h3>
                      <p className="text-lg text-slate-800 leading-relaxed font-medium italic">
                        "{report.summary}"
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <p className="text-xs font-bold text-slate-400 uppercase mb-1">Clickbait</p>
                        <p className="text-lg font-bold text-slate-800">{report.linguistic_analysis.clickbait_level}</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <p className="text-xs font-bold text-slate-400 uppercase mb-1">Emotional Bias</p>
                        <p className="text-lg font-bold text-slate-800">{report.linguistic_analysis.emotional_bias}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-indigo-600 rounded-3xl p-8 text-white shadow-lg shadow-indigo-200">
                  <h4 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Why it's flagged
                  </h4>
                  <p className="opacity-90 leading-relaxed">{report.flagged_reasons}</p>
                  <div className="mt-6 pt-6 border-t border-indigo-500/50">
                    <p className="text-xs font-bold uppercase tracking-widest opacity-60 mb-2">Fallacies Detected</p>
                    <div className="flex flex-wrap gap-2">
                      {report.linguistic_analysis.logical_fallacies_detected.length ? (
                        report.linguistic_analysis.logical_fallacies_detected.map(f => (
                          <span key={f} className="px-3 py-1 bg-white/10 rounded-full text-xs font-medium border border-white/20">{f}</span>
                        ))
                      ) : <span className="text-sm italic opacity-60">None detected</span>}
                    </div>
                  </div>
                </div>

                <div className="bg-emerald-600 rounded-3xl p-8 text-white shadow-lg shadow-emerald-200">
                  <h4 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Student Pro-Tip
                  </h4>
                  <p className="opacity-90 leading-relaxed text-lg italic">
                    {report.student_tip}
                  </p>
                  <div className="mt-6 p-4 bg-white/10 rounded-2xl border border-white/20">
                    <p className="text-sm">Never rely on just one source. Reliable news is usually covered by multiple independent outlets.</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-8 lg:sticky lg:top-8">
          <FactCheckingChecklist />

          <div className="p-8 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl text-white shadow-xl">
            <h4 className="font-bold text-xl mb-4">How we analyze</h4>
            <ul className="space-y-4 text-sm opacity-80">
              <li className="flex gap-3">
                <span className="text-indigo-400 font-bold">•</span>
                <span><strong>Source Credibility:</strong> Cross-referencing against trusted journalism databases.</span>
              </li>
              <li className="flex gap-3">
                <span className="text-indigo-400 font-bold">•</span>
                <span><strong>Linguistic Patterns:</strong> Detecting sensationalism, clickbait, and heavy emotional triggers.</span>
              </li>
              <li className="flex gap-3">
                <span className="text-indigo-400 font-bold">•</span>
                <span><strong>Global Corroboration:</strong> Searching for similar reports from reputable global outlets.</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
