// pages/api/analyze.js

import fs from 'fs';
import path from 'path';
import { analyzeLinguistics, shortSummaryFromText } from '../../lib/linguisticAnalyzer';

const TAVILY_API_BASE = process.env.TAVILY_API_BASE || 'https://api.tavily.com/v1';

function clamp(n, a = 0, b = 100) { return Math.max(a, Math.min(b, Math.round(n))); }

async function fetchArticleText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'VeriFact/1.0 (+mailto:you@domain)' } });
  const html = await res.text();
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.slice(0, 15000);
}

async function tavilySearch(query, apiKey, limit = 5) {
  const res = await fetch(`${TAVILY_API_BASE}/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ query, limit }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Tavily search failed: ${res.status} ${txt}`);
  }
  const data = await res.json();
  return data;
}

async function callOpenAI(apiKey, systemPrompt, userContent) {
  const payload = {
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent }
    ],
    max_tokens: 800,
    temperature: 0.0
  };
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`OpenAI error: ${res.status} ${txt}`);
  }
  const j = await res.json();
  return j.choices?.[0]?.message?.content;
}

async function callGoogleGemini(apiKey, systemPrompt, userContent) {
  const model = process.env.GOOGLE_MODEL || 'gemini-1.5-flash';
  const endpoint = `https://generativeai.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const payload = {
    contents: [
      {
        parts: [
          { text: `${systemPrompt}\n\nUSER_CONTENT:\n${userContent}` }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 1000,
      responseMimeType: "application/json"
    }
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Google Gemini API error: ${res.status} ${txt}`);
  }

  const j = await res.json();
  return j?.candidates?.[0]?.content?.parts?.[0]?.text;
}

function loadSources() {
  try {
    const p = path.join(process.cwd(), 'lib', 'sources.json');
    const s = fs.readFileSync(p, 'utf8');
    return JSON.parse(s);
  } catch (e) {
    return { credible: [], satire: [], questionable: [] };
  }
}

function domainFromUrl(u) {
  try { const hostname = new URL(u).hostname; return hostname.replace(/^www\./, ''); } catch (e) { return null }
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { url, text } = req.body;
    if (!url && !text) return res.status(400).json({ error: 'Provide url or text' });

    const tavilyKey = process.env.TAVILY_API_KEY;
    // Not fatal: we support a lightweight offline mode if Tavily isn't configured

    const articleText = url ? await fetchArticleText(url) : (typeof text === 'string' ? text.slice(0, 15000) : String(text).slice(0, 15000));

    const claims = articleText.split('.').slice(0, 3).map(s => s.trim()).filter(Boolean);
    const searchQueries = claims.length ? claims : [articleText.slice(0, 200)];

    // Run Tavily if available, otherwise leave searchResults empty for LLM to note lack of corroboration
    let searchResults = [];
    if (tavilyKey) {
      const tavilyPromises = searchQueries.map(q => tavilySearch(q, tavilyKey, 5));
      const tavilyResultsArray = await Promise.allSettled(tavilyPromises);
      searchResults = tavilyResultsArray.map((r, i) => {
        if (r.status === 'fulfilled') return { query: searchQueries[i], results: r.value.results || r.value };
        return { query: searchQueries[i], error: String(r.reason) };
      });
    }

    const sources = loadSources();
    const domain = url ? domainFromUrl(url) : null;
    let domainScore = 0;
    let domainLabel = 'unknown';
    if (domain) {
      if (sources.credible.includes(domain)) { domainScore = 30; domainLabel = 'credible'; }
      else if (sources.satire.includes(domain)) { domainScore = -40; domainLabel = 'satire'; }
      else if (sources.questionable.includes(domain)) { domainScore = -20; domainLabel = 'questionable'; }
      else { domainScore = 0; domainLabel = 'unknown'; }
    }

    // lightweight linguistic analysis
    const ling = analyzeLinguistics(articleText);

    // corroboration: check if searchResults contain any credible hostnames
    let corroborationScore = 0;
    try {
      const foundHosts = new Set();
      for (const r of searchResults) {
        if (r.results && Array.isArray(r.results)) {
          for (const it of r.results) {
            try { const h = new URL(it.url || it.link || '').hostname.replace(/^www\./, ''); if (h) foundHosts.add(h); } catch (e) { }
          }
        }
      }
      for (const h of foundHosts) {
        if (sources.credible.includes(h)) corroborationScore += 15;
        if (sources.satire.includes(h)) corroborationScore -= 25;
        if (sources.questionable.includes(h)) corroborationScore -= 10;
      }
      // cap
      corroborationScore = Math.max(-40, Math.min(40, corroborationScore));
    } catch (e) { corroborationScore = 0 }

    // Aggregate heuristic score (0-100)
    // start from 50, add domain, add corroboration, subtract penalties from clickbait/emotional
    const base = 50;
    const clickPenalty = Math.round(ling.metrics.clickbaitScore * 30);
    const emoPenalty = Math.round(ling.metrics.emotionalScore * 20);

    let heuristicScore = clamp(base + domainScore + corroborationScore - clickPenalty - emoPenalty, 0, 100);

    // Compose a fallback JSON if no LLM keys provided
    const fallbackReport = {
      credibility_score: heuristicScore,
      summary: shortSummaryFromText(articleText).join(' '),
      linguistic_analysis: {
        clickbait_level: ling.clickbait_level,
        emotional_bias: ling.emotional_bias,
        logical_fallacies_detected: ling.logical_fallacies_detected
      },
      flagged_reasons: `Domain: ${domain || 'unknown'} (${domainLabel}). Linguistic signals: ${ling.clickbait_level} clickbait, ${ling.emotional_bias} emotional bias.`,
      student_tip: domain ? `Check other reputable outlets (e.g., Reuters, AP) for corroboration and inspect author byline.` : 'Search for the claim on reputable news or fact-checking sites to verify.'
    };

    // If no LLM configured, return fallback
    const provider = process.env.LLM_PROVIDER || '';
    if (!provider || (provider === 'openai' && !process.env.OPENAI_API_KEY) || (provider === 'google' && !process.env.GEMINI_API_KEY)) {
      return res.status(200).json({ ok: true, report: fallbackReport, raw: null, searchResults });
    }

    // Compose LLM payload including searchResults and system prompt
    const systemPrompt = process.env.VERIFACT_SYSTEM_PROMPT || `You are an elite, highly objective Fact-Checking and AI Ethics Assistant designed for students. 
    Analyze the provided article text and cross-referenced search results.
    Your goal is to help a student understand if this news is reliable and WHY.
    Produce ONLY valid JSON that exactly matches the following schema:
    {
      "credibility_score": number (0-100),
      "summary": string (a concise, 2-3 sentence trustworthy overview of the main claims),
      "linguistic_analysis": {
        "clickbait_level": "Low" | "Medium" | "High",
        "emotional_bias": "Neutral" | "Slight" | "Heavy",
        "logical_fallacies_detected": [string]
      },
      "flagged_reasons": string (concise explanation of why this score was given, mention specific red flags),
      "student_tip": string (an actionable educational tip for the student to verify this further)
    }`;

    const userContent = [
      "ARTICLE_TEXT:",
      articleText,
      "",
      "SEARCH_RESULTS:",
      JSON.stringify(searchResults, null, 2),
      "",
      "INSTRUCTIONS:",
      "1. Summarize the main points concisely for a student.",
      "2. Evaluate credibility based on the article's text AND how well search results corroborate it.",
      "3. Identify linguistic patterns like clickbait or bias.",
      "4. Output ONLY the JSON."
    ].join('\n\n');

    let llmRawOutput;
    try {
      if (provider === 'openai') llmRawOutput = await callOpenAI(process.env.OPENAI_API_KEY, systemPrompt, userContent);
      else if (provider === 'google') llmRawOutput = await callGoogleGemini(process.env.GEMINI_API_KEY, systemPrompt, userContent);
      else throw new Error('Unsupported LLM_PROVIDER');
    } catch (e) {
      // LLM failed - return fallback
      return res.status(200).json({ ok: true, report: fallbackReport, raw: String(e), searchResults });
    }

    let parsed;
    try {
      parsed = JSON.parse(llmRawOutput);
    } catch (err) {
      const jsonMatch = llmRawOutput && llmRawOutput.match(/(\{[\s\S]*\})/);
      if (jsonMatch) parsed = JSON.parse(jsonMatch[1]);
      else return res.status(200).json({ ok: true, report: fallbackReport, raw: llmRawOutput, searchResults });
    }

    // Ensure summary is a string for the new UI
    if (Array.isArray(parsed.summary)) parsed.summary = parsed.summary.join(' ');

    return res.status(200).json({ ok: true, report: parsed, raw: llmRawOutput, searchResults });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: String(err) });
  }
}
