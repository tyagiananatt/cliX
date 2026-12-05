import { env } from '../../config/env.js';
import type {
  AiProvider,
  PlatformTarget,
  StoryboardScene,
  TranscriptSegment,
} from '../../types/models.js';

export interface LogicalClipSuggestion {
  startTime: number;
  endTime: number;
  duration: number;
  title: string;
  description: string;
  hook: string;
  reason: string;
  suggestedPlatform: PlatformTarget;
  category: string;
  engagementScore: number;
  transcriptExcerpt: string;
  isStitched?: boolean;
  segments?: Array<{
    startTime: number;
    endTime: number;
    role: 'hook' | 'body' | 'payoff';
    text: string;
  }>;
}

export interface GeneratedMetadata {
  title: string;
  description: string;
  hashtags: string[];
  keywords: string[];
  hook: string;
  cta: string;
}

type LLMProviderKind = 'gemini' | 'groq' | 'openai' | 'claude';

interface ProviderAttempt {
  provider: LLMProviderKind;
  apiKey: string;
  label: string;
}

function getProviderAttempts(requested: AiProvider): ProviderAttempt[] {
  const orderMap: Record<AiProvider, LLMProviderKind[]> = {
    gemini: ['gemini', 'groq', 'openai', 'claude'],
    openai: ['openai', 'gemini', 'groq', 'claude'],
    claude: ['claude', 'gemini', 'groq', 'openai'],
    auto: ['gemini', 'groq', 'openai', 'claude'],
  };

  const keysByProvider: Record<LLMProviderKind, string[]> = {
    gemini: env.geminiApiKeys,
    groq: env.groqApiKeys,
    openai: env.openaiApiKeys,
    claude: env.anthropicApiKeys,
  };

  const attempts: ProviderAttempt[] = [];
  for (const provider of orderMap[requested] || orderMap.auto) {
    const keys = keysByProvider[provider] || [];
    keys.forEach((apiKey, idx) => {
      attempts.push({
        provider,
        apiKey,
        label: `${provider}#${idx + 1}`,
      });
    });
  }
  return attempts;
}

async function callProviderWithKey(
  provider: LLMProviderKind,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4,
        },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  }

  if (provider === 'groq') {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        response_format: { type: 'json_object' },
        temperature: 0.4,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Groq API ${res.status}: ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content || '{}';
  }

  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        temperature: 0.4,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OpenAI API ${res.status}: ${errText.slice(0, 180)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content || '{}';
  }

  // Claude
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: 'user', content: `${userPrompt}\n\nRespond ONLY with valid JSON.` }],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Anthropic API ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    content?: Array<{ text?: string }>;
  };
  return data.content?.[0]?.text || '{}';
}

async function callJsonLLMWithFallback(
  requested: AiProvider,
  systemPrompt: string,
  userPrompt: string
): Promise<{ rawJson: string; usedProvider: string }> {
  const attempts = getProviderAttempts(requested);
  if (attempts.length === 0) {
    throw new Error(
      'No AI API keys configured. Add GEMINI_API_KEY or GROQ_API_KEY in .env.'
    );
  }

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      const rawJson = await callProviderWithKey(
        attempt.provider,
        attempt.apiKey,
        systemPrompt,
        userPrompt
      );
      JSON.parse(rawJson);
      return { rawJson, usedProvider: attempt.label };
    } catch (err) {
      const msg = (err as Error).message || 'Unknown error';
      console.warn(`[AI] ${attempt.label} failed, trying next key/provider:`, msg);
      errors.push(`${attempt.label}: ${msg}`);
    }
  }

  throw new Error(`All AI API keys failed — ${errors.join(' | ')}`);
}

/**
 * Snaps raw clip start/end times to natural speech pauses (transcript segments or silence boundaries)
 * so clips never cut mid-sentence or mid-thought.
 */
function snapToLogicalBoundaries(
  rawStart: number,
  rawEnd: number,
  transcript: TranscriptSegment[],
  silenceBoundaries: number[],
  videoDuration: number
): { startTime: number; endTime: number; excerpt: string } {
  let startTime = Math.max(0, rawStart);
  let endTime = Math.min(videoDuration, rawEnd);

  if (transcript.length > 0) {
    // Snap start to the start of the nearest transcript segment within 3s
    let bestStartSeg = transcript[0];
    let minStartDiff = Infinity;
    for (const seg of transcript) {
      const diff = Math.abs(seg.start - startTime);
      if (diff < minStartDiff) {
        minStartDiff = diff;
        bestStartSeg = seg;
      }
    }
    if (minStartDiff <= 3.5) {
      startTime = bestStartSeg.start;
    }

    // Snap end to the end of the nearest transcript segment within 4s
    let bestEndSeg = transcript[transcript.length - 1];
    let minEndDiff = Infinity;
    for (const seg of transcript) {
      const diff = Math.abs(seg.end - endTime);
      if (diff < minEndDiff) {
        minEndDiff = diff;
        bestEndSeg = seg;
      }
    }
    if (minEndDiff <= 4.5 && bestEndSeg.end > startTime + 5) {
      endTime = bestEndSeg.end;
    }
  } else if (silenceBoundaries.length > 0) {
    // Snap to FFmpeg-detected natural silence pauses
    const nearestStart = silenceBoundaries.reduce((prev, curr) =>
      Math.abs(curr - startTime) < Math.abs(prev - startTime) ? curr : prev
    );
    if (Math.abs(nearestStart - startTime) <= 3.0) {
      startTime = nearestStart;
    }

    const nearestEnd = silenceBoundaries.reduce((prev, curr) =>
      Math.abs(curr - endTime) < Math.abs(prev - endTime) ? curr : prev
    );
    if (Math.abs(nearestEnd - endTime) <= 3.5 && nearestEnd > startTime + 5) {
      endTime = nearestEnd;
    }
  }

  const excerpt = transcript
    .filter((s) => s.end > startTime && s.start < endTime)
    .map((s) => s.text)
    .join(' ')
    .trim();

  return {
    startTime: Number(startTime.toFixed(2)),
    endTime: Number(Math.max(startTime + 5, endTime).toFixed(2)),
    excerpt,
  };
}

function cleanCaptionText(text: string): string {
  return text
    .replace(/>>+/g, ' ')
    .replace(/\[(music|applause|cheering|laughter|inaudible)\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

type VideoGenre = 'podcast' | 'tutorial' | 'debate' | 'storytelling' | 'general';

function detectVideoType(transcript: TranscriptSegment[]): { genre: VideoGenre; label: string } {
  if (transcript.length === 0) {
    return { genre: 'general', label: 'General Long-Form Video' };
  }

  // Sample evenly across the whole video so intro/outro bias doesn't skew detection
  const sampleCount = Math.min(80, transcript.length);
  const step = Math.max(1, Math.floor(transcript.length / sampleCount));
  const sampled: string[] = [];
  for (let i = 0; i < transcript.length && sampled.length < sampleCount; i += step) {
    sampled.push(transcript[i].text);
  }
  const combined = sampled.join(' ').toLowerCase();
  const questionMarks = (combined.match(/\?/g) || []).length;

  const scores: Record<VideoGenre, number> = {
    podcast:
      questionMarks * 2 +
      ['podcast', 'episode', 'guest', 'tell me', 'what do you think', 'how did you', 'ask you', 'you said', 'welcome back', '>>']
        .filter((k) => combined.includes(k)).length * 4,
    tutorial:
      ['how to', 'step ', 'tutorial', 'install', 'setup', 'configure', 'example', 'let me show', 'click', 'command', 'guide']
        .filter((k) => combined.includes(k)).length * 4,
    debate:
      ['unpopular', 'wrong', 'truth', 'controversial', 'disagree', 'agree', 'problem with', 'myth', 'overrated', 'underrated', 'reality']
        .filter((k) => combined.includes(k)).length * 4,
    storytelling:
      ['when i', 'one day', 'suddenly', 'happened', 'journey', 'remember when', 'years ago', 'finally', 'story']
        .filter((k) => combined.includes(k)).length * 4,
    general: 2,
  };

  const best = (Object.entries(scores) as Array<[VideoGenre, number]>).sort((a, b) => b[1] - a[1])[0];
  const genre = best[1] >= 6 ? best[0] : 'general';

  const labels: Record<VideoGenre, string> = {
    podcast: 'Podcast / Interview (Q&A)',
    tutorial: 'Tutorial / Educational',
    debate: 'Commentary / Debate / Hot Takes',
    storytelling: 'Storytelling / Vlog / Narrative',
    general: 'General Long-Form Video',
  };

  return { genre, label: labels[genre] };
}

function computeTargetClipCount(videoDuration: number): number {
  const safeDur = Math.max(60, videoDuration || 60);
  // ~4 clips for <5m, 5-6 clips for 5-15m, up to 8 clips for 25m+
  return Math.min(8, Math.max(4, Math.floor(safeDur / 180) + 3));
}

function buildFullVideoTranscriptForLLM(
  transcript: TranscriptSegment[],
  maxChars = 28000,
  excludeRanges: Array<{ startTime: number; endTime: number }> = []
): string {
  const filtered =
    excludeRanges.length > 0
      ? transcript.filter(
          (s) =>
            !excludeRanges.some(
              (ex) => s.end > ex.startTime + 2 && s.start < ex.endTime - 2
            )
        )
      : transcript;

  const source = filtered.length >= 4 ? filtered : transcript;
  const formatted = source.map((s) => `[${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s] ${s.text}`);
  const full = formatted.join('\n');
  if (full.length <= maxChars) return full;

  // Divide into 6 equal timeline chapters so the LLM sees beginning, middle, and end
  const bucketCount = 6;
  const bucketSize = Math.ceil(formatted.length / bucketCount);
  const perBucketBudget = Math.floor(maxChars / bucketCount);
  const chunks: string[] = [];

  for (let b = 0; b < bucketCount; b++) {
    const startIdx = b * bucketSize;
    if (startIdx >= source.length) break;
    const endIdx = Math.min(source.length, startIdx + bucketSize);
    const chapterStart = source[startIdx].start.toFixed(0);
    const chapterEnd = source[endIdx - 1].end.toFixed(0);
    let block = `--- [Chapter ${b + 1}: ${chapterStart}s - ${chapterEnd}s] ---\n`;
    for (let i = startIdx; i < endIdx; i++) {
      if (block.length + formatted[i].length + 1 > perBucketBudget) break;
      block += formatted[i] + '\n';
    }
    chunks.push(block);
  }

  return chunks.join('\n');
}

function hasSilenceNear(time: number, silenceBoundaries: number[], toleranceSec = 1.6): boolean {
  return silenceBoundaries.some((b) => Math.abs(b - time) <= toleranceSec);
}

function isHangingEnding(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/[,;:\-–—]$/.test(trimmed)) return true;
  const lastWord = trimmed.toLowerCase().replace(/[^a-z']/g, ' ').trim().split(/\s+/).pop() || '';
  const hangingWords = new Set([
    'and', 'but', 'or', 'so', 'because', 'that', 'which', 'who', 'the', 'a', 'an',
    'to', 'of', 'in', 'on', 'for', 'with', 'if', 'when', 'while', 'as', 'at', 'from',
    'is', 'are', 'was', 'were', 'be', 'have', 'has', 'had', 'will', 'would', 'can', 'could',
  ]);
  return hangingWords.has(lastWord);
}

function isCompleteEnding(seg: TranscriptSegment, silenceBoundaries: number[]): boolean {
  const txt = seg.text.trim();
  if (/[.!?।]$/.test(txt)) return true;
  return hasSilenceNear(seg.end, silenceBoundaries, 1.5) && !isHangingEnding(txt);
}

function overlapsExcluded(
  start: number,
  end: number,
  excludeRanges: Array<{ startTime: number; endTime: number }>
): boolean {
  return excludeRanges.some((ex) => {
    const overlap = Math.min(end, ex.endTime) - Math.max(start, ex.startTime);
    const minLen = Math.max(1, Math.min(end - start, ex.endTime - ex.startTime));
    return overlap > 8 || overlap / minLen > 0.35;
  });
}

function heuristicLogicalClips(
  transcript: TranscriptSegment[],
  silenceBoundaries: number[],
  sceneBoundaries: number[],
  videoDuration: number,
  targetDuration: number,
  excludeRanges: Array<{ startTime: number; endTime: number }> = []
): LogicalClipSuggestion[] {
  const safeDuration = Math.max(15, videoDuration || 45);
  const maxClips = computeTargetClipCount(safeDuration);
  const minGap = Math.max(20, Math.min(90, Math.floor(safeDuration / (maxClips * 2.5))));
  const minDur = Math.max(12, targetDuration * 0.65);
  const maxDur = Math.min(90, Math.max(targetDuration * 1.75, targetDuration + 20));
  const { genre, label: genreLabel } = detectVideoType(transcript);
  const suggestions: LogicalClipSuggestion[] = [];

  if (transcript.length > 0) {
    // Build ALL candidate complete-thought windows across the entire video
    const candidates: Array<{
      group: TranscriptSegment[];
      start: number;
      end: number;
      dur: number;
      score: number;
      reasons: string[];
    }> = [];

    const hookTriggers = [
      'why', 'how', 'secret', 'mistake', 'never', 'always', 'truth', 'stop', 'start',
      'best', 'worst', 'imagine', 'actually', 'nobody', 'everyone', 'story', 'reason',
      'remember', 'changed', 'first', 'one person', 'what if', 'believe', 'problem',
      'money', 'controversial', 'unpopular', 'reality', 'biggest', 'failed', 'future',
    ];
    const podcastQuestionTriggers = [
      'what do you', 'why do', 'how did', 'tell me', 'do you think', 'what is your',
      "what's your", 'how do you', 'would you', 'have you ever', '>>',
    ];
    const reactionTriggers = ['[applause]', '[cheering]', '[laughter]', '!'];
    const platforms: PlatformTarget[] = ['youtube_shorts', 'instagram_reels', 'tiktok', 'facebook_reels'];

    for (let i = 0; i < transcript.length; i++) {
      const prevText = i > 0 ? transcript[i - 1].text.trim() : '.';
      const curStart = transcript[i].start;
      const startsOnSentence = i === 0 || /[.!?।]$/.test(prevText);
      const startsOnPause = i === 0 || hasSilenceNear(curStart, silenceBoundaries, 1.5);
      const startsOnMidClause = /^(and|but|so|because|which|or)\b/i.test(transcript[i].text.trim());
      const startsClean = (startsOnSentence || startsOnPause) && !startsOnMidClause;
      if (!startsClean && i % 2 !== 0) continue;

      const group: TranscriptSegment[] = [];
      for (let j = i; j < transcript.length; j++) {
        group.push(transcript[j]);
        const start = group[0].start;
        const end = group[group.length - 1].end;
        const dur = end - start;

        if (dur > maxDur) break;

        const completeEnd = isCompleteEnding(transcript[j], silenceBoundaries);
        const hanging = isHangingEnding(transcript[j].text);
        const canFinish =
          dur >= minDur &&
          (completeEnd || (dur >= targetDuration * 1.35 && !hanging));

        if (canFinish) {
          const rawText = group.map((g) => g.text).join(' ');
          const cleanText = cleanCaptionText(rawText);
          if (cleanText.split(/\s+/).length < 14) continue;

          const firstLine = cleanCaptionText(group[0].text).toLowerCase();
          const fullLower = rawText.toLowerCase();

          let score = 64;
          const reasons: string[] = [`Video type: ${genreLabel}`];

          // 1. Format-aware opener scoring (must start right at the hook/question, not 10s before it)
          const hasQuestionOpener =
            firstLine.includes('?') || podcastQuestionTriggers.some((q) => firstLine.includes(q));
          if (genre === 'podcast' && hasQuestionOpener && group.length >= 3) {
            score += 15;
            reasons.push('Starts with a podcast question / hot-topic setup followed by full answer');
          } else if (genre === 'tutorial' && /(how to|step|mistake|fix|secret|first)/i.test(firstLine)) {
            score += 12;
            reasons.push('Opens with clear problem/solution promise');
          } else if (genre === 'debate' && /(wrong|truth|unpopular|nobody|actually|never|stop)/i.test(firstLine)) {
            score += 12;
            reasons.push('Opens with strong opinion / hot take');
          } else if (genre === 'storytelling' && /(when i|remember|happened|suddenly|story|changed)/i.test(firstLine)) {
            score += 12;
            reasons.push('Opens on narrative hook / turning point');
          }

          // 2. General hook strength in first 3 seconds
          const hookHits = hookTriggers.filter((kw) => firstLine.includes(kw)).length;
          if (hookHits > 0 || firstLine.includes('?')) {
            score += Math.min(12, hookHits * 4 + (firstLine.includes('?') ? 5 : 0));
            reasons.push('Strong curiosity/hook opener in first 3s');
          }

          // 3. Audience energy / reaction signals
          const reactionHits = reactionTriggers.filter((r) => fullLower.includes(r)).length;
          if (reactionHits > 0) {
            score += Math.min(10, reactionHits * 4);
            reasons.push('High audience energy / reaction moment');
          }

          // 4. Body engagement & hot-topic density
          const bodyHits = hookTriggers.filter((kw) => fullLower.includes(kw)).length;
          score += Math.min(8, bodyHits * 2);

          // 5. Clean sentence/pause start & complete thought end
          if (startsClean && completeEnd) {
            score += 8;
            reasons.push('Complete self-contained thought snapped to natural pause');
          } else if (hanging) {
            score -= 10;
          }

          // 6. Duration fit bonus
          const durDiff = Math.abs(dur - targetDuration);
          if (durDiff <= targetDuration * 0.25) {
            score += 4;
          }

          if (overlapsExcluded(start, end, excludeRanges)) {
            score -= 40;
          }

          candidates.push({
            group: [...group],
            start,
            end,
            dur,
            score: Math.max(30, Math.min(98, score)),
            reasons,
          });
        }
      }
    }

    const isSpacedFromChosen = (
      cand: (typeof candidates)[number],
      chosenList: typeof candidates,
      gapSec: number
    ) =>
      chosenList.every(
        (c) => cand.end + gapSec <= c.start || cand.start >= c.end + gapSec
      );

    const chosen: typeof candidates = [];

    // Pass 1: Chapter-bucket diversity across the entire video timeline
    const bucketDur = safeDuration / maxClips;
    for (let b = 0; b < maxClips; b++) {
      const bStart = b * bucketDur;
      const bEnd = (b + 1) * bucketDur;
      const bucketCandidates = candidates
        .filter((cand) => {
          const mid = (cand.start + cand.end) / 2;
          return mid >= bStart && mid < bEnd && isSpacedFromChosen(cand, chosen, minGap);
        })
        .sort((a, bCand) => bCand.score - a.score);

      if (bucketCandidates.length > 0) {
        chosen.push(bucketCandidates[0]);
      }
    }

    // Pass 2: Fill any remaining slots with highest-scoring well-spaced clips
    if (chosen.length < maxClips) {
      const sorted = [...candidates].sort((a, b) => b.score - a.score);
      for (const cand of sorted) {
        if (chosen.length >= maxClips) break;
        if (isSpacedFromChosen(cand, chosen, minGap)) {
          chosen.push(cand);
        }
      }
    }

    // Order by highest viral/engagement score so #1 is the strongest clip
    chosen.sort((a, b) => b.score - a.score);

    chosen.forEach((cand, idx) => {
      const rawText = cand.group.map((g) => g.text).join(' ');
      const cleanText = cleanCaptionText(rawText);
      const cleanHook = cleanCaptionText(cand.group[0].text).slice(0, 95);
      const titleWords = cleanHook.split(/\s+/).slice(0, 7).join(' ').replace(/[.,!?]+$/, '');

      suggestions.push({
        startTime: Number(cand.start.toFixed(2)),
        endTime: Number(cand.end.toFixed(2)),
        duration: Number(cand.dur.toFixed(2)),
        title: titleWords || `High-Retention Moment #${idx + 1}`,
        description: cleanText.slice(0, 150) + (cleanText.length > 150 ? '...' : ''),
        hook: cleanHook || 'Wait for this key moment...',
        reason:
          cand.reasons.join(' • ') ||
          'Complete self-contained narrative arc aligned to natural speech pauses.',
        suggestedPlatform: platforms[idx % platforms.length],
        category: genre === 'podcast' ? 'Podcast Highlight' : idx % 2 === 0 ? 'Storytelling & Hooks' : 'High-Retention Insights',
        engagementScore: cand.score,
        transcriptExcerpt: cleanText,
      });
    });
  }

  // Fallback if transcript was empty: spread segments evenly across the full video using silence + scene boundaries
  if (suggestions.length === 0) {
    const boundaries = Array.from(
      new Set([0, ...silenceBoundaries, ...sceneBoundaries, safeDuration])
    ).sort((a, b) => a - b);

    const fallbackCount = Math.min(5, maxClips);
    const step = safeDuration / fallbackCount;
    for (let idx = 0; idx < fallbackCount; idx++) {
      const anchor = idx * step;
      const startSnap =
        boundaries.find((b) => b >= anchor && b <= anchor + Math.max(10, step * 0.35)) ?? anchor;
      const idealEnd = Math.min(safeDuration, startSnap + targetDuration);
      const snappedEnd =
        boundaries.find((b) => b >= startSnap + targetDuration * 0.7 && b <= startSnap + targetDuration * 1.25) ||
        idealEnd;
      const dur = Number((snappedEnd - startSnap).toFixed(2));
      if (dur >= 8) {
        suggestions.push({
          startTime: Number(startSnap.toFixed(2)),
          endTime: Number(snappedEnd.toFixed(2)),
          duration: dur,
          title: `Logical Segment ${idx + 1} (${Math.round(startSnap)}s–${Math.round(snappedEnd)}s)`,
          description: 'Self-contained segment aligned to detected audio pause and visual scene transition.',
          hook: 'Wait until you see what happens in this part...',
          reason: 'Spread across video chapters and aligned to FFmpeg silence/scene boundaries.',
          suggestedPlatform: idx % 2 === 0 ? 'youtube_shorts' : 'instagram_reels',
          category: 'Highlights',
          engagementScore: 78 - idx * 3,
          transcriptExcerpt: '',
        });
      }
    }
  }

  return suggestions;
}

export async function generateLogicalClips(params: {
  provider: AiProvider;
  transcript: TranscriptSegment[];
  silenceBoundaries: number[];
  sceneBoundaries: number[];
  videoDuration: number;
  targetDuration: number;
  language: 'en' | 'hi';
  storyStitch?: boolean;
  excludeRanges?: Array<{ startTime: number; endTime: number }>;
}): Promise<{ clips: LogicalClipSuggestion[]; usedProvider: string }> {
  if (params.transcript.length === 0) {
    throw new Error(
      'No transcript available for AI clip analysis. Ensure the video has captions or enable Faster-Whisper / OpenAI Whisper.'
    );
  }

  const { genre, label: genreLabel } = detectVideoType(params.transcript);
  const targetClipCount = computeTargetClipCount(params.videoDuration);
  const minGap = Math.max(20, Math.min(90, Math.floor(params.videoDuration / (targetClipCount * 2.5))));
  const excludeRanges = params.excludeRanges || [];

  const sampledTranscript = buildFullVideoTranscriptForLLM(
    params.transcript,
    28000,
    excludeRanges
  );

  const genreGuidance: Record<VideoGenre, string> = {
    podcast:
      'This is a PODCAST / INTERVIEW. Start each clip right at a compelling host question or hot-topic setup and include the guest’s complete, punchy answer/payoff so viewers stay to watch the full clip.',
    tutorial:
      'This is a TUTORIAL / EDUCATIONAL video. Start each clip with a clear problem, mistake, or bold promise, then deliver the complete actionable steps.',
    debate:
      'This is a COMMENTARY / DEBATE video. Start each clip with a bold or controversial claim, then include the supporting reasoning and mic-drop conclusion.',
    storytelling:
      'This is a STORYTELLING / NARRATIVE video. Start each clip at a high-curiosity turning point and include the climax and takeaway.',
    general:
      'Start each clip with a strong curiosity hook or high-energy moment and end on a complete, satisfying thought.',
  };

  const excludeNote =
    excludeRanges.length > 0
      ? `\n- RE-ANALYZE MODE: Avoid these previously selected time ranges and pick fresh, distinct moments instead: ${excludeRanges
          .map((r) => `[${r.startTime.toFixed(0)}s-${r.endTime.toFixed(0)}s]`)
          .join(', ')}.`
      : '';

  const systemPrompt = `You are an expert viral short-form video editor.
Step 1: Confirm the video format/genre (detected: ${genreLabel}) and identify the most viral, hot-topic, high-retention moments across the ENTIRE video.
Step 2: Select ${Math.max(3, targetClipCount - 1)} to ${targetClipCount} LOGICAL, SELF-CONTAINED clips.

CRITICAL RULES:
- ${genreGuidance[genre]}
- SPREAD CLIPS ACROSS THE FULL TIMELINE: Pick clips from different chapters/parts of the video (beginning, middle, late-middle, end). NEVER pick back-to-back or adjacent clips from the same section—keep at least ~${minGap}s between clips.${excludeNote}
- Never pick random timestamps or cut mid-sentence. Extend the end time if needed so the speaker finishes their complete thought.
- Target clip duration is around ${params.targetDuration} seconds (allow ${Math.round(params.targetDuration * 0.65)}s to ${Math.round(params.targetDuration * 1.75)}s to finish a complete thought).
- Language: ${params.language === 'hi' ? 'Hindi / Hinglish' : 'English'}.
- Return JSON: { "clips": [ { "startTime": number, "endTime": number, "title": string, "description": string, "hook": string, "reason": string, "suggestedPlatform": "youtube_shorts"|"instagram_reels"|"tiktok"|"facebook_reels", "category": string, "engagementScore": number } ] }`;

  const { rawJson, usedProvider } = await callJsonLLMWithFallback(
    params.provider,
    systemPrompt,
    `Video duration: ${params.videoDuration.toFixed(1)}s\nDetected format: ${genreLabel}\nSilence pauses at (sec): ${params.silenceBoundaries.slice(0, 40).join(', ')}\n\nTranscript (sampled across all chapters):\n${sampledTranscript}`
  );

  const parsed = JSON.parse(rawJson) as { clips?: Array<Partial<LogicalClipSuggestion>> };
  if (!Array.isArray(parsed.clips) || parsed.clips.length === 0) {
    throw new Error(`AI provider (${usedProvider}) returned no valid clips.`);
  }

  const allSnapped: LogicalClipSuggestion[] = parsed.clips.map((c, idx) => {
    const bound = snapToLogicalBoundaries(
      Number(c.startTime || 0),
      Number(c.endTime || params.targetDuration),
      params.transcript,
      params.silenceBoundaries,
      params.videoDuration
    );
    return {
      startTime: bound.startTime,
      endTime: bound.endTime,
      duration: Number((bound.endTime - bound.startTime).toFixed(2)),
      title: c.title || `AI Logical Clip #${idx + 1}`,
      description: c.description || bound.excerpt.slice(0, 140),
      hook: c.hook || 'Watch this key insight...',
      reason: c.reason || 'Complete self-contained thought identified by AI.',
      suggestedPlatform: c.suggestedPlatform || 'youtube_shorts',
      category: c.category || 'Creator Insights',
      engagementScore: Math.min(98, Math.max(60, Number(c.engagementScore || 84))),
      transcriptExcerpt: bound.excerpt,
    };
  });

  const freshOnly =
    excludeRanges.length > 0
      ? allSnapped.filter(
          (clip) => !overlapsExcluded(clip.startTime, clip.endTime, excludeRanges)
        )
      : allSnapped;

  const pool = freshOnly.length > 0 ? freshOnly : allSnapped;
  const spaced: LogicalClipSuggestion[] = [];
  for (const clip of pool) {
    const tooClose = spaced.some(
      (existing) => !(clip.endTime + minGap <= existing.startTime || clip.startTime >= existing.endTime + minGap)
    );
    if (!tooClose) spaced.push(clip);
  }

  return {
    clips: spaced.length >= 2 ? spaced : pool,
    usedProvider,
  };
}

export async function generateScriptAndStoryboard(params: {
  provider: AiProvider;
  prompt: string;
  durationSec: number;
  language: 'en' | 'hi';
}): Promise<{ script: string; scenes: StoryboardScene[]; usedProvider: string }> {
  try {
    const systemPrompt = `You are a short-video scriptwriter and storyboard director.
Create a ${params.durationSec}-second vertical short video script and 4-6 scene storyboard.
Return JSON: { "script": string, "scenes": [ { "order": number, "duration": number, "narration": string, "visualPrompt": string, "captionText": string, "bgColor": "#hex" } ] }`;

    const { rawJson: raw, usedProvider } = await callJsonLLMWithFallback(
      params.provider,
      systemPrompt,
      `User prompt: ${params.prompt}\nLanguage: ${params.language}`
    );
    const parsed = JSON.parse(raw) as {
      script?: string;
      scenes?: Array<Partial<StoryboardScene>>;
    };

    if (Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
      const scenes: StoryboardScene[] = parsed.scenes.map((s, idx) => ({
        id: `scene-${idx + 1}`,
        order: idx + 1,
        duration: Number(s.duration || Math.max(4, Math.round(params.durationSec / parsed.scenes!.length))),
        narration: s.narration || '',
        visualPrompt: s.visualPrompt || '',
        captionText: s.captionText || s.narration || '',
        mediaType: 'color',
        bgColor: s.bgColor || ['#18122B', '#0F172A', '#1E1B4B', '#31102F'][idx % 4],
      }));
      return { script: parsed.script || scenes.map((s) => s.narration).join(' '), scenes, usedProvider };
    }
  } catch (err) {
    console.warn('[AI] Storyboard generation fallback:', (err as Error).message);
  }

  // Deterministic smart template fallback
  const sceneDur = Math.max(4, Math.round(params.durationSec / 4));
  const topic = params.prompt.slice(0, 70);
  const scenes: StoryboardScene[] = [
    {
      id: 'scene-1',
      order: 1,
      duration: sceneDur,
      narration: `Stop scrolling. Here is the truth about ${topic}.`,
      visualPrompt: 'Bold dark kinetic opener with dramatic lighting',
      captionText: 'STOP SCROLLING. HERE IS THE TRUTH.',
      mediaType: 'color',
      bgColor: '#17112b',
    },
    {
      id: 'scene-2',
      order: 2,
      duration: sceneDur,
      narration: 'Most people quit right before momentum compounds. Small daily reps beat occasional intensity.',
      visualPrompt: 'Minimalist progress graph rising steadily',
      captionText: 'SMALL DAILY REPS BEAT INTENSITY',
      mediaType: 'color',
      bgColor: '#0e2235',
    },
    {
      id: 'scene-3',
      order: 3,
      duration: sceneDur,
      narration: 'Focus on showing up for 15 minutes every single day, even when motivation is zero.',
      visualPrompt: 'High-contrast focus timer and workspace aesthetic',
      captionText: 'SHOW UP EVEN AT ZERO MOTIVATION',
      mediaType: 'color',
      bgColor: '#251230',
    },
    {
      id: 'scene-4',
      order: 4,
      duration: sceneDur,
      narration: 'Save this reminder and start your streak today.',
      visualPrompt: 'Clean call-to-action end card',
      captionText: 'SAVE THIS & START TODAY',
      mediaType: 'color',
      bgColor: '#122620',
    },
  ];

  return {
    script: scenes.map((s) => s.narration).join('\n\n'),
    scenes,
    usedProvider: 'local-storyboard-engine',
  };
}

export async function generateClipMetadata(params: {
  provider: AiProvider;
  title: string;
  transcriptExcerpt: string;
  platform: PlatformTarget;
}): Promise<{ metadata: GeneratedMetadata; usedProvider: string }> {
  try {
    const systemPrompt = `You are a YouTube Shorts & viral social media SEO strategist.
Generate high-CTR, search-first metadata for ${params.platform}:
1. "title": Punchy, curiosity-driven, searchable title under 90 characters (include #Shorts at the end if space allows).
2. "description": Start with a 1-2 line search-optimized hook + clear summary packed with high-intent search keywords people actually type on YouTube Search, followed by a CTA and 8-12 trending + niche hashtags (always include #Shorts #Viral #Trending).
3. "hashtags": Array of 8-12 relevant & trending hashtags (starting with #).
4. "keywords": Array of 10-15 high-search-volume YouTube SEO tags (no #).
Return JSON: { "title": string, "description": string, "hashtags": string[], "keywords": string[], "hook": string, "cta": string }`;

    const { rawJson: raw, usedProvider } = await callJsonLLMWithFallback(
      params.provider,
      systemPrompt,
      `Clip title: ${params.title}\nTranscript: ${params.transcriptExcerpt}`
    );
    const parsed = JSON.parse(raw) as Partial<GeneratedMetadata>;
    if (parsed.title) {
      const hashtags = parsed.hashtags?.length
        ? parsed.hashtags
        : ['#Shorts', '#Viral', '#Trending', '#YouTubeShorts', '#PodcastClips'];
      const rawDesc = parsed.description || params.transcriptExcerpt.slice(0, 200);
      const hasTagsInDesc = hashtags.some((h) => rawDesc.includes(h));
      const fullDesc = hasTagsInDesc ? rawDesc : `${rawDesc}\n\n${hashtags.join(' ')}`;

      return {
        metadata: {
          title: parsed.title,
          description: fullDesc,
          hashtags,
          keywords: parsed.keywords || ['shorts', 'viral', 'trending', 'podcast clips'],
          hook: parsed.hook || 'Here is the key takeaway...',
          cta: parsed.cta || 'Subscribe for more!',
        },
        usedProvider,
      };
    }
  } catch {
    // fall through to local
  }

  return {
    metadata: {
      title: params.title || 'Key Insight Breakdown',
      description:
        (params.transcriptExcerpt.slice(0, 160) || 'A concise highlight clipped for short-form viewing.') +
        '\n\nEdited with ClipForge AI.',
      hashtags: ['#Shorts', '#Reels', '#ContentCreator', '#VideoEditing', '#Insights'],
      keywords: ['short form video', 'creator workflow', 'highlights', 'storytelling'],
      hook: 'Most creators overlook this one detail...',
      cta: 'Save this clip for later and share your thoughts below.',
    },
    usedProvider: 'local-metadata-engine',
  };
}
