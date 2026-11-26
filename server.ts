import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import { z } from 'zod';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import {
  getArchiveDownloadPath,
  getMaxUploadBytes,
  getUserPublishLockUntil,
  readExtractedGameFile,
  setUserPublishLock48h,
  storeGameUpload,
} from './server/storage.ts';
import { ensureSeedGamesExtracted } from './server/seedGames.ts';

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}
const adminAuth = getAuth();

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

const requireFirebaseAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Verified email required to publish content.' });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

const builtInCatalog = ensureSeedGamesExtracted();

const gameUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: getMaxUploadBytes(),
    files: 1,
  },
});

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 35 * 1024 * 1024,
    files: 1,
  },
});

const uploadMetaSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    maxUploadMb: Math.round(getMaxUploadBytes() / (1024 * 1024)),
    storageMode: process.env.S3_BUCKET ? 's3' : 'local',
  });
});

app.get('/api/catalog/built-in', (_req, res) => {
  res.json({ games: builtInCatalog });
});

app.get('/api/games/lock-status', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
  const lockedUntilMs = getUserPublishLockUntil(req.user!.uid);
  res.json({ lockedUntilMs });
});

// Upload, security-scan, and extract HTML5 game (.zip or .html)
app.post(
  '/api/games/upload',
  requireFirebaseAuth,
  (req, res, next) => {
    gameUpload.single('bundle')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({
            error: `Game package exceeds maximum size limit of ${Math.round(getMaxUploadBytes() / (1024 * 1024))} MB.`,
          });
          return;
        }
        res.status(400).json({ error: err.message || 'Upload failed.' });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const uid = req.user!.uid;
      const existingLock = getUserPublishLockUntil(uid);
      if (existingLock > Date.now()) {
        res.status(423).json({
          error: 'Publishing is temporarily locked for 48 hours due to a prior security scan rejection.',
          lockedUntilMs: existingLock,
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'Please select a .zip archive or .html file to upload.' });
        return;
      }
      const parsedMeta = uploadMetaSchema.safeParse(req.body);
      if (!parsedMeta.success) {
        res.status(400).json({ error: 'Invalid upload metadata.' });
        return;
      }

      const stored = await storeGameUpload({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
      });

      if (!stored.accepted) {
        const lockedUntilMs = setUserPublishLock48h(uid);
        res.status(422).json({
          accepted: false,
          scanStatus: 'rejected',
          findings: stored.findings,
          lockedUntilMs,
          error: 'Security check canceled: suspicious or prohibited content found. Publishing locked for 48 hours.',
        });
        return;
      }

      res.status(201).json(stored);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to extract HTML5 game package.';
      res.status(400).json({ error: message });
    }
  }
);

// Download archive (.zip or .html) for local play
app.get('/api/games/download/:bundleId', (req, res) => {
  try {
    const info = getArchiveDownloadPath(req.params.bundleId);
    if (!info) {
      res.status(404).json({ error: 'Game package archive not found.' });
      return;
    }
    res.download(info.filePath, info.downloadName);
  } catch {
    res.status(400).json({ error: 'Invalid game package ID.' });
  }
});

// Upload custom cover, logo, or trailer video
const MEDIA_DIR = path.resolve(process.cwd(), 'storage', 'covers');
fs.mkdirSync(MEDIA_DIR, { recursive: true });

app.post(
  '/api/covers/upload',
  requireFirebaseAuth,
  mediaUpload.single('cover'),
  (req: AuthenticatedRequest, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'No media file provided.' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.svg', '.mp4', '.webm'].includes(ext)) {
      res.status(400).json({ error: 'Allowed media formats: PNG, JPG, WEBP, SVG, MP4, WEBM.' });
      return;
    }
    const fileName = `media-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const destPath = path.resolve(MEDIA_DIR, fileName);
    if (!destPath.startsWith(MEDIA_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file path.' });
      return;
    }
    fs.writeFileSync(destPath, req.file.buffer);
    res.status(201).json({ coverUrl: `/api/covers/${fileName}` });
  }
);

app.get('/api/covers/:fileName', (req, res) => {
  const safeName = path.basename(req.params.fileName);
  const target = path.resolve(MEDIA_DIR, safeName);
  if (!target.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(target)) {
    res.status(404).end();
    return;
  }
  res.sendFile(target);
});

// Serve extracted HTML5 game files WITHOUT frame-ancestors restriction so iframe works inside AI Studio preview too
app.get('/play-assets/:bundleId', (req, res) => {
  res.redirect(302, `/play-assets/${encodeURIComponent(req.params.bundleId)}/index.html`);
});

app.get('/play-assets/:bundleId/*', async (req, res) => {
  try {
    const bundleId = req.params.bundleId;
    const relPath = (req.params as Record<string, string>)[0] || 'index.html';
    const asset = await readExtractedGameFile(bundleId, relPath);
    if (!asset) {
      res.status(404).send('Game asset not found.');
      return;
    }
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.removeHeader('X-Frame-Options');
    res.send(asset.data);
  } catch {
    res.status(400).send('Invalid game asset request.');
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Porster server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
