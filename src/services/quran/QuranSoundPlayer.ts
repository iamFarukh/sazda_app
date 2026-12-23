import Sound from 'react-native-sound';

// Ensure audible playback on iOS even with the silent switch.
// 2nd arg = mixWithOthers (keeps other audio playing if user wants).
Sound.setCategory('Playback', true);

type LoadResult =
  | { ok: true; duration: number }
  | { ok: false; message: string };

/**
 * Single global audio engine (singleton).
 * - Ensures only one sound instance is alive at a time.
 * - Guards against rapid-tap race conditions with a monotonically increasing token.
 */
export class QuranSoundPlayer {
  private sound: Sound | null = null;
  private token = 0;
  private cancelLoad: (() => void) | null = null;
  private playbackId = 0;
  private playing = false;
  private url: string | null = null;

  private progressTimer: ReturnType<typeof setInterval> | null = null;
  private onProgress: ((pos: number, duration: number) => void) | null = null;
  private onError: (() => void) | null = null;
  private onEnd: (() => void) | null = null;

  setListeners(listeners: {
    onProgress?: (pos: number, duration: number) => void;
    onError?: () => void;
    onEnd?: () => void;
  }) {
    this.onProgress = listeners.onProgress ?? null;
    this.onError = listeners.onError ?? null;
    this.onEnd = listeners.onEnd ?? null;
  }

  getCurrentUrl() {
    return this.url;
  }

  isPlaying() {
    return this.playing;
  }

  async load(url: string): Promise<LoadResult> {
    this.stop();
    const myToken = this.token;
    this.url = url;
    return new Promise<LoadResult>(resolve => {
      const timeout = setTimeout(() => this.stop(), 15000);
      const finish = (result: LoadResult) => {
        clearTimeout(timeout);
        this.cancelLoad = null;
        resolve(result);
      };
      const fail = () => {
        this.url = null;
        finish({
          ok: false,
          message: 'Audio unavailable. Check your connection and retry.',
        });
      };
      this.cancelLoad = fail;
      try {
        const s = new Sound(url, undefined, error => {
          if (myToken !== this.token || error) {
            s.release();
            if (myToken === this.token) fail();
            return;
          }
          this.sound = s;
          finish({ ok: true, duration: s.getDuration() || 0 });
        });
      } catch {
        fail();
      }
    });
  }

  play() {
    if (!this.sound) return;
    const id = ++this.playbackId;
    this.playing = true;
    this.startProgress();
    this.sound.play(success => {
      if (id !== this.playbackId) return;
      this.playing = false;
      this.stopProgress();
      if (success) this.onEnd?.();
      else this.onError?.();
    });
  }

  pause() {
    if (!this.sound) return;
    this.playbackId++;
    this.sound.pause();
    this.playing = false;
    this.stopProgress();
  }

  stop() {
    this.token++;
    this.playbackId++;
    this.cancelLoad?.();
    this.stopInternal();
    this.url = null;
  }

  seek(sec: number) {
    if (!this.sound) return;
    this.sound.setCurrentTime(Math.max(0, sec));
  }

  private startProgress() {
    if (!this.sound || this.progressTimer) return;
    // Controlled interval: avoid per-frame updates.
    this.progressTimer = setInterval(() => {
      const s = this.sound;
      if (!s) return;
      s.getCurrentTime(pos => {
        if (this.sound !== s || !this.playing) return;
        const d = s.getDuration() || 0;
        this.onProgress?.(pos || 0, d);
      });
    }, 450);
  }

  private stopProgress() {
    if (this.progressTimer) clearInterval(this.progressTimer);
    this.progressTimer = null;
  }

  private stopInternal() {
    this.stopProgress();
    this.playing = false;
    if (this.sound) {
      try {
        this.sound.stop(() => {});
      } catch {
        // ignore
      }
      this.sound.release();
    }
    this.sound = null;
  }
}

export const quranSoundPlayer = new QuranSoundPlayer();
