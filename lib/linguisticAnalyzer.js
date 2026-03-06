function containsAny(text, list) {
  const t = text.toLowerCase();
  return list.some(w => t.includes(w));
}

export function analyzeLinguistics(text) {
  const clickbaitWords = ["shocking", "you won't believe", "unbelievable", "secret", "breaking", "wow", "shocker", "this will", "must see", "viral", "exclusive", "miracle", "magic", "instant", "guaranteed"];
  const emotionalWords = ["outrage", "heartbreaking", "devastating", "horrific", "disgusting", "amazing", "incredible", "hate", "love", "angry", "furious", "tearful", "scandalous", "monstrous", "brutal"];

  const sentences = text.split(/[\.\n\!\?]+/).map(s => s.trim()).filter(Boolean);
  const wordCount = text.split(/\s+/).length;

  // Clickbait heuristics
  const clickbaitCount = clickbaitWords.reduce((acc, w) => acc + (text.toLowerCase().includes(w) ? 1 : 0), 0);
  const exclamationCount = (text.match(/!/g) || []).length;
  const allCapsRatio = (text.match(/\b[A-Z]{2,}\b/g) || []).length / Math.max(1, wordCount);
  const clickbaitScore = Math.min(1, (clickbaitCount * 0.5) + (exclamationCount * 0.15) + (allCapsRatio * 1.5));

  // Emotional bias heuristics
  const emotionalCount = emotionalWords.reduce((acc, w) => acc + (text.toLowerCase().includes(w) ? 1 : 0), 0);
  const emotionalScore = Math.min(1, (emotionalCount / 3) + (exclamationCount * 0.05));

  // Simple fallacy detection: look for sweeping words and ad-hominem patterns
  const fallacies = [];
  if (/\b(always|never|everyone|nobody|all of them|everybody)\b/i.test(text)) fallacies.push('Hasty Generalization');
  if (/\b(liar|corrupt|idiot|clown|stupid|fake|shilling)\b/i.test(text)) fallacies.push('Ad Hominem');
  if (/because\s+\w+\s+therefore/i.test(text)) fallacies.push('Non Sequitur');
  if (/\b(if true then|prove that|studies show|everyone knows)\b/i.test(text)) fallacies.push('Unsupported Assertion');

  // Map scores to labels
  const clickbait_level = clickbaitScore > 0.6 ? 'High' : (clickbaitScore > 0.2 ? 'Medium' : 'Low');
  const emotional_bias = emotionalScore > 0.6 ? 'Heavy' : (emotionalScore > 0.2 ? 'Slight' : 'Neutral');

  return {
    clickbait_level,
    emotional_bias,
    logical_fallacies_detected: [...new Set(fallacies)],
    metrics: {
      clickbaitScore,
      emotionalScore
    }
  };
}

export function shortSummaryFromText(text) {
  const sentences = text.split(/[\.\n\!\?]+/).map(s => s.trim()).filter(s => s.length > 20);
  if (sentences.length === 0) return ["No significant text found to summarize."];
  // Pick sentences that look like conclusions or key statements if possible
  const summary = sentences.slice(0, 3);
  while (summary.length < 1) summary.push('Text too short for summary.');
  return summary;
}
