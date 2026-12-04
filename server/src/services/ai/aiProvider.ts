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

function resolveProvider(requested: AiProvider): 'gemini' | 'openai' | 'claude' | 'local' {
  if (requested === 'gemini' && env.geminiApiKey) return 'gemini';
  if (requested === 'openai' && env.openaiApiKey) return 'openai';
  if (requested === 'claude' && env.anthropicApiKey) return 'claude';
  if (requested === 'auto') {
    if (env.geminiApiKey) return 'gemini';
    if (env.openaiApiKey) return 'openai';
    if (env.anthropicApiKey) return 'claude';
  }
  return 'local';
}

async function callJsonLLM(
  provider: 'gemini' | 'openai' | 'claude',
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.geminiApiKey}`;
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
    if (!res.ok) throw new Error(`Gemini API error: ${res.status}`);
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  }

  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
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
    if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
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
      'x-api-key': env.anthropicApiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: 'user', content: `${userPrompt}\n\nRespond ONLY with valid JSON.` }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic API error: ${res.status}`);
  const data = (await res.json()) as {
    content?: Array<{ text?: string }>;
  };
  return data.content?.[0]?.text || '{}';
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

function heuristicLogicalClips(
  transcript: TranscriptSegment[],
  silenceBoundaries: number[],
  sceneBoundaries: number[],
  videoDuration: number,
  targetDuration: number
): LogicalClipSuggestion[] {
  const safeDuration = Math.max(15, videoDuration || 45);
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
    ];
    const reactionTriggers = ['[applause]', '[cheering]', '[laughter]', '!'];
    const platforms: PlatformTarget[] = ['youtube_shorts', 'instagram_reels', 'tiktok', 'facebook_reels'];

    for (let i = 0; i < transcript.length; i++) {
      // Prefer starting on a fresh sentence if possible
      const prevText = i > 0 ? transcript[i - 1].text.trim() : '.';
      const startsClean = i === 0 || /[.!?।]$/.test(prevText);
      if (!startsClean && i % 2 !== 0) continue;

      const group: TranscriptSegment[] = [];
      for (let j = i; j < transcript.length; j++) {
        group.push(transcript[j]);
        const start = group[0].start;
        const end = group[group.length - 1].end;
        const dur = end - start;

        if (dur > targetDuration * 1.45) break;

        const endsSentence = /[.!?।]$/.test(transcript[j].text.trim());
        if (dur >= Math.max(10, targetDuration * 0.7) && (endsSentence || dur >= targetDuration)) {
          const rawText = group.map((g) => g.text).join(' ');
          const cleanText = cleanCaptionText(rawText);
          if (cleanText.split(/\s+/).length < 12) continue;

          const firstLine = cleanCaptionText(group[0].text).toLowerCase();
          const fullLower = rawText.toLowerCase();

          let score = 68;
          const reasons: string[] = [];

          // 1. Hook strength in first 3 seconds
          const hookHits = hookTriggers.filter((kw) => firstLine.includes(kw)).length;
          if (hookHits > 0 || firstLine.includes('?')) {
            score += Math.min(14, hookHits * 5 + (firstLine.includes('?') ? 6 : 0));
            reasons.push('Strong curiosity/hook opener in first 3s');
          }

          // 2. Audience energy / reaction signals
          const reactionHits = reactionTriggers.filter((r) => fullLower.includes(r)).length;
          if (reactionHits > 0) {
            score += Math.min(10, reactionHits * 4);
            reasons.push('High audience energy / reaction moment');
          }

          // 3. Body engagement & storytelling density
          const bodyHits = hookTriggers.filter((kw) => fullLower.includes(kw)).length;
          score += Math.min(8, bodyHits * 2);

          // 4. Clean sentence start & end (no mid-thought cuts)
          if (startsClean && endsSentence) {
            score += 6;
            reasons.push('Complete narrative arc snapped to sentence boundaries');
          }

          // 5. Duration fit bonus
          const durDiff = Math.abs(dur - targetDuration);
          if (durDiff <= targetDuration * 0.2) {
            score += 4;
          }

          candidates.push({
            group: [...group],
            start,
            end,
            dur,
            score: Math.min(98, score),
            reasons,
          });
        }
      }
    }

    // Sort by highest viral/engagement score and pick top 5 non-overlapping clips
    candidates.sort((a, b) => b.score - a.score);
    const chosen: typeof candidates = [];
    for (const cand of candidates) {
      const overlaps = chosen.some(
        (c) => Math.min(c.end, cand.end) - Math.max(c.start, cand.start) > 4
      );
      if (!overlaps) {
        chosen.push(cand);
        if (chosen.length >= 5) break;
      }
    }

    // Sort chosen clips chronologically or keep score order (keep score order so best is #1)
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
        category: idx % 2 === 0 ? 'Storytelling & Hooks' : 'High-Retention Insights',
        engagementScore: cand.score,
        transcriptExcerpt: cleanText,
      });
    });
  }

  // Fallback if transcript was empty: use silence + scene boundaries
  if (suggestions.length === 0) {
    const boundaries = Array.from(
      new Set([0, ...silenceBoundaries, ...sceneBoundaries, safeDuration])
    ).sort((a, b) => a - b);

    let cursor = 0;
    let idx = 0;
    while (cursor < safeDuration - 8 && suggestions.length < 4) {
      const idealEnd = Math.min(safeDuration, cursor + targetDuration);
      const snappedEnd =
        boundaries.find((b) => b >= cursor + targetDuration * 0.7 && b <= cursor + targetDuration * 1.25) ||
        idealEnd;
      const dur = Number((snappedEnd - cursor).toFixed(2));
      if (dur >= 8) {
        suggestions.push({
          startTime: Number(cursor.toFixed(2)),
          endTime: Number(snappedEnd.toFixed(2)),
          duration: dur,
          title: `Logical Segment ${idx + 1} (${Math.round(cursor)}s–${Math.round(snappedEnd)}s)`,
          description: 'Self-contained segment aligned to detected audio pause and visual scene transition.',
          hook: 'Wait until you see what happens in this part...',
          reason: 'Aligned to natural audio silence and scene-change boundaries detected via FFmpeg.',
          suggestedPlatform: idx % 2 === 0 ? 'youtube_shorts' : 'instagram_reels',
          category: 'Highlights',
          engagementScore: 78 - idx * 3,
          transcriptExcerpt: '',
        });
      }
      cursor = snappedEnd;
      idx++;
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
}): Promise<{ clips: LogicalClipSuggestion[]; usedProvider: string }> {
  const active = resolveProvider(params.provider);

  if (active !== 'local' && params.transcript.length > 0) {
    try {
      const formattedTranscript = params.transcript
        .map((s) => `[${s.start.toFixed(1)}s - ${s.end.toFixed(1)}s] ${s.text}`)
        .join('\n');

      const systemPrompt = `You are an expert short-form video editor. Analyze the timestamped transcript and select 3 to 5 LOGICAL, SELF-CONTAINED clips.
CRITICAL RULES:
- Never pick random timestamps or cut mid-sentence.
- Each clip must have a clear beginning (hook/setup), middle (core insight/story), and natural ending (conclusion/punchline).
- Target clip duration is around ${params.targetDuration} seconds (allow +/- 25% to finish a complete thought).
- Language: ${params.language === 'hi' ? 'Hindi / Hinglish' : 'English'}.
- Return JSON: { "clips": [ { "startTime": number, "endTime": number, "title": string, "description": string, "hook": string, "reason": string, "suggestedPlatform": "youtube_shorts"|"instagram_reels"|"tiktok"|"facebook_reels", "category": string, "engagementScore": number } ] }`;

      const rawJson = await callJsonLLM(
        active,
        systemPrompt,
        `Video duration: ${params.videoDuration.toFixed(1)}s\nSilence pauses at (sec): ${params.silenceBoundaries.slice(0, 30).join(', ')}\n\nTranscript:\n${formattedTranscript.slice(0, 12000)}`
      );

      const parsed = JSON.parse(rawJson) as { clips?: Array<Partial<LogicalClipSuggestion>> };
      if (Array.isArray(parsed.clips) && parsed.clips.length > 0) {
        const snapped = parsed.clips.map((c, idx) => {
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
        return { clips: snapped, usedProvider: active };
      }
    } catch (err) {
      console.warn(`[AI] ${active} failed, falling back to heuristic logical clipper:`, (err as Error).message);
    }
  }

  const clips = heuristicLogicalClips(
    params.transcript,
    params.silenceBoundaries,
    params.sceneBoundaries,
    params.videoDuration,
    params.targetDuration
  );

  // If Story Stitch mode is enabled and transcript has enough segments, assemble a non-linear Hook + Body + Payoff clip
  if (params.storyStitch && params.transcript.length >= 6) {
    const segs = params.transcript;
    const hookSeg =
      segs.find((s) => /\?|why|how|secret|never|what if|one person/i.test(s.text)) || segs[0];
    const midIdx = Math.floor(segs.length * 0.45);
    const bodyStart = segs[midIdx];
    const bodyEnd = segs[Math.min(segs.length - 2, midIdx + 2)];
    const payoffSeg = segs[segs.length - 2] || segs[segs.length - 1];

    const stitchedSegments = [
      {
        startTime: hookSeg.start,
        endTime: hookSeg.end,
        role: 'hook' as const,
        text: cleanCaptionText(hookSeg.text),
      },
      {
        startTime: bodyStart.start,
        endTime: bodyEnd.end,
        role: 'body' as const,
        text: cleanCaptionText(segs.slice(midIdx, midIdx + 3).map((s) => s.text).join(' ')),
      },
      {
        startTime: payoffSeg.start,
        endTime: payoffSeg.end,
        role: 'payoff' as const,
        text: cleanCaptionText(payoffSeg.text),
      },
    ];

    const totalStitchedDur = Number(
      stitchedSegments.reduce((acc, s) => acc + Math.max(1, s.endTime - s.startTime), 0).toFixed(2)
    );

    clips.unshift({
      startTime: stitchedSegments[0].startTime,
      endTime: stitchedSegments[stitchedSegments.length - 1].endTime,
      duration: totalStitchedDur,
      title: `Story Stitch: ${stitchedSegments[0].text.split(' ').slice(0, 6).join(' ')}`,
      description: stitchedSegments.map((s) => `[${s.role.toUpperCase()}] ${s.text}`).join(' → '),
      hook: stitchedSegments[0].text.slice(0, 95),
      reason:
        'Non-linear AI Story Stitch: combines the strongest Hook, Core Explanation, and Payoff from different timestamps into one cohesive short.',
      suggestedPlatform: 'youtube_shorts',
      category: 'Story Stitch (Non-Linear)',
      engagementScore: 95,
      transcriptExcerpt: stitchedSegments.map((s) => s.text).join(' '),
      isStitched: true,
      segments: stitchedSegments,
    });
  }

  return { clips, usedProvider: 'local-logical-analyzer' };
}

export async function generateScriptAndStoryboard(params: {
  provider: AiProvider;
  prompt: string;
  durationSec: number;
  language: 'en' | 'hi';
}): Promise<{ script: string; scenes: StoryboardScene[]; usedProvider: string }> {
  const active = resolveProvider(params.provider);

  if (active !== 'local') {
    try {
      const systemPrompt = `You are a short-video scriptwriter and storyboard director.
Create a ${params.durationSec}-second vertical short video script and 4-6 scene storyboard.
Return JSON: { "script": string, "scenes": [ { "order": number, "duration": number, "narration": string, "visualPrompt": string, "captionText": string, "bgColor": "#hex" } ] }`;

      const raw = await callJsonLLM(active, systemPrompt, `User prompt: ${params.prompt}\nLanguage: ${params.language}`);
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
        return { script: parsed.script || scenes.map((s) => s.narration).join(' '), scenes, usedProvider: active };
      }
    } catch (err) {
      console.warn('[AI] Storyboard generation fallback:', (err as Error).message);
    }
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
  const active = resolveProvider(params.provider);

  if (active !== 'local') {
    try {
      const systemPrompt = `Generate platform-optimized short video metadata for ${params.platform}.
Do NOT promise or guarantee virality. Focus on clarity, curiosity, and relevance.
Return JSON: { "title": string, "description": string, "hashtags": string[], "keywords": string[], "hook": string, "cta": string }`;

      const raw = await callJsonLLM(
        active,
        systemPrompt,
        `Clip title: ${params.title}\nTranscript: ${params.transcriptExcerpt}`
      );
      const parsed = JSON.parse(raw) as Partial<GeneratedMetadata>;
      if (parsed.title) {
        return {
          metadata: {
            title: parsed.title,
            description: parsed.description || '',
            hashtags: parsed.hashtags || ['#shorts', '#creators', '#clipforge'],
            keywords: parsed.keywords || ['short video', 'creator tips'],
            hook: parsed.hook || 'Here is the key takeaway...',
            cta: parsed.cta || 'Follow for more breakdowns like this.',
          },
          usedProvider: active,
        };
      }
    } catch {
      // fall through to local
    }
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
