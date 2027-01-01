/** Chrome features that TypeScript's own browser types do not cover yet. */

interface SpeechService {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}

interface Window {
  MediaStreamTrackProcessor?: new (o: { track: MediaStreamTrack; maxBufferSize: number }) => { readable: ReadableStream<VideoFrame> };
  SpeechRecognition?: new () => SpeechService;
  webkitSpeechRecognition?: new () => SpeechService;
  documentPictureInPicture?: { requestWindow(size: { width: number; height: number }): Promise<Window> };
}
