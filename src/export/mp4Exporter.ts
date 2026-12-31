import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { scheduleShowAudio } from '../audio/synth';
import { makeSafeFilenameSlug, type GreetingConfig } from '../core/state';
import { renderShowFrame } from '../engine/renderer';
import { buildShowTimeline } from '../engine/timeline';

export type ExportAudioMode = 'concert' | 'sfxOnly' | 'customFile';

export interface ExportVideoOptions {
  audioMode?: ExportAudioMode;
  customAudioFile?: File | null;
}

export interface ExportProgress {
  phase: 'preparing' | 'audio' | 'video' | 'finalizing' | 'recording';
  percent: number;
  message: string;
}

export interface ExportResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  method: 'webcodecs' | 'mediarecorder';
}

const EXPORT_WIDTH = 720;
const EXPORT_HEIGHT = 1280;
const EXPORT_FPS = 30;
const AUDIO_SAMPLE_RATE = 48000;

async function pickSupportedVideoConfig(): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    return null;
  }
  const candidates = ['avc1.640028', 'avc1.4d0028', 'avc1.420028', 'avc1.42001f'];
  for (const codec of candidates) {
    const cfg: VideoEncoderConfig = {
      codec,
      width: EXPORT_WIDTH,
      height: EXPORT_HEIGHT,
      bitrate: 3_400_000,
      framerate: EXPORT_FPS,
      avc: { format: 'avc' },
    };
    try {
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support.supported) {
        return support.config ?? cfg;
      }
    } catch {
      // try next profile
    }
  }
  return null;
}

async function pickSupportedAudioConfig(): Promise<{
  encoderConfig: AudioEncoderConfig;
  muxerCodec: 'aac' | 'opus';
} | null> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return null;
  }
  const candidates: Array<{ codec: string; muxerCodec: 'aac' | 'opus' }> = [
    { codec: 'mp4a.40.2', muxerCodec: 'aac' },
    { codec: 'opus', muxerCodec: 'opus' },
  ];
  for (const item of candidates) {
    const cfg: AudioEncoderConfig = {
      codec: item.codec,
      sampleRate: AUDIO_SAMPLE_RATE,
      numberOfChannels: 2,
      bitrate: 128_000,
    };
    try {
      const support = await AudioEncoder.isConfigSupported(cfg);
      if (support.supported) {
        return {
          encoderConfig: support.config ?? cfg,
          muxerCodec: item.muxerCodec,
        };
      }
    } catch {
      // try next codec
    }
  }
  return null;
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Cancelled by user', 'AbortError');
  }
}

async function decodeCustomAudioFile(
  ctx: BaseAudioContext,
  file: File
): Promise<AudioBuffer> {
  try {
    const raw = await file.arrayBuffer();
    return await ctx.decodeAudioData(raw.slice(0));
  } catch {
    throw new Error(
      'Hindi ma-decode ang audio file na iyon. Subukan ang MP3, M4A, o WAV.'
    );
  }
}

async function exportWithWebCodecs(
  config: GreetingConfig,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal,
  options: ExportVideoOptions = {}
): Promise<ExportResult> {
  const videoCfg = await pickSupportedVideoConfig();
  if (!videoCfg) {
    throw new Error('WebCodecs H.264 unavailable');
  }
  const audioSupport = await pickSupportedAudioConfig();
  const audioMode: ExportAudioMode = options.audioMode ?? 'concert';
  const timeline = buildShowTimeline(config);
  const duration = timeline.totalDuration;
  const totalFrames = Math.ceil(duration * EXPORT_FPS);

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  throwIfAborted(signal);

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: EXPORT_WIDTH,
      height: EXPORT_HEIGHT,
      frameRate: EXPORT_FPS,
    },
    audio: audioSupport
      ? {
          codec: audioSupport.muxerCodec,
          numberOfChannels: 2,
          sampleRate: AUDIO_SAMPLE_RATE,
        }
      : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  // 1. Render & encode synchronized stereo audio offline
  if (audioSupport && typeof OfflineAudioContext !== 'undefined') {
    const audioMsg =
      audioMode === 'customFile'
        ? 'Mini-mix ang napiling MP3/M4A song + fireworks...'
        : audioMode === 'sfxOnly'
          ? 'Inihahanda ang crisp fireworks SFX para sa IG/FB Music Sticker...'
          : 'Inihahanda ang BPM concert soundtrack + fireworks audio...';
    onProgress({
      phase: 'audio',
      percent: 4,
      message: audioMsg,
    });

    const totalSamples = Math.ceil((duration + 0.15) * AUDIO_SAMPLE_RATE);
    const offlineCtx = new OfflineAudioContext(2, totalSamples, AUDIO_SAMPLE_RATE);

    let customMusicBuffer: AudioBuffer | null = null;
    if (audioMode === 'customFile' && options.customAudioFile) {
      customMusicBuffer = await decodeCustomAudioFile(
        offlineCtx,
        options.customAudioFile
      );
      throwIfAborted(signal);
    }

    scheduleShowAudio(offlineCtx, timeline, offlineCtx.destination, 0, {
      sfxOnly: audioMode === 'sfxOnly',
      customMusicBuffer,
    });
    const renderedBuffer = await offlineCtx.startRendering();
    throwIfAborted(signal);

    let audioErr: unknown = null;
    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        muxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        audioErr = err;
      },
    });
    audioEncoder.configure(audioSupport.encoderConfig);

    const left = renderedBuffer.getChannelData(0);
    const right =
      renderedBuffer.numberOfChannels > 1
        ? renderedBuffer.getChannelData(1)
        : left;

    const chunkFrames = 4096;
    for (let offset = 0; offset < renderedBuffer.length; offset += chunkFrames) {
      throwIfAborted(signal);
      if (audioErr) throw audioErr;

      const count = Math.min(chunkFrames, renderedBuffer.length - offset);
      const planar = new Float32Array(count * 2);
      planar.set(left.subarray(offset, offset + count), 0);
      planar.set(right.subarray(offset, offset + count), count);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: AUDIO_SAMPLE_RATE,
        numberOfFrames: count,
        numberOfChannels: 2,
        timestamp: Math.round((offset / AUDIO_SAMPLE_RATE) * 1_000_000),
        data: planar,
      });

      audioEncoder.encode(audioData);
      audioData.close();

      while (audioEncoder.encodeQueueSize > 12) {
        await new Promise((r) => setTimeout(r, 8));
      }
    }

    await audioEncoder.flush();
    audioEncoder.close();
    if (audioErr) throw audioErr;
  }

  onProgress({
    phase: 'video',
    percent: 12,
    message: 'Nagre-render ng 9:16 PyroMusical video para sa IG & FB Story...',
  });

  // 2. Render & encode deterministic 30fps portrait canvas frames
  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  let videoErr: unknown = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      videoErr = err;
    },
  });
  videoEncoder.configure(videoCfg);

  const frameDurationUs = Math.round(1_000_000 / EXPORT_FPS);

  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    throwIfAborted(signal);
    if (videoErr) throw videoErr;

    const t = frameIdx / EXPORT_FPS;
    renderShowFrame(ctx, EXPORT_WIDTH, EXPORT_HEIGHT, config, timeline, t);

    const frame = new VideoFrame(canvas, {
      timestamp: Math.round(t * 1_000_000),
      duration: frameDurationUs,
    });
    const keyFrame = frameIdx % (EXPORT_FPS * 2) === 0;
    videoEncoder.encode(frame, { keyFrame });
    frame.close();

    // Prevent encoder queue bloat and keep UI progress smooth
    while (videoEncoder.encodeQueueSize > 8) {
      await new Promise((r) => setTimeout(r, 10));
    }

    if (frameIdx % 12 === 0 || frameIdx === totalFrames - 1) {
      const pct = Math.min(95, 12 + Math.round(((frameIdx + 1) / totalFrames) * 83));
      onProgress({
        phase: 'video',
        percent: pct,
        message: `Ginagawa ang video... ${pct}% (${Math.min(
          Math.ceil(duration),
          Math.floor(t)
        )}s / ${Math.ceil(duration)}s)`,
      });
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  onProgress({
    phase: 'finalizing',
    percent: 97,
    message: 'Bino-finalize ang MP4 file...',
  });

  await videoEncoder.flush();
  videoEncoder.close();
  if (videoErr) throw videoErr;

  muxer.finalize();
  const blob = new Blob([target.buffer], { type: 'video/mp4' });
  const slug = makeSafeFilenameSlug(config.to);

  return {
    blob,
    filename: `putukan-na-2027-${slug}.mp4`,
    mimeType: 'video/mp4',
    method: 'webcodecs',
  };
}

async function exportWithMediaRecorder(
  config: GreetingConfig,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal,
  options: ExportVideoOptions = {}
): Promise<ExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Hindi suportado ng browser na ito ang video export.');
  }

  const audioMode: ExportAudioMode = options.audioMode ?? 'concert';
  const timeline = buildShowTimeline(config);
  const duration = timeline.totalDuration;
  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const mimeCandidates = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';

  const canvasStream = canvas.captureStream(EXPORT_FPS);
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  let audioCtx: AudioContext | null = null;
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  if (AudioCtx) {
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    let customMusicBuffer: AudioBuffer | null = null;
    if (audioMode === 'customFile' && options.customAudioFile) {
      onProgress({
        phase: 'audio',
        percent: 5,
        message: 'Inihahanda ang napiling audio file...',
      });
      customMusicBuffer = await decodeCustomAudioFile(
        audioCtx,
        options.customAudioFile
      );
      throwIfAborted(signal);
    }

    const dest = audioCtx.createMediaStreamDestination();
    scheduleShowAudio(audioCtx, timeline, dest, audioCtx.currentTime + 0.05, {
      sfxOnly: audioMode === 'sfxOnly',
      customMusicBuffer,
    });
    combinedTracks.push(...dest.stream.getAudioTracks());
  }

  const stream = new MediaStream(combinedTracks);
  const recorder = new MediaRecorder(stream, {
    ...(chosenMime ? { mimeType: chosenMime } : {}),
    videoBitsPerSecond: 3_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('MediaRecorder error'));
  });

  recorder.start(250);
  const startTime = performance.now();

  try {
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal?.aborted) {
          reject(new DOMException('Cancelled by user', 'AbortError'));
          return;
        }
        const elapsed = (performance.now() - startTime) / 1000;
        renderShowFrame(
          ctx,
          EXPORT_WIDTH,
          EXPORT_HEIGHT,
          config,
          timeline,
          Math.min(duration, elapsed)
        );
        const pct = Math.min(96, Math.round((elapsed / duration) * 96));
        onProgress({
          phase: 'recording',
          percent: pct,
          message: `Nire-record sa realtime... ${pct}%`,
        });

        if (elapsed >= duration) {
          resolve();
        } else {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });
  } finally {
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    if (audioCtx) {
      try {
        await audioCtx.close();
      } catch {
        // ignore
      }
    }
  }

  await stopped;
  throwIfAborted(signal);

  const finalMime = chosenMime || recorder.mimeType || 'video/webm';
  const isMp4 = finalMime.includes('mp4');
  const slug = makeSafeFilenameSlug(config.to);
  return {
    blob: new Blob(chunks, { type: finalMime }),
    filename: `putukan-na-2027-${slug}.${isMp4 ? 'mp4' : 'webm'}`,
    mimeType: finalMime,
    method: 'mediarecorder',
  };
}

export async function exportGreetingVideo(
  config: GreetingConfig,
  onProgress: (p: ExportProgress) => void,
  signal?: AbortSignal,
  options: ExportVideoOptions = {}
): Promise<ExportResult> {
  onProgress({
    phase: 'preparing',
    percent: 2,
    message: 'Sinusuri ang video encoder ng browser...',
  });

  const canWebCodecs = (await pickSupportedVideoConfig()) !== null;
  if (canWebCodecs) {
    try {
      return await exportWithWebCodecs(config, onProgress, signal, options);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Re-throw clear user audio decode errors rather than retrying identically
      if (err instanceof Error && err.message.includes('audio file')) {
        throw err;
      }
      // Fall back smoothly to MediaRecorder if hardware encoder rejects config
      onProgress({
        phase: 'recording',
        percent: 5,
        message: 'Lumilipat sa compatibility recorder...',
      });
    }
  }

  return exportWithMediaRecorder(config, onProgress, signal, options);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
