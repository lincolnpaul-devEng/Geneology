import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { buildJson2VideoMovie, isJson2VideoConfigured } from '@/lib/creative-engine/json2video';
import {
  saveEphemeralMedia,
  getEphemeralMedia,
  sweepExpiredEphemeralMedia,
  EPHEMERAL_DIR,
} from '@/lib/creative-engine/ephemeral-store';
import { isCloudflareAiConfigured } from '@/lib/creative-engine/cloudflare-ai';
import { VIDEO_MODELS, IMAGE_MODELS, DEFAULT_CONTROLS } from '@/lib/creative-engine/schemas';
import { MODEL_RULES } from '@/lib/arcads/validate';
import { DURATION_RULES } from '@/lib/creative-engine/duration';

describe('JSON2Video & Cloudflare Creative Engine Integration', () => {
  describe('Model Catalog & Defaults', () => {
    it('declares json2video models as active video models', () => {
      expect(VIDEO_MODELS).toContain('json2video-motion-v2');
      expect(VIDEO_MODELS).toContain('json2video-cinematic');
      expect(VIDEO_MODELS).toContain('json2video-viral-ad');
      expect(VIDEO_MODELS).toContain('json2video-story-9x16');
      expect(DEFAULT_CONTROLS.model).toBe('json2video-motion-v2');
    });

    it('declares Cloudflare AI image models', () => {
      expect(IMAGE_MODELS).toContain('@cf/black-forest-labs/flux-1-schnell');
      expect(IMAGE_MODELS).toContain('@cf/stabilityai/stable-diffusion-xl-base-1.0');
    });

    it('defines validation rules and duration rules for all video models', () => {
      for (const m of VIDEO_MODELS) {
        expect(MODEL_RULES[m]).toBeDefined();
        expect(MODEL_RULES[m].aspects.length).toBeGreaterThan(0);
        expect(DURATION_RULES[m]).toBeDefined();
      }
    });
  });

  describe('buildJson2VideoMovie - Control Binding', () => {
    it('binds duration, aspect ratio, and resolution correctly for 9:16 story', () => {
      const movie = buildJson2VideoMovie({
        ...DEFAULT_CONTROLS,
        model: 'json2video-motion-v2',
        aspectRatio: '9:16',
        duration: 12,
        resolution: '720p',
        dialogue: 'Boost your startup efficiency with FounderOS today.',
        onScreenText: 'Scale Faster Now',
        movement: 'slow push-in',
      });

      expect(movie.resolution).toBe('instagram-story');
      expect(movie.quality).toBe('high');
      expect(movie.scenes).toHaveLength(1);

      const scene = movie.scenes[0];
      expect(scene.duration).toBe(12);

      // Check text element
      const textElem = scene.elements.find((el) => el.type === 'text');
      expect(textElem).toBeDefined();
      expect(textElem?.text).toBe('Scale Faster Now');

      // Check voiceover element
      const voiceElem = scene.elements.find((el) => el.type === 'voice');
      expect(voiceElem).toBeDefined();
      expect(voiceElem?.text).toBe('Boost your startup efficiency with FounderOS today.');

      // Check subtitles enabled
      const subtitleElem = movie.elements?.find((el) => el.type === 'subtitles');
      expect(subtitleElem).toBeDefined();
    });

    it('binds 16:9 full-hd aspect ratio and custom resolution', () => {
      const movie = buildJson2VideoMovie({
        ...DEFAULT_CONTROLS,
        aspectRatio: '16:9',
        duration: 8,
        resolution: '720p',
        movement: 'pan',
      });

      expect(movie.resolution).toBe('hd');
      expect(movie.scenes[0].duration).toBe(8);
    });

    it('binds 1:1 squared aspect ratio', () => {
      const movie = buildJson2VideoMovie({
        ...DEFAULT_CONTROLS,
        aspectRatio: '1:1',
        duration: 6,
      });

      expect(movie.resolution).toBe('squared');
      expect(movie.scenes[0].duration).toBe(6);
    });

    it('omits voiceover and subtitles when dialogue is omitted', () => {
      const movie = buildJson2VideoMovie({
        ...DEFAULT_CONTROLS,
        dialogue: 'Some text',
        omitDialogue: true,
      });

      const scene = movie.scenes[0];
      const voiceElem = scene.elements.find((el) => el.type === 'voice');
      expect(voiceElem).toBeUndefined();

      const subtitleElem = movie.elements?.find((el) => el.type === 'subtitles');
      expect(subtitleElem).toBeUndefined();
    });

    it('dynamically constructs scenes from script beats without any unsplash images', () => {
      const movie = buildJson2VideoMovie(
        {
          ...DEFAULT_CONTROLS,
          duration: 15,
        },
        'Dynamic ad script',
        {
          script: {
            id: 'scr_1',
            angleId: 'ang_1',
            framework: 'hook-show-demo-result-verdict',
            controls: { tone: 'casual', visualStyle: 'ugc-raw', pacing: 'normal', targetLength: 15 },
            versions: [],
            approvedVersion: 1,
            createdAt: new Date().toISOString(),
          },
          scriptVersion: {
            n: 1,
            title: 'Test Ad',
            beats: [
              { name: 'Hook', action: 'Show user struggling', spoken: 'Are you tired of slow workflows?', seconds: 4 },
              { name: 'Demo', action: 'Reveal dashboard', spoken: 'Meet the all-in-one console.', seconds: 6 },
              { name: 'CTA', action: 'Click call to action', spoken: 'Start your trial today.', seconds: 5 },
            ],
            createdAt: new Date().toISOString(),
          },
        }
      );

      expect(movie.scenes).toHaveLength(3);
      expect(movie.scenes[0].elements.some((el) => el.type === 'voice' && el.text === 'Are you tired of slow workflows?')).toBe(true);
      expect(movie.scenes[1].elements.some((el) => el.type === 'voice' && el.text === 'Meet the all-in-one console.')).toBe(true);
      expect(movie.scenes[2].elements.some((el) => el.type === 'voice' && el.text === 'Start your trial today.')).toBe(true);

      // Verify ZERO unsplash references anywhere in the payload
      const jsonStr = JSON.stringify(movie);
      expect(jsonStr).not.toContain('unsplash.com');
    });

    it('uses reference images when provided and avoids any stock URLs', () => {
      const movie = buildJson2VideoMovie({
        ...DEFAULT_CONTROLS,
        referenceImages: ['https://storage.example.com/user-product.jpg'],
      });

      expect(movie.scenes).toHaveLength(1);
      const imgElem = movie.scenes[0].elements.find((el) => el.type === 'image');
      expect(imgElem?.src).toBe('https://storage.example.com/user-product.jpg');

      const jsonStr = JSON.stringify(movie);
      expect(jsonStr).not.toContain('unsplash.com');
    });
  });

  describe('Ephemeral 1-Hour Storage Lifecycle', () => {
    const testAssetIds: string[] = [];

    afterEach(() => {
      for (const id of testAssetIds) {
        try {
          const regFile = path.join(EPHEMERAL_DIR, 'registry.json');
          if (fs.existsSync(regFile)) {
            const reg = JSON.parse(fs.readFileSync(regFile, 'utf8'));
            if (reg[id]) {
              if (fs.existsSync(reg[id].filePath)) fs.unlinkSync(reg[id].filePath);
              delete reg[id];
              fs.writeFileSync(regFile, JSON.stringify(reg), 'utf8');
            }
          }
        } catch {}
      }
    });

    it('saves media with 1-hour expiration and returns downloadUrl', () => {
      const buffer = Buffer.from('test mp4 binary data');
      const saved = saveEphemeralMedia({
        buffer,
        extension: 'mp4',
        mimeType: 'video/mp4',
        model: 'json2video-motion-v2',
        kind: 'video',
      });

      testAssetIds.push(saved.assetId);

      expect(saved.assetId).toBeDefined();
      expect(saved.downloadUrl).toBe(`/api/creative-engine/download/${saved.assetId}`);
      expect(saved.expiresAt).toBeGreaterThan(Date.now() + 3500 * 1000); // ~1 hr
      expect(saved.sizeBytes).toBe(buffer.length);

      // Retrieve via getEphemeralMedia
      const retrieved = getEphemeralMedia(saved.assetId);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.mimeType).toBe('video/mp4');
      expect(retrieved?.buffer.toString()).toBe('test mp4 binary data');
    });

    it('returns null for expired media', () => {
      const buffer = Buffer.from('old image data');
      const saved = saveEphemeralMedia({
        buffer,
        extension: 'png',
        mimeType: 'image/png',
        model: '@cf/black-forest-labs/flux-1-schnell',
        kind: 'image',
      });

      testAssetIds.push(saved.assetId);

      // Set expiration in past in registry
      const regFile = path.join(EPHEMERAL_DIR, 'registry.json');
      const reg = JSON.parse(fs.readFileSync(regFile, 'utf8'));
      reg[saved.assetId].expiresAt = Date.now() - 1000;
      fs.writeFileSync(regFile, JSON.stringify(reg), 'utf8');

      const retrieved = getEphemeralMedia(saved.assetId);
      expect(retrieved).toBeNull();
    });

    it('sweeper purges expired files from disk', () => {
      const buffer = Buffer.from('sweepable data');
      const saved = saveEphemeralMedia({
        buffer,
        extension: 'jpg',
        mimeType: 'image/jpeg',
        model: 'test',
        kind: 'image',
      });

      testAssetIds.push(saved.assetId);

      const filePath = saved.filePath;

      // Expire it in registry
      const regFile = path.join(EPHEMERAL_DIR, 'registry.json');
      const reg = JSON.parse(fs.readFileSync(regFile, 'utf8'));
      reg[saved.assetId].expiresAt = Date.now() - 5000;
      fs.writeFileSync(regFile, JSON.stringify(reg), 'utf8');

      // Run sweep
      const count = sweepExpiredEphemeralMedia();
      expect(count).toBeGreaterThanOrEqual(1);

      expect(fs.existsSync(filePath)).toBe(false);
    });
  });

  describe('Configuration Detectors', () => {
    it('detects json2video configuration from env or credentials', () => {
      const orig = process.env.JSONTOVI_API_KEY;
      try {
        process.env.JSONTOVI_API_KEY = 'test_key_123';
        const configured = isJson2VideoConfigured();
        expect(configured).toBe(true);

        delete process.env.JSONTOVI_API_KEY;
        delete process.env.JSON2VIDEO_API_KEY;
        delete process.env.JSONTOVIDEO_API_KEY;
        expect(isJson2VideoConfigured()).toBe(false);
      } finally {
        if (orig) process.env.JSONTOVI_API_KEY = orig;
      }
    });

    it('detects cloudflare configuration when account id and token are provided', () => {
      const origAcc = process.env.CLOUDFLARE_ACCOUNT_ID;
      const origTok = process.env.CLOUDFLARE_API_TOKEN;
      try {
        process.env.CLOUDFLARE_ACCOUNT_ID = 'cf_account_123';
        process.env.CLOUDFLARE_API_TOKEN = 'cf_token_xyz';
        const configured = isCloudflareAiConfigured();
        expect(configured).toBe(true);

        delete process.env.CLOUDFLARE_ACCOUNT_ID;
        expect(isCloudflareAiConfigured()).toBe(false);
      } finally {
        if (origAcc) process.env.CLOUDFLARE_ACCOUNT_ID = origAcc;
        else delete process.env.CLOUDFLARE_ACCOUNT_ID;
        if (origTok) process.env.CLOUDFLARE_API_TOKEN = origTok;
        else delete process.env.CLOUDFLARE_API_TOKEN;
      }
    });
  });
});
