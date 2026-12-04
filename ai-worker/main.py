import argparse
import json
import sys


def transcribe(audio_path: str, language: str):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return {"error": "faster-whisper not installed", "segments": []}

    model = WhisperModel("base", device="cpu", compute_type="int8")
    segments_gen, _ = model.transcribe(audio_path, language=language, word_timestamps=True)
    segments = []
    for idx, seg in enumerate(segments_gen):
        words = []
        if seg.words:
            for w in seg.words:
                words.append({
                    "word": w.word.strip(),
                    "start": round(w.start, 2),
                    "end": round(w.end, 2),
                })
        segments.append({
            "id": f"seg-{idx + 1}",
            "start": round(seg.start, 2),
            "end": round(seg.end, 2),
            "text": seg.text.strip(),
            "words": words,
        })
    return {"segments": segments}


def detect_scenes(video_path: str):
    try:
        from scenedetect import detect, ContentDetector
        scene_list = detect(video_path, ContentDetector(threshold=27.0))
        return {"scenes": [round(s[0].get_seconds(), 2) for s in scene_list]}
    except ImportError:
        return {"scenes": []}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--audio", type=str, help="Path to audio file")
    parser.add_argument("--video", type=str, help="Path to video file for scene detection")
    parser.add_argument("--lang", type=str, default="en")
    args = parser.parse_args()

    result = {}
    if args.audio:
        result.update(transcribe(args.audio, args.lang))
    if args.video:
        result.update(detect_scenes(args.video))

    print(json.dumps(result, ensure_ascii=False))
    sys.exit(0)
