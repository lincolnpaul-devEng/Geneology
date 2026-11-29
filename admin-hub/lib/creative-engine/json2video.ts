import { ConsoleControls } from '@/lib/creative-engine/schemas';
import { saveEphemeralMedia } from '@/lib/creative-engine/ephemeral-store';

/**
 * JSON2Video Client for Motion Console & Ad Video Generation
 *
 * Connects the Motion Console directly to the JSON2Video v2 API via JSONTOVI_API_KEY.
 * Every configuration from the Motion Console controls is translated into
 * exact movie scenes, visual elements, voiceover tracks, and subtitle overlays.
 */

export function getJson2VideoApiKey(): string | null {
  return (
    process.env.JSONTOVI_API_KEY ||
    process.env.JSON2VIDEO_API_KEY ||
    process.env.JSONTOVIDEO_API_KEY ||
    null
  );
}

export function isJson2VideoConfigured(): boolean {
  return Boolean(getJson2VideoApiKey());
}

export interface Json2VideoElement {
  type: 'video' | 'image' | 'text' | 'voice' | 'audio' | 'subtitles' | 'component';
  src?: string;
  text?: string;
  voice?: string;
  style?: Record<string, any>;
  color?: string;
  'background-color'?: string;
  'font-size'?: number;
  position?: string;
  animation?: string;
  duration?: number;
  start?: number;
  [key: string]: any;
}

export interface Json2VideoScene {
  duration: number;
  'background-color'?: string;
  transition?: {
    style?: string;
    duration?: number;
  };
  elements: Json2VideoElement[];
}

export interface Json2VideoMoviePayload {
  resolution?: string;
  width?: number;
  height?: number;
  quality?: 'low' | 'medium' | 'high';
  fps?: number;
  draft?: boolean;
  'audio-track'?: boolean;
  scenes: Json2VideoScene[];
  elements?: Json2VideoElement[];
  metadata?: Record<string, any>;
}

/**
 * Translates Motion Console controls into a concrete JSON2Video Movie payload.
 * Every single setting affects the resulting render.
 */
export function buildJson2VideoMovie(
  controls: ConsoleControls,
  composedPrompt: string,
  extra?: { voiceId?: string | null; backgroundMusicUrl?: string | null }
): Json2VideoMoviePayload {
  const duration = Math.max(2, Math.min(60, controls.duration || 8));

  // 1. Resolution and Aspect Ratio Mapping
  let resolutionStr: string | undefined = undefined;
  let customWidth: number | undefined = undefined;
  let customHeight: number | undefined = undefined;

  const aspect = controls.aspectRatio || '9:16';
  const resPref = controls.resolution || '720p';

  if (aspect === '9:16') {
    if (resPref === '480p') {
      customWidth = 480;
      customHeight = 854;
    } else if (resPref === '720p') {
      resolutionStr = 'instagram-story'; // 720x1280
    } else if (resPref === '1080p') {
      customWidth = 1080;
      customHeight = 1920;
    } else if (resPref === '4K') {
      customWidth = 2160;
      customHeight = 3840;
    } else {
      resolutionStr = 'instagram-story';
    }
  } else if (aspect === '16:9') {
    if (resPref === '480p') resolutionStr = 'sd';
    else if (resPref === '720p') resolutionStr = 'hd';
    else if (resPref === '1080p') resolutionStr = 'full-hd';
    else if (resPref === '4K') {
      customWidth = 3840;
      customHeight = 2160;
    } else {
      resolutionStr = 'full-hd';
    }
  } else if (aspect === '1:1') {
    resolutionStr = 'squared';
  } else {
    resolutionStr = 'full-hd';
  }

  // 2. Camera Motion & Style Animations
  let motionAnimation = 'none';
  const mov = controls.movement;
  if (mov === 'slow push-in') motionAnimation = 'zoom-in';
  else if (mov === 'pan') motionAnimation = 'pan-left';
  else if (mov === '360 orbit') motionAnimation = 'rotate';
  else if (mov === 'top-down descend') motionAnimation = 'pan-down';

  // 3. Assemble Sequential Scenes
  const scenes: Json2VideoScene[] = [];
  const sceneElements: Json2VideoElement[] = [];

  // Visual Scene description or Reference image background
  if (controls.referenceImages && controls.referenceImages.length > 0) {
    sceneElements.push({
      type: 'image',
      src: controls.referenceImages[0],
      duration,
      animation: motionAnimation !== 'none' ? motionAnimation : undefined,
    });
  } else if (controls.referenceVideos && controls.referenceVideos.length > 0) {
    sceneElements.push({
      type: 'video',
      src: controls.referenceVideos[0],
      duration,
    });
  }

  // Dialogue -> Text-to-Speech Voice element
  if (controls.dialogue && controls.dialogue.trim() && !controls.omitDialogue) {
    sceneElements.push({
      type: 'voice',
      text: controls.dialogue.trim(),
      voice: extra?.voiceId || 'en-US-Standard-C',
      start: 0.2,
    });
  }

  // On-Screen Text & Text Reveal Transition
  if (controls.onScreenText && controls.onScreenText.trim()) {
    let textAnim = 'fade';
    if (controls.textReveal === 'slides in') textAnim = 'slide-up';
    else if (controls.textReveal === 'snaps on') textAnim = 'pop';
    else if (controls.textReveal === 'builds word by word' || controls.textReveal === 'types on') textAnim = 'typewriter';

    sceneElements.push({
      type: 'text',
      text: controls.onScreenText.trim(),
      color: '#ffffff',
      'background-color': '#000000a0',
      'font-size': aspect === '9:16' ? 36 : 44,
      position: 'center',
      animation: textAnim,
      duration: Math.max(2, duration - 1),
      start: 0.5,
    });
  }

  scenes.push({
    duration,
    'background-color': '#0f172a',
    transition: { style: 'fade', duration: 0.5 },
    elements: sceneElements,
  });

  // 4. Global Root Elements (Subtitles and Audio mix)
  const rootElements: Json2VideoElement[] = [];

  if (controls.dialogue && controls.dialogue.trim() && !controls.omitDialogue) {
    rootElements.push({
      type: 'subtitles',
      style: {
        color: '#facc15', // Vibrant amber/yellow captions
        'font-size': aspect === '9:16' ? 24 : 32,
        'background-color': '#00000080',
      },
    });
  }

  if (extra?.backgroundMusicUrl && controls.audioEnabled) {
    rootElements.push({
      type: 'audio',
      src: extra.backgroundMusicUrl,
      duration,
    });
  }

  const payload: Json2VideoMoviePayload = {
    quality: 'high',
    fps: 30,
    draft: false,
    'audio-track': controls.audioEnabled,
    scenes,
    elements: rootElements.length > 0 ? rootElements : undefined,
    metadata: {
      generator: 'Geneology Motion Console',
      prompt: composedPrompt,
      model: controls.model,
      duration,
      aspectRatio: controls.aspectRatio,
      subject: controls.subject,
      action: controls.action,
    },
  };

  if (resolutionStr) payload.resolution = resolutionStr;
  if (customWidth && customHeight) {
    payload.width = customWidth;
    payload.height = customHeight;
  }

  return payload;
}

export interface Json2VideoSubmitResponse {
  success: boolean;
  project?: string;
  error?: string;
  message?: string;
}

export interface Json2VideoStatusResponse {
  success: boolean;
  status: 'pending' | 'rendering' | 'running' | 'queued' | 'success' | 'done' | 'error';
  url?: string;
  thumbnail_url?: string;
  error?: string;
  message?: string;
  timestamp?: string;
}

export class Json2VideoClient {
  private apiKey: string;
  private baseUrl = 'https://api.json2video.com/v2';

  constructor(apiKey?: string | null) {
    const key = apiKey || getJson2VideoApiKey();
    if (!key) {
      throw new Error('JSON2Video not configured — set JSONTOVI_API_KEY in environment');
    }
    this.apiKey = key;
  }

  async submitMovie(payload: Json2VideoMoviePayload): Promise<{ projectId: string; raw: any }> {
    const res = await fetch(`${this.baseUrl}/movies`, {
      method: 'POST',
      headers: {
        'x-api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const body = (await res.json().catch(() => null)) as Json2VideoSubmitResponse | null;
    if (!res.ok || !body?.success || !body?.project) {
      const errMsg = body?.message || body?.error || `HTTP ${res.status} from JSON2Video`;
      if (res.status === 401 || /invalid api key/i.test(errMsg)) {
        throw new Error('JSON2Video movie submit failed: Invalid API Key. Please update your JSON2Video key in Connect Motion Engine or set a valid JSONTOVI_API_KEY in .env.local.');
      }
      throw new Error(`JSON2Video movie submit failed: ${errMsg}`);
    }

    return { projectId: body.project, raw: body };
  }

  async getMovieStatus(projectId: string): Promise<Json2VideoStatusResponse> {
    const res = await fetch(`${this.baseUrl}/movies?project=${encodeURIComponent(projectId)}`, {
      method: 'GET',
      headers: {
        'x-api-key': this.apiKey,
      },
    });

    const body = (await res.json().catch(() => null)) as any;
    if (!res.ok) {
      throw new Error(`JSON2Video status check failed (HTTP ${res.status}): ${body?.message || res.statusText}`);
    }

    const status = (body?.movie?.status || body?.status || 'pending').toLowerCase();
    const url = body?.movie?.url || body?.url || null;
    const thumb = body?.movie?.thumbnail || body?.thumbnail_url || null;

    let normalizedStatus: Json2VideoStatusResponse['status'] = 'rendering';
    if (status === 'success' || status === 'done' || status === 'completed') {
      normalizedStatus = 'success';
    } else if (status === 'error' || status === 'failed') {
      normalizedStatus = 'error';
    } else if (status === 'queued' || status === 'pending') {
      normalizedStatus = 'pending';
    }

    return {
      success: normalizedStatus !== 'error',
      status: normalizedStatus,
      url,
      thumbnail_url: thumb,
      message: body?.message,
    };
  }

  /**
   * Downloads the completed video and saves it to the 1-hour ephemeral local storage.
   */
  async downloadToEphemeralStorage(projectId: string, url: string): Promise<{ assetId: string; filePath: string }> {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to download rendered video from JSON2Video: HTTP ${res.status}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    const assetId = `j2v-${projectId.slice(0, 12)}`;
    const meta = saveEphemeralMedia({
      assetId,
      buffer,
      extension: 'mp4',
      kind: 'video',
      mimeType: 'video/mp4',
    });

    return { assetId, filePath: meta.filePath };
  }
}
