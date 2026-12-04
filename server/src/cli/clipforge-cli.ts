#!/usr/bin/env node
/**
 * ClipForge AI — Future-ready CLI entrypoint
 * Shares the exact same FFmpeg + AI logical clipping pipeline as the web backend.
 * Usage: npm run cli -- analyze ./path/to/video.mp4 --duration 30 --provider gemini
 */
import path from 'path';
import { probeVideo, extractAudio, detectSilenceBoundaries, detectSceneBoundaries } from '../services/video/ffmpegService.js';
import { transcribeVideoAudio } from '../services/transcription/transcriptionService.js';
import { generateLogicalClips } from '../services/ai/aiProvider.js';

async function main() {
  const [, , command, fileArg] = process.argv;
  if (command !== 'analyze' || !fileArg) {
    console.log('Usage: clipforge-cli analyze <video-path>');
    process.exit(0);
  }

  const videoPath = path.resolve(fileArg);
  console.log(`[ClipForge CLI] Probing ${videoPath}...`);
  const info = await probeVideo(videoPath);
  const audioPath = await extractAudio(videoPath, `${videoPath}.wav`);
  const silences = await detectSilenceBoundaries(videoPath);
  const scenes = await detectSceneBoundaries(videoPath);
  const { segments } = await transcribeVideoAudio({
    audioPath,
    duration: info.duration,
    language: 'en',
  });
  const { clips, usedProvider } = await generateLogicalClips({
    provider: 'auto',
    transcript: segments,
    silenceBoundaries: silences,
    sceneBoundaries: scenes,
    videoDuration: info.duration,
    targetDuration: 30,
    language: 'en',
  });

  console.log(`\n[ClipForge CLI] Provider: ${usedProvider}`);
  console.log(JSON.stringify(clips, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
