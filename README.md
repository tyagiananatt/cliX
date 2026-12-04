# ClipForge AI — Short Video Creation Studio

An AI-powered short-video creation and editing studio for turning long-form videos or text prompts into platform-ready vertical shorts (YouTube Shorts, Instagram Reels, TikTok, Facebook Reels).

## Key Capabilities

- **Logical AI Clip Selection (No Random Cuts)**: Uses FFmpeg `silencedetect` + scene-change detection + timestamped transcript analysis (Gemini, OpenAI, or Claude, with a local logical-boundary fallback) to snap clip boundaries to complete thoughts and natural speech pauses.
- **Generate Short Video with AI**: Turn a text prompt into a script and scene-by-scene storyboard, attach custom images/videos, preview voiceover, and assemble a real 9:16 MP4 with FFmpeg.
- **Built-in Timeline Video Editor**: Multi-track timeline (video, overlay, audio), split at playhead, trim, text/hook overlays, background music mixing, playback speed, undo/redo, and 720p/1080p FFmpeg export.
- **Animated Captions (English & Hindi)**: Word-by-word highlight styles (`Hormozi Bold`, `Minimal Clean`, `Cyber Neon`, `Podcast Box`), inline transcript editing, and burned-in subtitle export.
- **Smart Formatting**: `9:16`, `16:9`, `1:1` with `Blur Background`, `Smart Center`, or `Manual Pan` crop + safe-area guides.
- **Demo Mode Included**: Works immediately without paid API keys, Redis, or even a running MongoDB server (falls back cleanly to persistent local JSON storage and an in-process async job queue).

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Framer Motion, Zustand, Lucide Icons
- **Backend**: Node.js, Express, TypeScript, Mongoose (with local JSON fallback), BullMQ (with in-process fallback), JWT, Multer
- **Video & AI**: `ffmpeg-static`, `ffprobe-static`, Gemini / OpenAI / Anthropic Claude REST adapters, optional Python `faster-whisper` + `scenedetect` worker

## Quick Start

```bash
# 1. Install all dependencies
npm run install:all

# 2. Copy environment file
cp .env.example .env

# 3. Start backend + frontend in development
npm run dev
```

Open `http://localhost:5173` and click **Try Instant Demo** (or **One-Click Demo Account**).

## Environment Variables (`.env`)

See `.env.example` for all options:
- `PORT=5000`
- `JWT_SECRET=...`
- `MONGODB_URI=mongodb://127.0.0.1:27017/clipforge` (optional; falls back to `data/db.json`)
- `REDIS_URL=` (optional; falls back to in-process job queue)
- `GEMINI_API_KEY=`, `OPENAI_API_KEY=`, `ANTHROPIC_API_KEY=` (optional; local logical analyzer works without keys)
- `USE_PYTHON_WORKER=false` (set `true` after installing `ai-worker/requirements.txt`)
