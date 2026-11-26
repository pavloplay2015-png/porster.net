import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import AdmZip from 'adm-zip';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

export interface SecurityFinding {
  file: string;
  reason: string;
  severity: 'high' | 'critical';
}

export interface StoredGameBundle {
  accepted: boolean;
  scanStatus: 'accepted' | 'rejected';
  findings: SecurityFinding[];
  bundleId: string;
  entryUrl: string;
  archiveKey: string;
  fileCount: number;
  totalBytes: number;
  fileList: string[];
  storageMode: 's3' | 'local';
}

const STORAGE_ROOT = path.resolve(process.cwd(), 'storage');
const ARCHIVES_DIR = path.join(STORAGE_ROOT, 'archives');
const EXTRACTED_DIR = path.join(STORAGE_ROOT, 'extracted');
const LOCKS_FILE = path.join(STORAGE_ROOT, 'publish_locks.json');

const BLOCKED_EXTENSIONS = new Set([
  '.exe', '.dll', '.so', '.dylib', '.sh', '.bat', '.cmd', '.ps1',
  '.php', '.py', '.rb', '.pl', '.cgi', '.msi', '.app', '.deb', '.rpm',
  '.vbs', '.scr', '.pif', '.jar', '.com', '.hta'
]);

const SUSPICIOUS_PATTERNS: Array<{ regex: RegExp; reason: string; severity: 'high' | 'critical' }> = [
  { regex: /coinhive|cryptonight|stratum\+tcp/i, reason: 'Unauthorized crypto-mining signature detected', severity: 'critical' },
  { regex: /WScript\.Shell|ActiveXObject/i, reason: 'Windows scripting host / ActiveX execution payload', severity: 'critical' },
  { regex: /eval\s*\(\s*atob\s*\(|new\s+Function\s*\(\s*atob\s*\(/i, reason: 'Obfuscated base64 dynamic payload execution', severity: 'critical' },
  { regex: /document\.cookie/i, reason: 'Attempted browser cookie access / exfiltration pattern', severity: 'high' },
  { regex: /window\.(top|parent)\.(document|localStorage|sessionStorage|location)/i, reason: 'Attempted parent frame DOM or navigation hijack', severity: 'high' },
  { regex: /<script[^>]+src\s*=\s*["']http:\/\//i, reason: 'Insecure unencrypted HTTP remote script injection', severity: 'high' },
  { regex: /<iframe[^>]+(display\s*:\s*none|width\s*=\s*["']?0|height\s*=\s*["']?0)/i, reason: 'Hidden zero-pixel iframe injection detected', severity: 'critical' },
];

const MIME_MAP: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.glsl': 'text/plain; charset=utf-8',
  '.vert': 'text/plain; charset=utf-8',
  '.frag': 'text/plain; charset=utf-8',
};

export function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

export function getMaxUploadBytes(): number {
  const mb = Number(process.env.MAX_GAME_UPLOAD_MB || '100');
  const safeMb = Number.isFinite(mb) && mb > 0 && mb <= 500 ? mb : 100;
  return safeMb * 1024 * 1024;
}

function getS3Client(): { client: S3Client; bucket: string } | null {
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();
  if (!bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }
  const endpoint = process.env.S3_ENDPOINT?.trim() || undefined;
  const region = process.env.S3_REGION?.trim() || 'auto';
  const client = new S3Client({
    region,
    endpoint,
    forcePathStyle: Boolean(endpoint),
    credentials: { accessKeyId, secretAccessKey },
  });
  return { client, bucket };
}

function ensureStorageDirs() {
  fs.mkdirSync(ARCHIVES_DIR, { recursive: true });
  fs.mkdirSync(EXTRACTED_DIR, { recursive: true });
}

function readLocksMap(): Record<string, number> {
  ensureStorageDirs();
  if (!fs.existsSync(LOCKS_FILE)) return {};
  try {
    const raw = fs.readFileSync(LOCKS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function getUserPublishLockUntil(uid: string): number {
  const map = readLocksMap();
  const until = Number(map[uid] || 0);
  if (until > Date.now()) return until;
  return 0;
}

export function setUserPublishLock48h(uid: string): number {
  const map = readLocksMap();
  const until = Date.now() + 48 * 60 * 60 * 1000;
  map[uid] = until;
  fs.writeFileSync(LOCKS_FILE, JSON.stringify(map, null, 2));
  return until;
}

function sanitizeBundleId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean || clean.length > 120) {
    throw new Error('Invalid bundle identifier.');
  }
  return clean;
}

function normalizeArchiveRelativePath(rawName: string): string | null {
  const normalized = rawName.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.endsWith('/')) return null;
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.some((p) => p === '.' || p === '..' || p.includes('\0'))) {
    throw new Error(`Unsafe archive path rejected: ${rawName}`);
  }
  if (parts[0] === '__MACOSX' || parts.some((p) => p === '.DS_Store')) {
    return null;
  }
  return parts.join('/');
}

function stripCommonRootFolder(paths: string[]): boolean {
  if (paths.length === 0) return false;
  if (paths.some((p) => p.toLowerCase() === 'index.html' || p.toLowerCase().endsWith('.html') && !p.includes('/'))) {
    return false;
  }
  const firstSegments = new Set(paths.map((p) => p.split('/')[0]));
  if (firstSegments.size !== 1) return false;
  const rootPrefix = `${Array.from(firstSegments)[0]}/`;
  return paths.some((p) => p.toLowerCase().startsWith(rootPrefix.toLowerCase()) && p.toLowerCase().endsWith('.html'));
}

function scanExtractedFiles(files: Array<{ relPath: string; data: Buffer }>): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  for (const file of files) {
    const ext = path.extname(file.relPath).toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext)) {
      findings.push({
        file: file.relPath,
        reason: `Prohibited executable or server script extension (${ext})`,
        severity: 'critical',
      });
      continue;
    }

    if (['.html', '.htm', '.js', '.mjs', '.svg'].includes(ext)) {
      const content = file.data.toString('utf-8');
      for (const pattern of SUSPICIOUS_PATTERNS) {
        if (pattern.regex.test(content)) {
          findings.push({
            file: file.relPath,
            reason: pattern.reason,
            severity: pattern.severity,
          });
        }
      }
    }
  }
  return findings;
}

export async function storeGameUpload(params: {
  buffer: Buffer;
  originalName: string;
  customBundleId?: string;
}): Promise<StoredGameBundle> {
  ensureStorageDirs();
  const maxBytes = getMaxUploadBytes();
  if (params.buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (params.buffer.length > maxBytes) {
    throw new Error(`Upload exceeds limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`);
  }

  const bundleId = params.customBundleId
    ? sanitizeBundleId(params.customBundleId)
    : `game-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

  const ext = path.extname(params.originalName).toLowerCase();
  const s3 = getS3Client();
  const archiveKey = `archives/${bundleId}/${bundleId}${ext === '.html' || ext === '.htm' ? '.html' : '.zip'}`;

  const extractedFiles: Array<{ relPath: string; data: Buffer }> = [];

  if (ext === '.html' || ext === '.htm') {
    extractedFiles.push({ relPath: 'index.html', data: params.buffer });
  } else if (ext === '.zip') {
    const zip = new AdmZip(params.buffer);
    const entries = zip.getEntries();
    if (entries.length === 0) {
      throw new Error('The ZIP archive does not contain any files.');
    }
    if (entries.length > 2500) {
      throw new Error('Archive exceeds maximum allowed file count (2500 files).');
    }

    const candidates: Array<{ relPath: string; data: Buffer }> = [];
    let totalUncompressed = 0;

    for (const entry of entries) {
      if (entry.isDirectory) continue;
      const relPath = normalizeArchiveRelativePath(entry.entryName);
      if (!relPath) continue;

      const data = entry.getData();
      totalUncompressed += data.length;
      if (totalUncompressed > maxBytes * 3) {
        throw new Error('Extracted game size exceeds safety limit.');
      }
      candidates.push({ relPath, data });
    }

    if (candidates.length === 0) {
      throw new Error('No playable files found inside ZIP archive.');
    }

    const shouldStripRoot = stripCommonRootFolder(candidates.map((c) => c.relPath));
    for (const item of candidates) {
      const finalRel = shouldStripRoot
        ? item.relPath.split('/').slice(1).join('/')
        : item.relPath;
      if (!finalRel) continue;
      extractedFiles.push({ relPath: finalRel, data: item.data });
    }
  } else {
    throw new Error('Unsupported game package format. Upload a .zip archive or a standalone .html file.');
  }

  // Run static security / virus scan across all archive files
  const findings = scanExtractedFiles(extractedFiles);
  if (findings.length > 0) {
    return {
      accepted: false,
      scanStatus: 'rejected',
      findings,
      bundleId,
      entryUrl: '',
      archiveKey: '',
      fileCount: extractedFiles.length,
      totalBytes: 0,
      fileList: extractedFiles.map((f) => f.relPath),
      storageMode: s3 ? 's3' : 'local',
    };
  }

  // Find index.html or first .html file at root
  let entryRel = extractedFiles.find((f) => f.relPath.toLowerCase() === 'index.html')?.relPath;
  if (!entryRel) {
    entryRel = extractedFiles.find((f) => /\.html?$/i.test(f.relPath) && !f.relPath.includes('/'))?.relPath
      || extractedFiles.find((f) => /\.html?$/i.test(f.relPath))?.relPath;
  }
  if (!entryRel) {
    throw new Error('Package must contain at least one .html file inside (e.g. index.html).');
  }

  const bundleExtractDir = path.resolve(EXTRACTED_DIR, bundleId);
  if (!bundleExtractDir.startsWith(EXTRACTED_DIR + path.sep)) {
    throw new Error('Invalid extraction path.');
  }
  fs.rmSync(bundleExtractDir, { recursive: true, force: true });
  fs.mkdirSync(bundleExtractDir, { recursive: true });

  const archiveFilePath = path.resolve(ARCHIVES_DIR, `${bundleId}${ext === '.html' || ext === '.htm' ? '.html' : '.zip'}`);
  if (!archiveFilePath.startsWith(ARCHIVES_DIR + path.sep)) {
    throw new Error('Invalid archive path.');
  }
  fs.writeFileSync(archiveFilePath, params.buffer);

  if (s3) {
    await s3.client.send(new PutObjectCommand({
      Bucket: s3.bucket,
      Key: archiveKey,
      Body: params.buffer,
      ContentType: ext === '.zip' ? 'application/zip' : 'text/html',
    }));
  }

  let totalBytes = 0;
  for (const file of extractedFiles) {
    const normalizedRel = file.relPath.toLowerCase() === 'index.html' ? 'index.html' : file.relPath;
    const destPath = path.resolve(bundleExtractDir, normalizedRel);
    if (!destPath.startsWith(bundleExtractDir + path.sep)) {
      throw new Error(`Path traversal blocked: ${file.relPath}`);
    }
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, file.data);
    totalBytes += file.data.length;

    if (s3) {
      await s3.client.send(new PutObjectCommand({
        Bucket: s3.bucket,
        Key: `extracted/${bundleId}/${normalizedRel}`,
        Body: file.data,
        ContentType: getMimeType(normalizedRel),
      }));
    }
  }

  return {
    accepted: true,
    scanStatus: 'accepted',
    findings: [],
    bundleId,
    entryUrl: `/play-assets/${bundleId}/${entryRel}`,
    archiveKey,
    fileCount: extractedFiles.length,
    totalBytes,
    fileList: extractedFiles.map((f) => f.relPath),
    storageMode: s3 ? 's3' : 'local',
  };
}

export async function readExtractedGameFile(bundleIdRaw: string, relPathRaw: string): Promise<{ data: Buffer; contentType: string } | null> {
  const bundleId = sanitizeBundleId(bundleIdRaw);
  const cleanRel = (relPathRaw || 'index.html').replace(/\\/g, '/').replace(/^\/+/, '');
  const bundleDir = path.resolve(EXTRACTED_DIR, bundleId);
  if (!bundleDir.startsWith(EXTRACTED_DIR + path.sep)) {
    return null;
  }
  const targetFile = path.resolve(bundleDir, cleanRel || 'index.html');
  if (!targetFile.startsWith(bundleDir + path.sep) && targetFile !== path.join(bundleDir, 'index.html')) {
    return null;
  }

  if (fs.existsSync(targetFile) && fs.statSync(targetFile).isFile()) {
    return {
      data: fs.readFileSync(targetFile),
      contentType: getMimeType(targetFile),
    };
  }

  const s3 = getS3Client();
  if (s3) {
    try {
      const resp = await s3.client.send(new GetObjectCommand({
        Bucket: s3.bucket,
        Key: `extracted/${bundleId}/${cleanRel || 'index.html'}`,
      }));
      if (resp.Body) {
        const chunks: Uint8Array[] = [];
        for await (const chunk of resp.Body as AsyncIterable<Uint8Array>) {
          chunks.push(chunk);
        }
        const data = Buffer.concat(chunks);
        fs.mkdirSync(path.dirname(targetFile), { recursive: true });
        fs.writeFileSync(targetFile, data);
        return {
          data,
          contentType: getMimeType(cleanRel || 'index.html'),
        };
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function getArchiveDownloadPath(bundleIdRaw: string): { filePath: string; downloadName: string } | null {
  const bundleId = sanitizeBundleId(bundleIdRaw);
  const zipPath = path.resolve(ARCHIVES_DIR, `${bundleId}.zip`);
  if (zipPath.startsWith(ARCHIVES_DIR + path.sep) && fs.existsSync(zipPath)) {
    return { filePath: zipPath, downloadName: `${bundleId}.zip` };
  }
  const htmlPath = path.resolve(ARCHIVES_DIR, `${bundleId}.html`);
  if (htmlPath.startsWith(ARCHIVES_DIR + path.sep) && fs.existsSync(htmlPath)) {
    return { filePath: htmlPath, downloadName: `${bundleId}.html` };
  }
  return null;
}

export function writeSeedBundleIfMissing(bundleId: string, htmlContent: string): StoredGameBundle {
  ensureStorageDirs();
  const safeId = sanitizeBundleId(bundleId);
  const bundleDir = path.resolve(EXTRACTED_DIR, safeId);
  const indexFile = path.join(bundleDir, 'index.html');
  const archiveFile = path.join(ARCHIVES_DIR, `${safeId}.zip`);

  if (!fs.existsSync(indexFile) || !fs.existsSync(archiveFile)) {
    fs.mkdirSync(bundleDir, { recursive: true });
    fs.writeFileSync(indexFile, htmlContent, 'utf-8');
    const zip = new AdmZip();
    zip.addFile('index.html', Buffer.from(htmlContent, 'utf-8'));
    zip.writeZip(archiveFile);
  }

  const stat = fs.statSync(indexFile);
  return {
    accepted: true,
    scanStatus: 'accepted',
    findings: [],
    bundleId: safeId,
    entryUrl: `/play-assets/${safeId}/index.html`,
    archiveKey: `archives/${safeId}/${safeId}.zip`,
    fileCount: 1,
    totalBytes: stat.size,
    fileList: ['index.html'],
    storageMode: 'local',
  };
}
