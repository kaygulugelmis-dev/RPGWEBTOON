/**
 * Webtoon RPG Studio — Tek Tıkla Unified Launcher, Sistem Teşhis & GitHub Güncelleyici (Port 3848)
 * Sıfır harici npm bağımlılığı — yalnızca Node.js 22+ yerleşik modülleri.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mergeSillyTavernSettings } from './merge-st-settings.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LAUNCHER_PORT = Number(process.env.LAUNCHER_PORT || 3848);
const CONFIG_PATH = path.join(__dirname, 'launcher-config.json');
const VERSION_PATH = path.join(__dirname, 'version.json');
const SIDECAR_DB_PATH = path.join(__dirname, 'sidecar-data', 'sidecar-db.json');

const CORE_FILES_FOR_ST_ROOT = [
  'sidecar-server.mjs',
  'sidecar-ui.mjs',
  'launcher.mjs',
  'launcher-host.cs',
  'merge-st-settings.mjs',
  'WebtoonRPG_Launcher.cmd',
  'baslat.bat',
  'version.json',
  '.gitignore',
  'github_yayinla.cmd',
];

const ST_EXT_FILES = ['index.js', 'manifest.json'];

function readVersionMeta() {
  try {
    return JSON.parse(fs.readFileSync(VERSION_PATH, 'utf8'));
  } catch {
    return {
      version: '6.10.0',
      releasedAt: '2026-12-08',
      defaultRepoOwner: 'kaygulugelmis-dev',
      defaultRepoName: 'RPGWEBTOON',
      defaultBranch: 'main',
      notes: '',
    };
  }
}

function getLocalLanIpv4List() {
  const ips = [];
  try {
    const nets = os.networkInterfaces();
    for (const entries of Object.values(nets || {})) {
      for (const info of entries || []) {
        if (info && info.family === 'IPv4' && !info.internal && info.address) {
          ips.push(info.address);
        }
      }
    }
  } catch {}
  return ips;
}

function execAsync(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: opts.timeout || 15000, cwd: opts.cwd || __dirname, windowsHide: true }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        code: err && typeof err.code === 'number' ? err.code : 0,
        stdout: String(stdout || '').trim(),
        stderr: String(stderr || '').trim(),
        error: err ? err.message : '',
      });
    });
  });
}

const DEFAULT_COMFY_DIR = 'E:\\AIMODEL\\ComfyUI_windows_portable';
const DEFAULT_COMFY_SCRIPT = 'advanced\\run_nvidia_gpu_fast_fp16_accumulation.bat';

function stripSurroundingQuotes(v) {
  return String(v || '').trim().replace(/^["']+|["']+$/g, '');
}

function normalizeComfyPaths(rawDir, rawScript) {
  let comfyUiDir = stripSurroundingQuotes(rawDir).replace(/[\\/]+$/, '');
  if (/^[a-zA-Z]:$/.test(comfyUiDir)) comfyUiDir += '\\';
  let comfyLaunchScript = stripSurroundingQuotes(rawScript);

  if (comfyUiDir && /[\\/]advanced$/i.test(comfyUiDir)) {
    const parent = path.dirname(comfyUiDir);
    if (fs.existsSync(path.join(parent, 'ComfyUI')) || fs.existsSync(path.join(parent, 'python_embeded'))) {
      comfyUiDir = parent;
      if (comfyLaunchScript && !/[\\/]/.test(comfyLaunchScript)) {
        comfyLaunchScript = path.join('advanced', comfyLaunchScript);
      }
    }
  }

  return { comfyUiDir, comfyLaunchScript };
}

function autoDetectPaths() {
  const detected = {
    sillyTavernDir: '',
    comfyUiDir: '',
    comfyLaunchScript: DEFAULT_COMFY_SCRIPT,
    lmStudioPath: '',
  };

  const home = os.homedir();
  const localApp = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const progFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const parentDir = path.resolve(__dirname, '..');

  const stCandidates = [
    parentDir,
    __dirname,
    'E:\\AIMODEL\\SillyTavern',
    'D:\\AIMODEL\\SillyTavern',
    'C:\\AIMODEL\\SillyTavern',
    'E:\\SillyTavern',
    'D:\\SillyTavern',
    'C:\\SillyTavern',
    path.join(home, 'Desktop', 'SillyTavern'),
    path.join(home, 'Documents', 'SillyTavern'),
  ];

  for (const c of stCandidates) {
    if (c && fs.existsSync(path.join(c, 'server.js')) && fs.existsSync(path.join(c, 'public', 'scripts', 'extensions'))) {
      detected.sillyTavernDir = c;
      break;
    }
  }

  const comfyCandidates = [
    DEFAULT_COMFY_DIR,
    'E:\\AIMODEL\\ComfyUI',
    'D:\\AIMODEL\\ComfyUI_windows_portable',
    'D:\\AIMODEL\\ComfyUI',
    'C:\\AIMODEL\\ComfyUI_windows_portable',
    'C:\\ComfyUI_windows_portable',
    'E:\\ComfyUI_windows_portable',
    'E:\\ComfyUI',
    'D:\\ComfyUI',
    path.join(home, 'Desktop', 'ComfyUI_windows_portable'),
    path.join(home, 'Documents', 'ComfyUI'),
  ];

  const comfyScripts = [
    DEFAULT_COMFY_SCRIPT,
    'run_nvidia_gpu_fast_fp16_accumulation.bat',
    'run_nvidia_gpu.bat',
    'run_cpu.bat',
    'main.py',
  ];
  for (const c of comfyCandidates) {
    if (!c || !fs.existsSync(c)) continue;
    const foundScript = comfyScripts.find((s) => fs.existsSync(path.join(c, s)));
    if (foundScript || fs.existsSync(path.join(c, 'ComfyUI', 'main.py'))) {
      detected.comfyUiDir = c;
      detected.comfyLaunchScript = foundScript || 'ComfyUI\\main.py';
      break;
    }
  }

  const lmsCandidates = [
    path.join(localApp, 'Programs', 'LM Studio', 'LM Studio.exe'),
    path.join(localApp, 'LM-Studio', 'LM Studio.exe'),
    path.join(progFiles, 'LM Studio', 'LM Studio.exe'),
    path.join(home, '.lmstudio', 'bin', 'lms.exe'),
  ];
  for (const l of lmsCandidates) {
    if (l && fs.existsSync(l)) {
      detected.lmStudioPath = l;
      break;
    }
  }

  return detected;
}

const DEFAULT_REPO_OWNER = 'kaygulugelmis-dev';
const DEFAULT_REPO_NAME = 'RPGWEBTOON';

function normalizeGithubRepoFields(ownerRaw, repoRaw) {
  let owner = String(ownerRaw || '').trim();
  let repo = String(repoRaw || '').trim();
  const combined = /^https?:\/\/github\.com\//i.test(repo) ? repo : /^https?:\/\/github\.com\//i.test(owner) ? owner : '';
  if (combined) {
    const parts = combined.replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').split('/').filter(Boolean);
    if (parts.length >= 2) {
      owner = parts[0];
      repo = parts[1];
    }
  } else if (repo.includes('/')) {
    const parts = repo.replace(/\.git$/i, '').split('/').filter(Boolean);
    if (parts.length >= 2) {
      owner = parts[0];
      repo = parts[1];
    }
  } else if (owner.includes('/')) {
    const parts = owner.replace(/\.git$/i, '').split('/').filter(Boolean);
    if (parts.length >= 2) {
      owner = parts[0];
      repo = parts[1];
    }
  }
  return {
    repoOwner: owner || DEFAULT_REPO_OWNER,
    repoName: repo.replace(/\.git$/i, '') || DEFAULT_REPO_NAME,
  };
}

function readLauncherConfig() {
  const ver = readVersionMeta();
  const detected = autoDetectPaths();
  const base = {
    sillyTavernDir: detected.sillyTavernDir || 'E:\\AIMODEL\\SillyTavern',
    comfyUiDir: detected.comfyUiDir || DEFAULT_COMFY_DIR,
    comfyLaunchScript: detected.comfyLaunchScript || DEFAULT_COMFY_SCRIPT,
    lmStudioPath: detected.lmStudioPath || '',
    sillyTavernUrl: 'http://127.0.0.1:8000',
    sidecarUrl: 'http://127.0.0.1:3847',
    comfyUrl: 'http://127.0.0.1:8188',
    lmStudioUrl: 'http://127.0.0.1:1234',
    repoOwner: ver.defaultRepoOwner || DEFAULT_REPO_OWNER,
    repoName: ver.defaultRepoName || DEFAULT_REPO_NAME,
    branch: ver.defaultBranch || 'main',
    autoOpenSt: true,
    comfyScriptMigratedV604: true,
    repoMigratedV605: true,
  };

  if (!fs.existsSync(CONFIG_PATH)) {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(base, null, 2), 'utf8');
    return base;
  }

  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    const norm = normalizeComfyPaths(
      raw.comfyUiDir ? raw.comfyUiDir : base.comfyUiDir,
      raw.comfyLaunchScript || base.comfyLaunchScript
    );
    let comfyUiDir = norm.comfyUiDir || base.comfyUiDir;
    let comfyLaunchScript = norm.comfyLaunchScript || base.comfyLaunchScript;
    let needsPersist = false;

    const preferredFull = path.join(comfyUiDir, DEFAULT_COMFY_SCRIPT);
    if (!raw.comfyScriptMigratedV604) {
      if (
        fs.existsSync(preferredFull) &&
        (!raw.comfyLaunchScript ||
          raw.comfyLaunchScript === 'run_nvidia_gpu.bat' ||
          raw.comfyLaunchScript === 'run_nvidia_gpu_fast_fp16_accumulation.bat')
      ) {
        comfyLaunchScript = DEFAULT_COMFY_SCRIPT;
      }
      needsPersist = true;
    }

    const ghNorm = normalizeGithubRepoFields(
      raw.repoOwner !== undefined ? raw.repoOwner : base.repoOwner,
      raw.repoName || base.repoName
    );
    let repoOwner = ghNorm.repoOwner;
    let repoName = ghNorm.repoName;

    if (!raw.repoMigratedV605) {
      if (!raw.repoName || raw.repoName === 'RPG' || raw.repoName === 'sillytavern-webtoon-rpg') {
        repoName = ver.defaultRepoName || DEFAULT_REPO_NAME;
      }
      if (!raw.repoOwner) {
        repoOwner = ver.defaultRepoOwner || DEFAULT_REPO_OWNER;
      }
      needsPersist = true;
    }

    const merged = {
      ...base,
      ...raw,
      sillyTavernDir: raw.sillyTavernDir || base.sillyTavernDir,
      comfyUiDir,
      comfyLaunchScript,
      lmStudioPath: raw.lmStudioPath !== undefined ? raw.lmStudioPath : base.lmStudioPath,
      repoOwner,
      repoName,
      branch: raw.branch || base.branch,
      comfyScriptMigratedV604: true,
      repoMigratedV605: true,
    };

    if (needsPersist) {
      try {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8');
      } catch {
        // ignore write errors
      }
    }
    return merged;
  } catch {
    return base;
  }
}

function writeLauncherConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}

const services = {
  sidecar: { id: 'sidecar', label: 'Sidecar Orkestratör (:3847)', proc: null, status: 'stopped', pid: null, startedAt: null, logs: [] },
  comfyui: { id: 'comfyui', label: 'ComfyUI Görsel Motoru (:8188)', proc: null, status: 'stopped', pid: null, startedAt: null, logs: [] },
  lmstudio: { id: 'lmstudio', label: 'LM Studio LLM Sunucusu (:1234)', proc: null, status: 'stopped', pid: null, startedAt: null, logs: [] },
  sillytavern: { id: 'sillytavern', label: 'SillyTavern (:8000)', proc: null, status: 'stopped', pid: null, startedAt: null, logs: [] },
};

function appendServiceLog(id, line) {
  const svc = services[id];
  if (!svc) return;
  const ts = new Date().toLocaleTimeString('tr-TR', { hour12: false });
  const text = String(line || '').replace(/\r/g, '').trim();
  if (!text) return;
  for (const part of text.split('\n')) {
    if (!part.trim()) continue;
    svc.logs.push(`[${ts}] ${part}`);
  }
  if (svc.logs.length > 220) {
    svc.logs = svc.logs.slice(-220);
  }
}

async function probeUrl(url, timeoutMs = 1500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return { reachable: res.ok || res.status < 500, ok: res.ok, status: res.status };
  } catch (err) {
    return { reachable: false, ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonSafe(url, timeoutMs = 2000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch (err) {
    return { ok: false, data: null, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

function attachProcessStreams(id, child) {
  const svc = services[id];
  svc.proc = child;
  svc.pid = child.pid || null;
  svc.status = 'running';
  svc.startedAt = new Date().toISOString();

  child.stdout?.on('data', (chunk) => appendServiceLog(id, chunk.toString('utf8')));
  child.stderr?.on('data', (chunk) => appendServiceLog(id, chunk.toString('utf8')));

  child.on('exit', (code, signal) => {
    appendServiceLog(id, `Süreç kapandı (kod=${code ?? 'yok'}, sinyal=${signal ?? 'yok'})`);
    svc.proc = null;
    svc.pid = null;
    svc.status = 'stopped';
  });
}

async function waitUntilReachable(url, maxMs = 10000) {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const p = await probeUrl(url, 1000);
    if (p.reachable) return true;
    await new Promise((r) => setTimeout(r, 650));
  }
  return false;
}

async function waitForServiceReady(id, url, maxMs = 25000) {
  const svc = services[id];
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const p = await probeUrl(url, 1000);
    if (p.reachable) return { reachable: true, exitedEarly: false };
    if (svc && svc.status === 'stopped') {
      return { reachable: false, exitedEarly: true };
    }
    await new Promise((r) => setTimeout(r, 650));
  }
  return { reachable: false, exitedEarly: Boolean(svc && svc.status === 'stopped') };
}

function splitWindowsCmdArgs(line) {
  const args = [];
  let cur = '';
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (cur.length > 0) {
        args.push(cur);
        cur = '';
      }
      continue;
    }
    cur += ch;
  }
  if (cur.length > 0) args.push(cur);
  return args;
}

function isAbsoluteWindowsOrPosix(p) {
  return path.isAbsolute(p) || /^[a-zA-Z]:[\\/]/.test(p) || p.startsWith('\\\\');
}

function resolveComfyScriptTarget(cfg) {
  const norm = normalizeComfyPaths(cfg.comfyUiDir || DEFAULT_COMFY_DIR, cfg.comfyLaunchScript || DEFAULT_COMFY_SCRIPT);
  const comfyDir = norm.comfyUiDir || DEFAULT_COMFY_DIR;
  const scriptRel = norm.comfyLaunchScript || DEFAULT_COMFY_SCRIPT;

  const candidates = [];
  if (isAbsoluteWindowsOrPosix(scriptRel)) {
    candidates.push(scriptRel);
  } else {
    candidates.push(path.join(comfyDir, scriptRel));
    candidates.push(path.join(comfyDir, 'advanced', path.basename(scriptRel)));
    candidates.push(path.join(path.dirname(comfyDir), scriptRel));
    candidates.push(path.join(comfyDir, DEFAULT_COMFY_SCRIPT));
  }

  const found = candidates.find((p) => p && fs.existsSync(p));
  return {
    comfyDir,
    scriptRel,
    scriptFull: found || candidates[0],
    exists: Boolean(found),
  };
}

function parseComfyBatLaunch(batText, scriptDir, comfyDir) {
  const extraEnv = {};
  const lines = String(batText || '').split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^(@?echo\b|rem\b|::|pause\b|title\b|setlocal\b|endlocal\b|if\b)/i.test(line)) continue;

    const setMatch = line.match(/^set\s+"?([A-Za-z_][A-Za-z0-9_]*)=(.*?)"?$/i);
    if (setMatch) {
      extraEnv[setMatch[1]] = setMatch[2].replace(/%~dp0/gi, scriptDir + path.sep);
      continue;
    }

    if (!/python(?:\.exe)?/i.test(line) || !/main\.py/i.test(line)) continue;

    const expanded = line.replace(/%~dp0/gi, scriptDir + path.sep);
    let tokens = splitWindowsCmdArgs(expanded);
    if (tokens.length > 1 && /^call$/i.test(tokens[0])) {
      tokens = tokens.slice(1);
    }
    if (tokens.length < 2) continue;

    const rawPy = tokens[0];
    const mainIdx = tokens.findIndex((t, idx) => idx > 0 && /(?:^|[\\/])main\.py$/i.test(t));
    if (mainIdx < 1) continue;

    const resolveFromBat = (p) => {
      if (isAbsoluteWindowsOrPosix(p)) return p;
      const relScript = path.resolve(scriptDir, p);
      if (fs.existsSync(relScript)) return relScript;
      const relComfy = comfyDir ? path.resolve(comfyDir, p) : '';
      if (relComfy && fs.existsSync(relComfy)) return relComfy;
      return relScript;
    };

    let pythonExe = rawPy;
    if (/[\\/.]/.test(rawPy)) {
      pythonExe = resolveFromBat(rawPy);
    } else if (comfyDir && fs.existsSync(path.join(comfyDir, 'python_embeded', 'python.exe'))) {
      pythonExe = path.join(comfyDir, 'python_embeded', 'python.exe');
    }

    const mainPy = resolveFromBat(tokens[mainIdx]);
    const preArgs = tokens.slice(1, mainIdx);
    const postArgs = tokens.slice(mainIdx + 1);
    if (!postArgs.some((a) => /^--enable-cors-header(?:=|$)/i.test(a))) {
      postArgs.push('--enable-cors-header', '*');
    }
    if (!postArgs.some((a) => /^--(reserve-vram|lowvram|novram)(?:=|$)/i.test(a))) {
      // Reserve 3.5 GB VRAM headroom so 16GB GPUs (e.g. RTX 5080) immediately offload the 8.7 GB Qwen3-VL-8B text encoder before loading the 7.12 GB Qwen-Image-2.1 UNet!
      postArgs.push('--reserve-vram', '3.5');
    }

    const portableRoot = path.basename(path.dirname(mainPy)).toLowerCase() === 'comfyui'
      ? path.dirname(path.dirname(mainPy))
      : scriptDir;

    return {
      pythonExe,
      mainPy,
      args: [...preArgs, mainPy, ...postArgs],
      cwd: fs.existsSync(portableRoot) ? portableRoot : scriptDir,
      extraEnv,
      filesExist: fs.existsSync(pythonExe) && fs.existsSync(mainPy),
    };
  }

  return null;
}

async function startService(id) {
  const cfg = readLauncherConfig();
  const svc = services[id];
  if (!svc) throw new Error(`Bilinmeyen servis: ${id}`);
  if (svc.proc && svc.status === 'running') {
    return { ok: true, alreadyRunning: true };
  }

  if (id === 'sidecar') {
    const probe = await probeUrl(`${cfg.sidecarUrl}/health`, 1000);
    if (probe.ok) {
      appendServiceLog('sidecar', 'Port 3847 zaten dışarıdan çalışıyor.');
      return { ok: true, external: true };
    }
    const sidecarEntry = path.join(__dirname, 'sidecar-server.mjs');
    if (!fs.existsSync(sidecarEntry)) {
      throw new Error(`sidecar-server.mjs bulunamadı: ${sidecarEntry}`);
    }
    const child = spawn(process.execPath, [sidecarEntry], {
      cwd: __dirname,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    attachProcessStreams('sidecar', child);
    await waitUntilReachable(`${cfg.sidecarUrl}/health`, 7000);
    return { ok: true, pid: child.pid };
  }

  if (id === 'comfyui') {
    const probe = await probeUrl(`${cfg.comfyUrl}/system_stats`, 1000);
    if (probe.reachable) {
      appendServiceLog('comfyui', 'ComfyUI (:8188) zaten çalışıyor.');
      return { ok: true, external: true };
    }

    const target = resolveComfyScriptTarget(cfg);
    if (!target.scriptFull || (!target.comfyDir && !isAbsoluteWindowsOrPosix(target.scriptRel))) {
      throw new Error('ComfyUI klasörü bulunamadı. Yollar sekmesinden ComfyUI klasörünü veya başlatma dosyasını seçin.');
    }
    if (!target.exists) {
      throw new Error(`ComfyUI başlatma dosyası bulunamadı: ${target.scriptFull}`);
    }

    const scriptFull = target.scriptFull;
    const scriptDir = path.dirname(scriptFull);
    let comfyCwd = target.comfyDir && fs.existsSync(target.comfyDir) ? target.comfyDir : scriptDir;
    let batText = '';
    if (/\.(bat|cmd)$/i.test(scriptFull)) {
      try {
        batText = fs.readFileSync(scriptFull, 'utf8');
      } catch {
        // ignore
      }
      if (/\.\.[\\/](python_embeded|ComfyUI)/i.test(batText)) {
        comfyCwd = scriptDir;
      } else {
        const candidates = [comfyCwd, scriptDir, path.dirname(scriptDir)];
        const matchedRoot = candidates.find((dir) => dir && (fs.existsSync(path.join(dir, 'python_embeded')) || fs.existsSync(path.join(dir, 'ComfyUI'))));
        if (matchedRoot) comfyCwd = matchedRoot;
      }
    }

    let child;
    const parsedBat = /\.(bat|cmd)$/i.test(scriptFull)
      ? parseComfyBatLaunch(batText, scriptDir, target.comfyDir)
      : null;

    if (parsedBat && parsedBat.filesExist) {
      appendServiceLog('comfyui', `Başlatma betiği okundu: ${scriptFull}`);
      appendServiceLog('comfyui', `Doğrudan Python başlatılıyor: "${parsedBat.pythonExe}" ${parsedBat.args.join(' ')}`);
      child = spawn(parsedBat.pythonExe, parsedBat.args, {
        cwd: parsedBat.cwd,
        env: { ...process.env, ...parsedBat.extraEnv, PYTHONUNBUFFERED: '1' },
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else if (process.platform === 'win32' && /\.(bat|cmd)$/i.test(scriptFull)) {
      const hasCorsFlag = /--enable-cors-header/i.test(batText);
      const hasReserveFlag = /--(reserve-vram|lowvram)/i.test(batText);
      const extraFlags = [
        !hasCorsFlag ? '--enable-cors-header "*"' : '',
        !hasReserveFlag ? '--reserve-vram 3.5' : '',
      ].filter(Boolean).join(' ');
      const rawCmd = extraFlags
        ? `"call "${scriptFull}" ${extraFlags}"`
        : `"call "${scriptFull}""`;
      appendServiceLog('comfyui', `Batch betiği başlatılıyor (cmd.exe): ${scriptFull} (cwd=${comfyCwd})`);
      child = spawn('cmd.exe', ['/d', '/s', '/c', rawCmd], {
        cwd: comfyCwd,
        env: { ...process.env, PYTHONUNBUFFERED: '1' },
        windowsHide: true,
        windowsVerbatimArguments: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else if (/\.py$/i.test(scriptFull)) {
      const pyWin = path.join(comfyCwd, 'python_embeded', 'python.exe');
      const pyCmd = fs.existsSync(pyWin) ? pyWin : 'python';
      appendServiceLog('comfyui', `Python betiği başlatılıyor: "${pyCmd}" "${scriptFull}" --enable-cors-header * --reserve-vram 3.5`);
      child = spawn(pyCmd, [scriptFull, '--enable-cors-header', '*', '--reserve-vram', '3.5'], {
        cwd: comfyCwd,
        env: { ...process.env, PYTHONUNBUFFERED: '1' },
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else {
      appendServiceLog('comfyui', `Çalıştırılıyor: ${scriptFull}`);
      child = spawn(scriptFull, ['--enable-cors-header', '*'], {
        cwd: comfyCwd,
        env: { ...process.env, PYTHONUNBUFFERED: '1' },
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    }

    let exitCode = null;
    let spawnError = null;
    child.on('error', (err) => {
      spawnError = err;
      appendServiceLog('comfyui', `Süreç başlatma hatası: ${err.message}`);
      svc.proc = null;
      svc.pid = null;
      svc.status = 'stopped';
    });
    child.on('exit', (code) => {
      exitCode = code;
    });

    attachProcessStreams('comfyui', child);
    const waitRes = await waitForServiceReady('comfyui', `${cfg.comfyUrl}/system_stats`, 25000);

    if (spawnError || waitRes.exitedEarly) {
      const tail = svc.logs.slice(-6).join(' | ');
      throw new Error(`ComfyUI başlatılamadan kapandı (kod=${exitCode ?? '?'}): ${spawnError?.message || tail || 'Log çıktısı yok'}`);
    }
    if (!waitRes.reachable) {
      appendServiceLog('comfyui', 'ComfyUI arka planda yüklenmeye devam ediyor (:8188 henüz yanıt vermedi).');
      return { ok: true, starting: true, pid: child.pid };
    }
    return { ok: true, pid: child.pid };
  }

  if (id === 'lmstudio') {
    const probe = await probeUrl(`${cfg.lmStudioUrl}/api/v0/models`, 1200);
    if (probe.ok) {
      appendServiceLog('lmstudio', 'LM Studio (:1234) zaten aktif.');
      return { ok: true, external: true };
    }
    const lmsRes = await execAsync('lms', ['server', 'start', '--cors'], { timeout: 12000 });
    if (lmsRes.ok) {
      appendServiceLog('lmstudio', lmsRes.stdout || 'lms server start çalıştırıldı.');
      await waitUntilReachable(`${cfg.lmStudioUrl}/api/v0/models`, 8000);
      return { ok: true, cli: true };
    }
    if (cfg.lmStudioPath && fs.existsSync(cfg.lmStudioPath)) {
      const child = spawn(cfg.lmStudioPath, [], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      });
      child.unref();
      appendServiceLog('lmstudio', `LM Studio başlatıldı: ${cfg.lmStudioPath} (Developer -> Start Server açık olduğundan emin olun).`);
      return { ok: true, pid: child.pid };
    }
    throw new Error('LM Studio CLI (lms) veya exe bulunamadı. LM Studio uygulamasını manuel açıp Start Server butonuna basın.');
  }

  if (id === 'sillytavern') {
    const probe = await probeUrl(`${cfg.sillyTavernUrl}/`, 1000);
    if (probe.reachable) {
      appendServiceLog('sillytavern', 'SillyTavern (:8000) zaten açık.');
      return { ok: true, external: true };
    }
    if (!cfg.sillyTavernDir || !fs.existsSync(cfg.sillyTavernDir)) {
      throw new Error('SillyTavern klasörü bulunamadı. Yollar sekmesinden yolu doğrulayın.');
    }
    const stServer = path.join(cfg.sillyTavernDir, 'server.js');
    const stBat = path.join(cfg.sillyTavernDir, 'Start.bat');
    let child;
    if (fs.existsSync(stServer)) {
      child = spawn(process.execPath, [stServer], {
        cwd: cfg.sillyTavernDir,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else if (process.platform === 'win32' && fs.existsSync(stBat)) {
      child = spawn('cmd.exe', ['/d', '/s', '/c', `"call "${stBat}""`], {
        cwd: cfg.sillyTavernDir,
        windowsHide: true,
        windowsVerbatimArguments: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } else {
      throw new Error(`server.js veya Start.bat bulunamadı: ${cfg.sillyTavernDir}`);
    }
    attachProcessStreams('sillytavern', child);
    await waitUntilReachable(`${cfg.sillyTavernUrl}/`, 10000);
    return { ok: true, pid: child.pid };
  }

  return { ok: false };
}

async function stopService(id) {
  const svc = services[id];
  if (!svc) throw new Error(`Bilinmeyen servis: ${id}`);
  if (!svc.proc || !svc.pid) {
    svc.status = 'stopped';
    return { ok: true, alreadyStopped: true };
  }
  const pid = svc.pid;
  if (process.platform === 'win32') {
    await execAsync('taskkill', ['/PID', String(pid), '/T', '/F'], { timeout: 8000 });
  } else {
    try {
      svc.proc.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  svc.proc = null;
  svc.pid = null;
  svc.status = 'stopped';
  appendServiceLog(id, 'Kullanıcı tarafından durduruldu.');
  return { ok: true };
}

async function getServicesOverview() {
  const cfg = readLauncherConfig();
  const [scProbe, comfyProbe, lmProbe, stProbe] = await Promise.all([
    probeUrl(`${cfg.sidecarUrl}/health`, 1200),
    probeUrl(`${cfg.comfyUrl}/system_stats`, 1200),
    probeUrl(`${cfg.lmStudioUrl}/api/v0/models`, 1200),
    probeUrl(`${cfg.sillyTavernUrl}/`, 1200),
  ]);

  const probes = {
    sidecar: scProbe.ok,
    comfyui: comfyProbe.reachable,
    lmstudio: lmProbe.ok,
    sillytavern: stProbe.reachable,
  };

  return Object.fromEntries(
    Object.values(services).map((s) => [
      s.id,
      {
        id: s.id,
        label: s.label,
        managedRunning: Boolean(s.proc && s.status === 'running'),
        externalRunning: Boolean(probes[s.id]),
        pid: s.pid,
        startedAt: s.startedAt,
        logs: s.logs.slice(-120),
      },
    ])
  );
}

function readSidecarDbConfig() {
  if (!fs.existsSync(SIDECAR_DB_PATH)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(SIDECAR_DB_PATH, 'utf8'));
    return raw.config || null;
  } catch {
    return null;
  }
}

function listFilesRecursive(dir, maxDepth = 3, depth = 0) {
  if (!dir || !fs.existsSync(dir) || depth > maxDepth) return [];
  const results = [];
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...listFilesRecursive(full, maxDepth, depth + 1));
      } else {
        results.push(full);
      }
    }
  } catch {
    // ignore permission errors
  }
  return results;
}

function scanDiskComfyModels(comfyDir) {
  const empty = { customNodes: [], unets: [], clips: [], vaes: [], loras: [] };
  if (!comfyDir || !fs.existsSync(comfyDir)) return empty;

  const parentDir = path.dirname(comfyDir);
  const baseComfy = fs.existsSync(path.join(comfyDir, 'ComfyUI', 'models'))
    ? path.join(comfyDir, 'ComfyUI')
    : fs.existsSync(path.join(parentDir, 'ComfyUI', 'models'))
      ? path.join(parentDir, 'ComfyUI')
      : comfyDir;

  const nodesDir = path.join(baseComfy, 'custom_nodes');
  if (fs.existsSync(nodesDir)) {
    try {
      empty.customNodes = fs.readdirSync(nodesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    } catch {
      // ignore
    }
  }

  const collectRel = (subDirs) => {
    const items = [];
    for (const sub of subDirs) {
      const target = path.join(baseComfy, 'models', sub);
      if (!fs.existsSync(target)) continue;
      for (const f of listFilesRecursive(target, 3)) {
        if (/\.(safetensors|ckpt|pt|gguf)$/i.test(f)) {
          items.push(path.relative(target, f).replace(/\\/g, '/'));
        }
      }
    }
    return items;
  };

  empty.unets = collectRel(['diffusion_models', 'unet']);
  empty.clips = collectRel(['text_encoders', 'clip']);
  empty.vaes = collectRel(['vae']);
  empty.loras = collectRel(['loras']);
  return empty;
}

async function runFullDiagnostics() {
  const cfg = readLauncherConfig();
  const ver = readVersionMeta();
  const checks = [];

  // 1. Node.js version
  const major = Number(process.versions.node.split('.')[0] || 0);
  checks.push({
    id: 'nodejs',
    title: 'Node.js Çalışma Zamanı',
    status: major >= 18 ? 'ok' : 'error',
    detail: `v${process.versions.node} ${major >= 18 ? '(Destekleniyor)' : '(v18+ veya v22+ gerekli)'}`,
  });

  // 2. Git binary
  const gitRes = await execAsync('git', ['--version'], { timeout: 4000 });
  checks.push({
    id: 'git',
    title: 'Git İstemcisi (GitHub Güncellemeleri)',
    status: gitRes.ok ? 'ok' : 'warn',
    detail: gitRes.ok ? gitRes.stdout : 'git PATH içinde bulunamadı (ZIP üzerinden otomatik güncelleme yine çalışır)',
  });

  // 3. SillyTavern & Extension & Settings Patch
  const stExists = Boolean(cfg.sillyTavernDir && fs.existsSync(cfg.sillyTavernDir));
  const stExtIndex = path.join(cfg.sillyTavernDir || '', 'public', 'scripts', 'extensions', 'third-party', 'state-img-injector', 'index.js');
  const stExtManifest = path.join(cfg.sillyTavernDir || '', 'public', 'scripts', 'extensions', 'third-party', 'state-img-injector', 'manifest.json');
  const stSettingsPath = path.join(cfg.sillyTavernDir || '', 'data', 'default-user', 'settings.json');
  const stRpgPath = path.join(cfg.sillyTavernDir || '', 'data', 'default-user', 'OpenAI Settings', 'RPG.json');

  let stStatus = 'ok';
  const stMissing = [];
  if (!stExists) {
    stStatus = 'error';
    stMissing.push('SillyTavern klasörü bulunamadı');
  } else {
    if (!fs.existsSync(stExtIndex) || !fs.existsSync(stExtManifest)) {
      stStatus = 'warn';
      stMissing.push('state-img-injector eklentisi eksik');
    } else {
      try {
        const man = JSON.parse(fs.readFileSync(stExtManifest, 'utf8'));
        if (man.version !== ver.version) {
          stStatus = 'warn';
          stMissing.push(`Eklenti eski (${man.version} -> ${ver.version})`);
        }
      } catch {
        stStatus = 'warn';
        stMissing.push('manifest.json okunamadı');
      }
    }
    if (!fs.existsSync(stRpgPath)) {
      stStatus = stStatus === 'ok' ? 'warn' : stStatus;
      stMissing.push('RPG.json preseti eksik');
    }
    if (fs.existsSync(stSettingsPath)) {
      try {
        const stSettings = JSON.parse(fs.readFileSync(stSettingsPath, 'utf8'));
        const disabled = stSettings?.extension_settings?.disabledExtensions || [];
        const hasRegex = Array.isArray(stSettings?.extension_settings?.regex) &&
          stSettings.extension_settings.regex.some((r) => r?.scriptName === 'Hide_Legacy_State_IMG_Display');
        if (disabled.includes('third-party/state-img-injector') || !hasRegex) {
          stStatus = 'warn';
          stMissing.push('settings.json eklenti/regex yaması gerekli');
        }
      } catch {
        stStatus = 'warn';
        stMissing.push('settings.json bozuk');
      }
    } else {
      stStatus = 'warn';
      stMissing.push('settings.json henüz oluşturulmamış');
    }
  }

  checks.push({
    id: 'sillytavern_patch',
    title: 'SillyTavern Eklenti & Ayar Yaması',
    status: stStatus,
    detail: stMissing.length ? stMissing.join(' · ') : `Kurulu ve güncel (v${ver.version})`,
    fixAction: stExists && stStatus !== 'ok' ? 'patch_st' : null,
    fixLabel: 'Eklenti ve Ayarları Hasarsız Yamala',
  });

  // 4. Sidecar live check
  const sidecarHealth = await fetchJsonSafe(`${cfg.sidecarUrl}/health`, 1500);
  const sidecarDiag = sidecarHealth.ok ? await fetchJsonSafe(`${cfg.sidecarUrl}/v1/diagnostics`, 2500) : { ok: false, data: null };
  const lanIps = getLocalLanIpv4List();
  const lanHint = lanIps.length ? ` · Telefon/Yerel Ağ: http://${lanIps[0]}:3847` : '';
  checks.push({
    id: 'sidecar',
    title: 'Yerel Sidecar Servisi (:3847)',
    status: sidecarHealth.ok ? 'ok' : 'warn',
    detail: sidecarHealth.ok
      ? `Aktif (v${sidecarHealth.data.version || ver.version}${lanHint})`
      : 'Kapalı — Başlatıcı sekmesinden veya Tüm Sistemi Başlat ile açılabilir',
    fixAction: sidecarHealth.ok ? null : 'start_sidecar',
    fixLabel: 'Sidecar’ı Başlat',
  });

  // 5. LM Studio models
  const lmRes = await fetchJsonSafe(`${cfg.lmStudioUrl}/api/v0/models`, 1800);
  const lmModels = Array.isArray(lmRes.data?.data) ? lmRes.data.data : [];
  const loadedLm = lmModels.filter((m) => m.state === 'loaded');
  checks.push({
    id: 'lmstudio',
    title: 'LM Studio Sunucusu (:1234)',
    status: lmRes.ok && lmModels.length > 0 ? 'ok' : lmRes.ok ? 'warn' : 'warn',
    detail: lmRes.ok
      ? `${lmModels.length} model bulundu (${loadedLm.length} yüklü${loadedLm[0] ? `: ${loadedLm[0].id}` : ''})`
      : 'Port 1234 kapalı — LM Studio içinde Local Server açık olmalı',
    fixAction: lmRes.ok ? null : 'start_lmstudio',
    fixLabel: 'LM Studio’yu Başlat',
  });

  // 6. ComfyUI live OR disk check
  const localSidecarCfg = readSidecarDbConfig() || {};
  const isQwenMode = (sidecarDiag.data?.engineMode || localSidecarCfg.engineMode || 'qwen21_omni') !== 'anima';

  if (sidecarDiag.ok && sidecarDiag.data?.comfyReachable) {
    const d = sidecarDiag.data;
    if (isQwenMode) {
      const hasQwenNode = Boolean(d.hasQwen21Encoder || d.hasQwenEditPlus);
      checks.push({
        id: 'comfy_nodes',
        title: 'ComfyUI Qwen-Image-2.1 Omni Düğümü (TextEncodeQwenImage21)',
        status: hasQwenNode ? 'ok' : 'warn',
        detail: d.hasQwen21Encoder
          ? 'TextEncodeQwenImage21 yerel düğümü aktif (sıfır özel eklenti gerekir)'
          : d.hasQwenEditPlus
            ? 'Yedek TextEncodeQwenImageEditPlus aktif (ComfyUI güncellemeniz önerilir)'
            : 'TextEncodeQwenImage21 bulunamadı — ComfyUI sürümünüzü güncelleyin (v0.37+)',
      });

      const expectedUnet = localSidecarCfg.unetName || 'qwen-image-2.1-step90000-FP8-comfy.safetensors';
      const expectedClip = localSidecarCfg.clipName || 'qwen3vl_8b_fp8_scaled.safetensors';
      const expectedVae = localSidecarCfg.vaeName || 'qwen_image_2.1_vae_bf16.safetensors';
      const expectedTurbo = localSidecarCfg.turboLoraName || 'chatrlabs-omni-turbo-8step-fp32.safetensors';
      const allUnets = [...(d.availableUnets || []), ...(d.availableGgufUnets || [])];

      const modelChecks = [
        { key: 'unetName', label: 'Qwen 2.1 UNet', expected: expectedUnet, matched: d.unetMatched, resolved: d.resolvedUnet, list: allUnets, pattern: /qwen[-_]?image[-_]?2\.?1/i, required: true },
        { key: 'clipName', label: 'Qwen3-VL 8B', expected: expectedClip, matched: d.clipMatched, resolved: d.resolvedClip, list: d.availableClips || [], pattern: /qwen3.*vl.*8b/i, required: true },
        { key: 'vaeName', label: 'Qwen 2.1 VAE', expected: expectedVae, matched: d.vaeMatched, resolved: d.resolvedVae, list: d.availableVaes || [], pattern: /qwen.*2\.?1.*vae/i, required: true },
        { key: 'turboLoraName', label: '8-Step Turbo LoRA', expected: expectedTurbo, matched: d.turboLoraMatched, resolved: d.resolvedTurboLora, list: d.availableLoras || [], pattern: /omni.*turbo|turbo.*8step/i, required: false },
      ];

      const missingRequired = modelChecks.filter((m) => m.required && !m.matched);
      const fixablePayload = {};
      for (const m of modelChecks) {
        if (!m.matched && m.list.length > 0) {
          const pool = m.key === 'unetName' ? (d.availableUnets || []) : m.list;
          const fuzzy = pool.find((x) => m.pattern.test(x)) || m.list.find((x) => m.pattern.test(x));
          if (fuzzy) fixablePayload[m.key] = fuzzy;
        } else if (m.matched && m.resolved && m.resolved !== m.expected) {
          fixablePayload[m.key] = m.resolved;
        }
      }

      const needsGguf = /\.gguf$/i.test(d.resolvedUnet || expectedUnet);
      if (needsGguf) {
        checks.push({
          id: 'comfy_gguf',
          title: 'GGUF Uyumluluk Uyarısı (qwen_image21)',
          status: 'warn',
          detail: 'city96/ComfyUI-GGUF eklentisi şu anda Qwen-Image-2.1 GGUF dosyalarında "Unexpected architecture type: qwen_image21" hatası verir. Yerel (eklentisiz) çalışma için ComfyUI\\models\\diffusion_models\\ içine qwen-image-2.1-step90000-FP8-comfy.safetensors kullanmanız önerilir.',
        });
      }

      checks.push({
        id: 'comfy_models',
        title: 'Qwen-Image-2.1 Omni Modelleri (UNet / Qwen3-VL 8B / 2.1 VAE / Turbo LoRA)',
        status: missingRequired.length === 0 ? 'ok' : 'warn',
        detail: missingRequired.length === 0
          ? `Gerekli modeller hazır (${modelChecks.filter((m) => m.matched).map((m) => `${m.label}: ${path.basename(m.resolved || m.expected)}`).join(' · ')})`
          : `Eksik model: ${missingRequired.map((m) => `${m.label} (${m.expected})`).join(', ')}`,
        fixAction: Object.keys(fixablePayload).length > 0 ? 'sync_comfy_models' : null,
        fixPayload: fixablePayload,
        fixLabel: 'Bulunan Model Adını Sidecar Ayarına Eşitle',
      });
    } else {
      const expectedUnet = localSidecarCfg.unetName || 'anima-aesthetic-v1.1.safetensors';
      const expectedClip = localSidecarCfg.clipName || 'qwen_3_06b_base.safetensors';
      const expectedVae = localSidecarCfg.vaeName || 'qwen_image_vae.safetensors';
      const expectedLora = localSidecarCfg.refAdapterLora || 'anima_ref_adapter_v2_r64.safetensors';
      const nodeIssues = [];
      if (!d.hasRefAdapter) nodeIssues.push('AnimaRefAdapter eklentisi eksik (ComfyUI\\custom_nodes)');
      if (!d.hasImageStitch) nodeIssues.push('ImageStitch düğümü eksik');
      checks.push({
        id: 'comfy_nodes',
        title: 'ComfyUI Özel Düğümler (AnimaRefAdapter & ImageStitch)',
        status: nodeIssues.length === 0 ? 'ok' : 'warn',
        detail: nodeIssues.length === 0
          ? 'AnimaRefAdapter ve ImageStitch aktif'
          : nodeIssues.join(' · '),
        extraCommand: !d.hasRefAdapter ? 'git clone https://github.com/ArcAnima/ComfyUI-Anima-Ref-Adapter.git' : null,
      });

      const modelChecks = [
        { key: 'unetName', label: 'UNet', expected: expectedUnet, matched: d.unetMatched, resolved: d.resolvedUnet, list: d.availableUnets || [] },
        { key: 'clipName', label: 'CLIP', expected: expectedClip, matched: d.clipMatched, resolved: d.resolvedClip, list: d.availableClips || [] },
        { key: 'vaeName', label: 'VAE', expected: expectedVae, matched: d.vaeMatched, resolved: d.resolvedVae, list: d.availableVaes || [] },
        { key: 'refAdapterLora', label: 'Ref LoRA', expected: expectedLora, matched: d.refLoraMatched, resolved: d.resolvedRefLora, list: d.availableRefLoras || [] },
      ];

      const missingModels = modelChecks.filter((m) => !m.matched);
      const fixablePayload = {};
      for (const m of modelChecks) {
        if (!m.matched && m.list.length > 0) {
          const fuzzy = m.list.find((x) => x.toLowerCase().includes(m.key === 'unetName' ? 'anima' : m.key === 'clipName' ? 'qwen' : m.key === 'vaeName' ? 'vae' : 'ref')) || m.list[0];
          if (fuzzy) fixablePayload[m.key] = fuzzy;
        } else if (m.matched && m.resolved && m.resolved !== m.expected) {
          fixablePayload[m.key] = m.resolved;
        }
      }

      checks.push({
        id: 'comfy_models',
        title: 'ComfyUI Modelleri (Anima UNet / Qwen CLIP / VAE / Ref LoRA)',
        status: missingModels.length === 0 ? 'ok' : 'warn',
        detail: missingModels.length === 0
          ? `Tüm modeller eşleşti (${modelChecks.map((m) => `${m.label}: ${path.basename(m.resolved || m.expected)}`).join(' · ')})`
          : `Eksik veya farklı klasörde: ${missingModels.map((m) => `${m.label} (${m.expected})`).join(', ')}`,
        fixAction: Object.keys(fixablePayload).length > 0 ? 'sync_comfy_models' : null,
        fixPayload: fixablePayload,
        fixLabel: 'Bulunan Model Adını Sidecar Ayarına Eşitle',
      });
    }
  } else {
    const disk = scanDiskComfyModels(cfg.comfyUiDir);
    const hasCustomDir = cfg.comfyUiDir && fs.existsSync(cfg.comfyUiDir);
    const hasQwenUnet = disk.unets.some((u) => /qwen[-_]?image[-_]?2\.?1/i.test(u));
    const hasGgufUnet = disk.unets.some((u) => /qwen[-_]?image[-_]?2\.?1.*\.gguf$/i.test(u));
    const hasGgufNode = disk.customNodes.some((n) => /gguf/i.test(n));
    const hasQwenClip = disk.clips.some((c) => /qwen3.*vl.*8b/i.test(c));
    const hasQwenVae = disk.vaes.some((v) => /qwen.*2\.?1.*vae/i.test(v));
    checks.push({
      id: 'comfy_disk',
      title: 'ComfyUI Klasörü & Disk Tarama (Port 8188 Kapalı)',
      status: hasCustomDir && hasQwenUnet && hasQwenClip && hasQwenVae && (!hasGgufUnet || hasGgufNode) ? 'ok' : 'warn',
      detail: hasCustomDir
        ? `Klasör bulundu · Qwen 2.1 UNet: ${hasQwenUnet ? (hasGgufUnet ? (hasGgufNode ? 'GGUF + Node Hazır' : 'GGUF Var (ComfyUI-GGUF eksik!)') : 'Var') : 'Yok'} · Qwen3-VL 8B: ${hasQwenClip ? 'Var' : 'Yok'} · 2.1 VAE: ${hasQwenVae ? 'Var' : 'Yok'}`
        : 'ComfyUI klasörü tanımlanmamış veya port 8188 kapalı',
      extraCommand: hasGgufUnet && !hasGgufNode ? 'git clone https://github.com/city96/ComfyUI-GGUF.git' : null,
      fixAction: hasCustomDir ? 'start_comfyui' : null,
      fixLabel: 'ComfyUI’yi CORS Açık Başlat',
    });
  }

  return {
    version: ver.version,
    checkedAt: new Date().toISOString(),
    config: cfg,
    checks,
  };
}

function findWindowsCsc() {
  if (process.platform !== 'win32') return '';
  const winRoot = process.env.SystemRoot || 'C:\\Windows';
  const candidates = [
    path.join(winRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
    path.join(winRoot, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || '';
}

async function compileLauncherExe(stRoot) {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Masaüstü .EXE derleme yalnızca Windows üzerinde desteklenir.' };
  }
  const csc = findWindowsCsc();
  if (!csc) {
    return { ok: false, error: '.NET Framework 4.0 csc.exe bulunamadı.' };
  }
  const csPath = path.join(__dirname, 'launcher-host.cs');
  if (!fs.existsSync(csPath)) {
    return { ok: false, error: `launcher-host.cs bulunamadı: ${csPath}` };
  }
  const tmpExe = path.join(__dirname, 'WebtoonRPG_Launcher.tmp.exe');
  const sidecarExe = path.join(__dirname, 'WebtoonRPG_Launcher.exe');
  const pendingExe = path.join(__dirname, 'WebtoonRPG_Launcher.new.exe');

  const compRes = await execAsync(csc, [
    '/nologo',
    '/target:winexe',
    '/optimize',
    '/r:System.dll',
    '/r:System.Drawing.dll',
    '/r:System.Windows.Forms.dll',
    `/out:${tmpExe}`,
    csPath,
  ], { cwd: __dirname, timeout: 25000 });

  if (!compRes.ok || !fs.existsSync(tmpExe)) {
    return { ok: false, error: compRes.stderr || compRes.stdout || compRes.error || 'csc.exe derleme hatası' };
  }

  let pendingRestart = false;
  try {
    fs.copyFileSync(tmpExe, sidecarExe);
    fs.rmSync(tmpExe, { force: true });
  } catch {
    pendingRestart = true;
    try {
      fs.renameSync(tmpExe, pendingExe);
    } catch {
      // keep tmp
    }
  }

  const rootExeCopied = [];
  if (stRoot && fs.existsSync(stRoot) && path.resolve(stRoot) !== path.resolve(__dirname)) {
    const targetRootExe = path.join(stRoot, 'WebtoonRPG_Launcher.exe');
    const sourceForRoot = fs.existsSync(pendingExe) ? pendingExe : sidecarExe;
    try {
      fs.copyFileSync(sourceForRoot, targetRootExe);
      rootExeCopied.push(targetRootExe);
    } catch {
      pendingRestart = true;
    }
  }

  return { ok: true, sidecarExe, rootExeCopied, pendingRestart };
}

async function pickWindowsPath({ mode = 'folder', initialDir = '', title = '', filter = 'Executable (*.exe)|*.exe|All files (*.*)|*.*' }) {
  if (process.platform !== 'win32') {
    throw new Error('Klasör/dosya seçici yalnızca Windows üzerinde çalışır.');
  }
  const safeInit = String(initialDir || '').replace(/'/g, "''");
  const safeTitle = String(title || (mode === 'file' ? 'Dosya Seçin' : 'Klasör Seçin')).replace(/'/g, "''");
  const safeFilter = String(filter).replace(/'/g, "''");

  const psScript = mode === 'file'
    ? [
        'Add-Type -AssemblyName System.Windows.Forms',
        '$owner = New-Object System.Windows.Forms.Form',
        '$owner.TopMost = $true',
        '$dlg = New-Object System.Windows.Forms.OpenFileDialog',
        `$dlg.Title = '${safeTitle}'`,
        `$dlg.Filter = '${safeFilter}'`,
        safeInit ? `if (Test-Path '${safeInit}' -PathType Leaf) { $dlg.InitialDirectory = Split-Path '${safeInit}' -Parent; $dlg.FileName = Split-Path '${safeInit}' -Leaf } elseif (Test-Path '${safeInit}' -PathType Container) { $dlg.InitialDirectory = '${safeInit}' }` : '',
        '$res = $dlg.ShowDialog($owner)',
        'if ($res -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.FileName }',
        '$owner.Dispose()',
      ].filter(Boolean).join('; ')
    : [
        'Add-Type -AssemblyName System.Windows.Forms',
        '$owner = New-Object System.Windows.Forms.Form',
        '$owner.TopMost = $true',
        '$dlg = New-Object System.Windows.Forms.FolderBrowserDialog',
        `$dlg.Description = '${safeTitle}'`,
        '$dlg.ShowNewFolderButton = $false',
        safeInit ? `if (Test-Path '${safeInit}') { $dlg.SelectedPath = '${safeInit}' }` : '',
        '$res = $dlg.ShowDialog($owner)',
        'if ($res -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.SelectedPath }',
        '$owner.Dispose()',
      ].filter(Boolean).join('; ');

  const res = await execAsync('powershell', ['-NoProfile', '-STA', '-Command', psScript], { timeout: 120000 });
  if (!res.ok) {
    throw new Error(res.stderr || res.error || 'Seçim penceresi açılamadı.');
  }
  const selected = String(res.stdout || '').trim();
  return { ok: true, canceled: !selected, path: selected };
}

function patchSillyTavern(stRoot) {
  if (!stRoot || !fs.existsSync(stRoot)) {
    throw new Error(`SillyTavern klasörü bulunamadı: ${stRoot}`);
  }
  const copied = [];
  const extDstDir = path.join(stRoot, 'public', 'scripts', 'extensions', 'third-party', 'state-img-injector');
  if (!fs.existsSync(extDstDir)) fs.mkdirSync(extDstDir, { recursive: true });

  for (const f of ST_EXT_FILES) {
    const src = path.join(__dirname, f);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(extDstDir, f));
      copied.push(f);
    }
  }

  const sidecarDstDir = path.join(stRoot, 'sidecar');
  if (path.resolve(sidecarDstDir) !== path.resolve(__dirname)) {
    if (!fs.existsSync(sidecarDstDir)) fs.mkdirSync(sidecarDstDir, { recursive: true });
    for (const f of [...CORE_FILES_FOR_ST_ROOT, 'RPG.json', 'Default.json', 'qwen21.json', 'anima.json', 'settings.json']) {
      const src = path.join(__dirname, f);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(sidecarDstDir, f));
      }
    }
  }

  const mergeRes = mergeSillyTavernSettings({ stRoot, srcDir: __dirname });
  return { ok: true, copied, actions: mergeRes.actions };
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

async function fetchGithubRawJson(url, acceptHeader = 'application/json', timeoutMs = 5500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'WebtoonRPG-Launcher',
        Accept: acceptHeader,
        'Cache-Control': 'no-cache',
      },
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    const text = await res.text();
    return { ok: true, status: res.status, data: JSON.parse(text) };
  } catch (err) {
    return { ok: false, data: null, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGithubHeadSha(owner, repo, branch) {
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(branch)}`;
  const res = await fetchGithubRawJson(url, 'application/vnd.github+json', 5000);
  if (res.ok && res.data?.sha) {
    return String(res.data.sha).trim();
  }
  return '';
}

async function checkGithubUpdate() {
  const cfg = readLauncherConfig();
  const ver = readVersionMeta();
  const gh = normalizeGithubRepoFields(cfg.repoOwner, cfg.repoName);
  const owner = gh.repoOwner;
  const repo = gh.repoName;
  const branch = String(cfg.branch || 'main').trim() || 'main';

  if (!owner || !repo) {
    return {
      configured: false,
      localVersion: ver.version,
      error: 'GitHub repo sahibi (owner/repo) ayarlanmadı. Önce GitHub Repo bilgisini kaydedin.',
    };
  }

  const cb = Date.now();
  const candidates = [
    {
      url: `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/public/st-package/version.json?ref=${encodeURIComponent(branch)}`,
      accept: 'application/vnd.github.raw',
    },
    {
      url: `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/public/st-package/version.json?t=${cb}`,
      accept: 'application/json',
    },
    {
      url: `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/version.json?ref=${encodeURIComponent(branch)}`,
      accept: 'application/vnd.github.raw',
    },
    {
      url: `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/version.json?t=${cb}`,
      accept: 'application/json',
    },
  ];

  let remoteMeta = null;
  let sourceUrl = '';
  for (const item of candidates) {
    const res = await fetchGithubRawJson(item.url, item.accept, 5500);
    if (res.ok && res.data?.version) {
      remoteMeta = res.data;
      sourceUrl = item.url;
      break;
    }
  }

  if (!remoteMeta) {
    return {
      configured: true,
      repo: `${owner}/${repo}`,
      branch,
      localVersion: ver.version,
      error: `GitHub'da version.json okunamadı (${owner}/${repo}@${branch}). Depo adı ("RPGWEBTOON") ve public/st-package/version.json dosyasını kontrol edin.`,
    };
  }

  const remoteCommitSha = await fetchGithubHeadSha(owner, repo, branch);
  const localCommitSha = String(cfg.lastSyncedCommitSha || '').trim();
  const cmp = compareSemver(remoteMeta.version, ver.version);
  const shaChanged = Boolean(remoteCommitSha && localCommitSha && remoteCommitSha !== localCommitSha);

  return {
    configured: true,
    repo: `${owner}/${repo}`,
    branch,
    sourceUrl,
    localVersion: ver.version,
    remoteVersion: remoteMeta.version,
    localCommitSha,
    remoteCommitSha,
    releasedAt: remoteMeta.releasedAt || '',
    notes: remoteMeta.notes || '',
    updateAvailable: cmp > 0 || (cmp === 0 && shaChanged),
    shaChanged,
  };
}

function copyDirContentsPreservingData(srcDir, dstDir) {
  const skipSet = new Set(['sidecar-data', 'launcher-config.json', '.git', 'node_modules']);
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (skipSet.has(entry.name) || entry.name.startsWith('_yedek_') || entry.name.startsWith('_tmp_')) {
      continue;
    }
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      if (!fs.existsSync(dstPath)) fs.mkdirSync(dstPath, { recursive: true });
      copyDirContentsPreservingData(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

async function applyGithubUpdate() {
  const cfg = readLauncherConfig();
  const gh = normalizeGithubRepoFields(cfg.repoOwner, cfg.repoName);
  const owner = gh.repoOwner;
  const repo = gh.repoName;
  const branch = String(cfg.branch || 'main').trim() || 'main';
  if (!owner || !repo) {
    throw new Error('GitHub depo sahibi/adı ayarlı değil.');
  }

  const ts = Date.now();
  const backupDir = path.join(__dirname, `_yedek_guncelleme_${ts}`);
  fs.mkdirSync(backupDir, { recursive: true });

  // Always preserve user's local database, generated refs, and config
  if (fs.existsSync(CONFIG_PATH)) {
    fs.copyFileSync(CONFIG_PATH, path.join(backupDir, 'launcher-config.json'));
  }
  const sidecarDataDir = path.join(__dirname, 'sidecar-data');
  if (fs.existsSync(sidecarDataDir)) {
    fs.cpSync(sidecarDataDir, path.join(backupDir, 'sidecar-data'), { recursive: true });
  }

  const wasSidecarRunning = Boolean(services.sidecar.proc);
  if (wasSidecarRunning) {
    await stopService('sidecar');
  }

  let method = 'zip';
  const hasLocalGit = fs.existsSync(path.join(__dirname, '.git'));
  if (hasLocalGit) {
    const remoteRes = await execAsync('git', ['remote', 'get-url', 'origin'], { cwd: __dirname, timeout: 4000 });
    const remoteMatches = remoteRes.ok && new RegExp(`${owner}/${repo}(?:\\.git)?$`, 'i').test(remoteRes.stdout.trim());
    // Only git pull if this folder itself is a direct clone of a flat package repo (not full AI Studio repo with public/st-package)
    if (remoteMatches && !fs.existsSync(path.join(__dirname, 'public', 'st-package'))) {
      const pullRes = await execAsync('git', ['pull', '--ff-only', 'origin', branch], { cwd: __dirname, timeout: 25000 });
      if (pullRes.ok) {
        method = 'git_pull';
      }
    }
  }

  if (method === 'zip') {
    const zipUrl = `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/archive/refs/heads/${encodeURIComponent(branch)}.zip`;
    const tmpDir = path.join(__dirname, `_tmp_update_${ts}`);
    const zipPath = path.join(tmpDir, 'repo.zip');
    const extractDir = path.join(tmpDir, 'extracted');
    fs.mkdirSync(extractDir, { recursive: true });

    try {
      const resp = await fetch(zipUrl, {
        headers: { 'User-Agent': 'WebtoonRPG-Launcher' },
        redirect: 'follow',
      });
      if (!resp.ok) throw new Error(`GitHub arşivi indirilemedi (${resp.status} · ${owner}/${repo}@${branch})`);
      const arr = await resp.arrayBuffer();
      fs.writeFileSync(zipPath, Buffer.from(arr));

      if (process.platform === 'win32') {
        const exp = await execAsync('powershell', [
          '-NoProfile',
          '-Command',
          `Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`,
        ], { timeout: 45000 });
        if (!exp.ok) throw new Error(`ZIP açılamadı: ${exp.stderr || exp.error}`);
      } else {
        const unz = await execAsync('unzip', ['-o', zipPath, '-d', extractDir], { timeout: 45000 });
        if (!unz.ok) throw new Error(`ZIP açılamadı: ${unz.stderr || unz.error}`);
      }

      const topEntries = fs.readdirSync(extractDir, { withFileTypes: true }).filter((d) => d.isDirectory());
      const repoRoot = topEntries[0] ? path.join(extractDir, topEntries[0].name) : extractDir;
      const pkgDir = fs.existsSync(path.join(repoRoot, 'public', 'st-package', 'sidecar-server.mjs'))
        ? path.join(repoRoot, 'public', 'st-package')
        : repoRoot;

      if (!fs.existsSync(path.join(pkgDir, 'launcher.mjs')) && !fs.existsSync(path.join(pkgDir, 'sidecar-server.mjs'))) {
        throw new Error(`İndirilen GitHub arşivinde paket dosyaları bulunamadı (${owner}/${repo}).`);
      }

      copyDirContentsPreservingData(pkgDir, __dirname);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // Restore preserved config if overwritten and record synced commit SHA
  const savedCfg = path.join(backupDir, 'launcher-config.json');
  if (fs.existsSync(savedCfg)) {
    fs.copyFileSync(savedCfg, CONFIG_PATH);
  }
  const syncedCommitSha = await fetchGithubHeadSha(owner, repo, branch);
  if (syncedCommitSha) {
    try {
      const latestCfg = readLauncherConfig();
      latestCfg.lastSyncedCommitSha = syncedCommitSha;
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(latestCfg, null, 2), 'utf8');
    } catch {
      // ignore config update errors
    }
  }

  let stPatchResult = null;
  if (cfg.sillyTavernDir && fs.existsSync(cfg.sillyTavernDir)) {
    stPatchResult = patchSillyTavern(cfg.sillyTavernDir);
  }

  let exeRebuildResult = null;
  if (process.platform === 'win32') {
    exeRebuildResult = await compileLauncherExe(cfg.sillyTavernDir).catch(() => null);
  }

  if (wasSidecarRunning) {
    await startService('sidecar');
  }

  const nextVer = readVersionMeta();
  return {
    ok: true,
    method,
    version: nextVer.version,
    commitSha: syncedCommitSha,
    backupDir,
    stPatchResult,
    exeRebuildResult,
    restarting: true,
  };
}

let restartScheduled = false;
function scheduleSelfRestart(delayMs = 550) {
  if (restartScheduled) return;
  restartScheduled = true;

  const helperCode = [
    "const fs = require('node:fs');",
    "const path = require('node:path');",
    "const { spawn } = require('node:child_process');",
    'const oldPid = Number(process.argv[1]);',
    'const entryFile = process.argv[2];',
    'const workDir = process.argv[3];',
    'const deadline = Date.now() + 6000;',
    'function waitAndLaunch() {',
    '  let alive = false;',
    '  if (oldPid > 0) { try { process.kill(oldPid, 0); alive = true; } catch { alive = false; } }',
    '  if (alive && Date.now() < deadline) { setTimeout(waitAndLaunch, 180); return; }',
    "  const pendingExe = path.join(workDir, 'WebtoonRPG_Launcher.new.exe');",
    "  const targetExe = path.join(workDir, 'WebtoonRPG_Launcher.exe');",
    '  if (fs.existsSync(pendingExe)) {',
    '    try { fs.copyFileSync(pendingExe, targetExe); fs.rmSync(pendingExe, { force: true }); } catch {}',
    '  }',
    '  const child = spawn(process.execPath, [entryFile], {',
    '    cwd: workDir,',
    '    detached: true,',
    "    stdio: 'ignore',",
    '    windowsHide: true,',
    '    env: process.env,',
    '  });',
    '  child.unref();',
    '  process.exit(0);',
    '}',
    'setTimeout(waitAndLaunch, 260);',
  ].join('\n');

  setTimeout(() => {
    try {
      const helper = spawn(process.execPath, ['-e', helperCode, String(process.pid), __filename, __dirname], {
        cwd: __dirname,
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: { ...process.env, LAUNCHER_PORT: String(LAUNCHER_PORT) },
      });
      helper.unref();
    } catch {
      // Ignore helper spawn failure
    }
    try {
      server.close(() => process.exit(0));
    } catch {
      process.exit(0);
    }
    setTimeout(() => process.exit(0), 1200).unref();
  }, delayMs);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const txt = Buffer.concat(chunks).toString('utf8').trim();
        resolve(txt ? JSON.parse(txt) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(payload);
}

function renderLauncherHtml() {
  const ver = readVersionMeta();
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Webtoon RPG Studio — Başlatıcı v${ver.version}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root { --bg:#0b0e14; --surface:#111620; --sidebar:#0d1119; --border:#1e293b; --text:#f1f5f9; --muted:#94a3b8; --dim:#64748b; --accent:#38bdf8; --ok:#34d399; --warn:#fbbf24; --err:#fb7185; }
    * { box-sizing:border-box; }
    html, body { margin:0; padding:0; background:var(--bg); color:var(--text); font-family:'Plus Jakarta Sans',system-ui,sans-serif; min-height:100vh; }
    code, pre, .mono { font-family:'JetBrains Mono',monospace; font-variant-numeric:tabular-nums; }
    .app-shell { display:grid; grid-template-columns:256px minmax(0,1fr); min-height:100vh; }
    aside.sidebar { background:var(--sidebar); border-right:1px solid var(--border); padding:20px 16px; display:flex; flex-direction:column; justify-content:space-between; gap:18px; position:sticky; top:0; height:100vh; }
    .brand-box { padding-bottom:14px; border-bottom:1px solid var(--border); }
    .brand-title { font-size:15px; font-weight:700; color:#fff; letter-spacing:-0.01em; }
    .brand-sub { font-size:11.5px; color:var(--dim); margin-top:4px; }
    .nav-stack { display:flex; flex-direction:column; gap:4px; margin-top:14px; }
    .nav-btn { width:100%; display:flex; align-items:center; justify-content:space-between; background:transparent; border:1px solid transparent; color:var(--muted); font:inherit; font-size:13px; font-weight:500; padding:9px 12px; border-radius:8px; cursor:pointer; text-align:left; }
    .nav-btn:hover { background:rgba(30,41,59,0.55); color:#fff; }
    .nav-btn.active { background:#151d2b; border-color:#263449; color:#fff; }
    .nav-count { font-family:'JetBrains Mono',monospace; font-size:11px; color:var(--warn); font-variant-numeric:tabular-nums; }
    .mini-status { border-top:1px solid var(--border); padding-top:14px; display:flex; flex-direction:column; gap:8px; }
    .mini-title { font-size:11px; text-transform:uppercase; letter-spacing:0.06em; color:var(--dim); margin-bottom:2px; }
    .mini-row { display:flex; align-items:center; justify-content:space-between; font-size:12px; color:#cbd5e1; }
    .dot { width:8px; height:8px; border-radius:999px; display:inline-block; margin-right:8px; background:var(--dim); flex-shrink:0; }
    .dot.ok { background:var(--ok); box-shadow:0 0 8px rgba(52,211,153,0.45); }
    .dot.warn { background:var(--warn); }
    .sidebar-actions { border-top:1px solid var(--border); padding-top:14px; display:flex; flex-direction:column; gap:8px; }
    .quick-links { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:2px; }
    main.workspace { padding:24px 28px; display:flex; flex-direction:column; gap:18px; min-width:0; }
    .top-bar { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; border-bottom:1px solid var(--border); padding-bottom:16px; }
    .page-title { margin:0; font-size:19px; font-weight:600; color:#fff; }
    .page-desc { margin:4px 0 0; font-size:12.5px; color:var(--muted); }
    .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:14px; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:18px; display:flex; flex-direction:column; gap:12px; min-width:0; }
    .row-between { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; border:1px solid #334155; background:#141b27; color:var(--text); padding:7px 12px; border-radius:8px; font:inherit; font-size:12.5px; font-weight:500; cursor:pointer; white-space:nowrap; text-decoration:none; }
    .btn:hover { background:#1e293b; }
    .btn:disabled { opacity:0.55; cursor:not-allowed; }
    .btn-primary { background:var(--accent); border-color:var(--accent); color:#070b12; font-weight:600; }
    .btn-primary:hover { background:#7dd3fc; }
    .btn-danger { border-color:rgba(251,113,133,0.45); color:#fda4af; background:rgba(251,113,133,0.06); }
    .btn-danger:hover { background:rgba(251,113,133,0.14); }
    .btn-sm { padding:5px 10px; font-size:12px; }
    .btn.active-tab { border-color:var(--accent); color:var(--accent); background:rgba(56,189,248,0.08); }
    .muted { color:var(--muted); font-size:12.5px; }
    .dim { color:var(--dim); font-size:11.5px; }
    .ok-txt { color:var(--ok); }
    .warn-txt { color:var(--warn); }
    .err-txt { color:var(--err); }
    .input-row { display:flex; align-items:center; gap:8px; margin-top:6px; }
    .input { width:100%; min-width:0; background:var(--bg); border:1px solid #334155; border-radius:8px; padding:8px 10px; color:#fff; font:inherit; font-size:12.5px; }
    .input:focus { outline:none; border-color:var(--accent); }
    .input.mono { font-family:'JetBrains Mono',monospace; }
    .logs { background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:12px; height:270px; overflow:auto; font-size:11.5px; line-height:1.55; color:#cbd5e1; white-space:pre-wrap; margin:0; }
    .notice { border:1px solid var(--border); background:var(--surface); padding:10px 14px; border-radius:8px; font-size:12.5px; display:none; }
    .notice.show { display:block; }
    .banner-warn { border:1px solid rgba(251,191,36,0.35); background:rgba(251,191,36,0.07); border-radius:10px; padding:11px 14px; display:flex; align-items:center; justify-content:space-between; gap:12px; font-size:12.5px; flex-wrap:wrap; }
    @media (max-width: 920px) {
      .app-shell { grid-template-columns:1fr; }
      aside.sidebar { position:static; height:auto; border-right:none; border-bottom:1px solid var(--border); }
    }
  </style>
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar">
      <div>
        <div class="brand-box">
          <div class="brand-title">Webtoon RPG Studio</div>
          <div class="brand-sub mono">Masaüstü Başlatıcı v${ver.version} · :3848</div>
        </div>
        <div class="nav-stack">
          <button type="button" class="nav-btn active" data-tab="launcher">
            <span>Servisler &amp; Loglar</span>
          </button>
          <button type="button" class="nav-btn" data-tab="diagnostics">
            <span>Ön-Kontrol Teşhis</span>
            <span id="nav-diag-count" class="nav-count"></span>
          </button>
          <button type="button" class="nav-btn" data-tab="paths">
            <span>Yollar &amp; Kurulum</span>
          </button>
          <button type="button" class="nav-btn" data-tab="github">
            <span>GitHub Güncelleyici</span>
          </button>
        </div>

        <div class="mini-status">
          <div class="mini-title">Canlı Port Durumu</div>
          <div id="sidebar-mini-list" style="display:flex;flex-direction:column;gap:7px;"></div>
        </div>
      </div>

      <div class="sidebar-actions">
        <button type="button" id="start-all-btn" class="btn btn-primary" style="width:100%;">Tüm Sistemi Başlat</button>
        <button type="button" id="stop-all-btn" class="btn btn-danger" style="width:100%;">Hepsini Durdur</button>
        <div class="quick-links">
          <a class="btn btn-sm" href="http://127.0.0.1:3847/" target="_blank" rel="noopener noreferrer">Kasa :3847</a>
          <a class="btn btn-sm" href="http://127.0.0.1:8000/" target="_blank" rel="noopener noreferrer">ST :8000</a>
        </div>
      </div>
    </aside>

    <main class="workspace">
      <div id="global-notice" class="notice"></div>
      <div id="diag-summary-bar" class="banner-warn" style="display:none;"></div>

      <section id="tab-launcher" class="tab-panel" style="display:flex;flex-direction:column;gap:16px;">
        <div class="top-bar">
          <div>
            <h1 class="page-title">Servis Yönetimi ve Canlı Konsol</h1>
            <p class="page-desc">Sidecar, ComfyUI, LM Studio ve SillyTavern süreçlerini arka planda temizce yönetir.</p>
          </div>
          <button type="button" id="refresh-status-btn" class="btn">Durumu Yenile</button>
        </div>

        <div id="services-grid" class="grid-2"></div>

        <div class="card">
          <div class="row-between">
            <div>
              <strong style="font-size:14px;">Canlı Süreç Günlüğü</strong>
              <span id="log-line-count" class="dim mono" style="margin-left:8px;">0 satır</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm log-tab active-tab" data-log="sidecar">Sidecar</button>
              <button type="button" class="btn btn-sm log-tab" data-log="comfyui">ComfyUI</button>
              <button type="button" class="btn btn-sm log-tab" data-log="lmstudio">LM Studio</button>
              <button type="button" class="btn btn-sm log-tab" data-log="sillytavern">SillyTavern</button>
              <button type="button" id="clear-logs-btn" class="btn btn-sm">Temizle</button>
            </div>
          </div>
          <pre id="service-logs" class="logs">Log bekleniyor...</pre>
        </div>
      </section>

      <section id="tab-diagnostics" class="tab-panel" style="display:none;flex-direction:column;gap:16px;">
        <div class="top-bar">
          <div>
            <h1 class="page-title">Ön-Kontrol Sistem &amp; Model Teşhisi</h1>
            <p class="page-desc">Eksik eklenti, yamalanmamış SillyTavern ayarı, LM Studio modeli ve AnimaRefAdapter/ImageStitch düğümlerini tarar.</p>
          </div>
          <button type="button" id="recheck-diag-btn" class="btn btn-primary">Yeniden Tara</button>
        </div>
        <div id="diag-list" class="grid-2"></div>
      </section>

      <section id="tab-paths" class="tab-panel" style="display:none;flex-direction:column;gap:16px;">
        <div class="top-bar">
          <div>
            <h1 class="page-title">Yerel Program &amp; Klasör Yolları</h1>
            <p class="page-desc">Klasör seçici ile SillyTavern, ComfyUI ve LM Studio yollarını doğrudan seçin.</p>
          </div>
          <button type="button" id="autodetect-btn" class="btn">Otomatik Tara</button>
        </div>
        <form id="paths-form" class="card">
          <div class="grid-2">
            <div>
              <label class="muted">SillyTavern Ana Klasörü</label>
              <div class="input-row">
                <input id="cfg-st" class="input mono" placeholder="E:\\AIMODEL\\SillyTavern" />
                <button type="button" class="btn btn-sm" onclick="browsePath('cfg-st','folder','SillyTavern Klasörünü Seçin')">Seç...</button>
              </div>
            </div>
            <div>
              <label class="muted">ComfyUI Ana Klasörü</label>
              <div class="input-row">
                <input id="cfg-comfy" class="input mono" placeholder="E:\\AIMODEL\\ComfyUI_windows_portable" />
                <button type="button" class="btn btn-sm" onclick="browsePath('cfg-comfy','folder','ComfyUI Klasörünü Seçin')">Seç...</button>
              </div>
            </div>
            <div>
              <label class="muted">ComfyUI Başlatma Dosyası</label>
              <div class="input-row">
                <input id="cfg-comfy-script" class="input mono" placeholder="advanced\\run_nvidia_gpu_fast_fp16_accumulation.bat" />
                <button type="button" class="btn btn-sm" onclick="browsePath('cfg-comfy-script','file','ComfyUI Başlatma Dosyasını Seçin (.bat / .py)','Batch / Python (*.bat;*.cmd;*.py)|*.bat;*.cmd;*.py|All files (*.*)|*.*')">Seç...</button>
              </div>
            </div>
            <div>
              <label class="muted">LM Studio Exe (isteğe bağlı)</label>
              <div class="input-row">
                <input id="cfg-lms" class="input mono" placeholder="...\\LM Studio.exe" />
                <button type="button" class="btn btn-sm" onclick="browsePath('cfg-lms','file','LM Studio.exe Seçin')">Seç...</button>
              </div>
            </div>
          </div>
          <div class="row-between" style="padding-top:6px;">
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" id="patch-st-btn" class="btn">SillyTavern Ayarlarını Hasarsız Yamala</button>
              <button type="button" id="rebuild-exe-btn" class="btn">WebtoonRPG_Launcher.exe Oluştur / Yenile</button>
            </div>
            <button type="submit" class="btn btn-primary">Yolları Kaydet</button>
          </div>
        </form>
      </section>

      <section id="tab-github" class="tab-panel" style="display:none;flex-direction:column;gap:16px;">
        <div class="top-bar">
          <div>
            <h1 class="page-title">GitHub Otomatik Güncelleyici</h1>
            <p class="page-desc">Kişisel <code class="mono">sidecar-data/</code> ve <code class="mono">launcher-config.json</code> dosyalarını koruyarak günceller.</p>
          </div>
          <button type="button" id="check-gh-btn" class="btn btn-primary">Güncellemeleri Denetle</button>
        </div>
        <form id="gh-form" class="card">
          <div class="grid-2">
            <div><label class="muted">GitHub Kullanıcı / Organizasyon</label><div class="input-row"><input id="gh-owner" class="input mono" placeholder="kaygulugelmis-dev" /></div></div>
            <div><label class="muted">Depo Adı (Repo)</label><div class="input-row"><input id="gh-repo" class="input mono" placeholder="RPGWEBTOON" /></div></div>
            <div><label class="muted">Dal (Branch)</label><div class="input-row"><input id="gh-branch" class="input mono" placeholder="main" /></div></div>
            <div style="display:flex;align-items:flex-end;"><button type="submit" class="btn">Depo Bilgilerini Kaydet</button></div>
          </div>
        </form>
        <div id="gh-status-card" class="card">
          <span class="muted">Durum henüz kontrol edilmedi.</span>
        </div>
      </section>
    </main>
  </div>

  <script>
    let activeTab = 'launcher';
    let activeLogSvc = 'sidecar';
    let lastServices = {};
    let lastConfig = {};
    let lastDiag = null;

    function notify(msg, tone) {
      const el = document.getElementById('global-notice');
      el.className = 'notice show ' + (tone === 'err' ? 'err-txt' : tone === 'warn' ? 'warn-txt' : 'ok-txt');
      el.textContent = msg;
      clearTimeout(window.__noticeTimer);
      window.__noticeTimer = setTimeout(() => { el.className = 'notice'; }, 4800);
    }

    function esc(s) {
      return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function switchTab(tabId) {
      activeTab = tabId;
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
      document.querySelectorAll('.tab-panel').forEach((p) => { p.style.display = p.id === 'tab-' + tabId ? 'flex' : 'none'; });
      if (tabId === 'diagnostics') loadDiagnostics();
    }

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll('.log-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeLogSvc = btn.dataset.log;
        document.querySelectorAll('.log-tab').forEach((b) => b.classList.toggle('active-tab', b === btn));
        renderLogs();
      });
    });

    async function api(url, method = 'GET', body = null) {
      const res = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      return data;
    }

    window.browsePath = async (inputId, mode, title, filter) => {
      const input = document.getElementById(inputId);
      let currentVal = input ? input.value.trim() : '';
      if (inputId === 'cfg-comfy-script' && currentVal && !/^[a-zA-Z]:\\\\/.test(currentVal)) {
        const comfyRoot = (document.getElementById('cfg-comfy')?.value || '').trim();
        if (comfyRoot) currentVal = comfyRoot.replace(/[\\\\/]+$/, '') + '\\\\' + currentVal;
      }
      try {
        notify('Klasör/dosya penceresi açılıyor...', 'ok');
        const payload = { mode, initialDir: currentVal, title };
        if (filter) payload.filter = filter;
        const res = await api('/api/pick-path', 'POST', payload);
        if (!res.canceled && res.path && input) {
          input.value = res.path;
          notify('Seçildi: ' + res.path, 'ok');
        }
      } catch (e) {
        notify(e.message, 'err');
      }
    };

    function renderServices() {
      const grid = document.getElementById('services-grid');
      const mini = document.getElementById('sidebar-mini-list');
      const items = Object.values(lastServices);
      const shortNames = { sidecar: 'Sidecar :3847', comfyui: 'ComfyUI :8188', lmstudio: 'LM Studio :1234', sillytavern: 'SillyTavern :8000' };
      const hints = {
        sidecar: 'Yerel orkestratör & görsel kasa',
        comfyui: lastConfig.comfyUiDir ? (lastConfig.comfyUiDir + ' · ' + (lastConfig.comfyLaunchScript || 'advanced\\\\run_nvidia_gpu_fast_fp16_accumulation.bat')) : 'Klasör tanımlanmadı',
        lmstudio: lastConfig.lmStudioPath || 'Port 1234 (lms CLI / masaüstü)',
        sillytavern: lastConfig.sillyTavernDir || 'Klasör tanımlanmadı',
      };

      mini.innerHTML = items.map((s) => {
        const active = s.managedRunning || s.externalRunning;
        return '<div class="mini-row">' +
          '<span style="display:flex;align-items:center;"><span class="dot ' + (active ? 'ok' : '') + '"></span>' + esc(shortNames[s.id] || s.id) + '</span>' +
          '<span class="mono ' + (active ? 'ok-txt' : 'dim') + '">' + (active ? 'Aktif' : 'Kapalı') + '</span>' +
        '</div>';
      }).join('');

      grid.innerHTML = items.map((s) => {
        const active = s.managedRunning || s.externalRunning;
        const statusLabel = s.managedRunning ? 'Launcher ile Açık (PID ' + s.pid + ')' : s.externalRunning ? 'Harici Açık' : 'Kapalı';
        const tone = active ? 'ok-txt' : 'warn-txt';
        return '<div class="card">' +
          '<div class="row-between">' +
            '<div style="display:flex;align-items:center;min-width:0;">' +
              '<span class="dot ' + (active ? 'ok' : 'warn') + '"></span>' +
              '<strong style="font-size:14px;">' + esc(s.label) + '</strong>' +
            '</div>' +
            '<span class="mono ' + tone + '" style="font-size:11.5px;">' + esc(statusLabel) + '</span>' +
          '</div>' +
          '<div class="dim mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(hints[s.id] || '') + '">' + esc(hints[s.id] || '') + '</div>' +
          '<div class="row-between">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="btn btn-sm btn-primary" onclick="svcCmd(\\'' + s.id + '\\',\\'start\\')">Başlat</button>' +
              '<button type="button" class="btn btn-sm" onclick="svcCmd(\\'' + s.id + '\\',\\'stop\\')">Durdur</button>' +
              '<button type="button" class="btn btn-sm" onclick="svcCmd(\\'' + s.id + '\\',\\'restart\\')">Yenile</button>' +
              '<button type="button" class="btn btn-sm" onclick="selectLog(\\'' + s.id + '\\')">Log</button>' +
            '</div>' +
            (s.id === 'sillytavern' && active ? '<a class="btn btn-sm" href="http://127.0.0.1:8000" target="_blank">ST Aç</a>' : '') +
            (s.id === 'sidecar' && active ? '<a class="btn btn-sm" href="http://127.0.0.1:3847" target="_blank">Kasa Aç</a>' : '') +
            (s.id === 'comfyui' && active ? '<a class="btn btn-sm" href="http://127.0.0.1:8188" target="_blank">Comfy Aç</a>' : '') +
          '</div>' +
        '</div>';
      }).join('');
      renderLogs();
    }

    window.selectLog = (id) => {
      activeLogSvc = id;
      document.querySelectorAll('.log-tab').forEach((b) => b.classList.toggle('active-tab', b.dataset.log === id));
      renderLogs();
    };

    function renderLogs() {
      const svc = lastServices[activeLogSvc];
      const lines = (svc && svc.logs) ? svc.logs : [];
      document.getElementById('log-line-count').textContent = lines.length + ' satır';
      const box = document.getElementById('service-logs');
      box.textContent = lines.length ? lines.join('\\n') : '[' + activeLogSvc + '] Henüz çıktı yok.';
      box.scrollTop = box.scrollHeight;
    }

    document.getElementById('clear-logs-btn').addEventListener('click', async () => {
      try {
        await api('/api/process/' + activeLogSvc + '/clear-logs', 'POST', {});
        await refreshProcessStatus();
      } catch (e) { notify(e.message, 'err'); }
    });

    window.svcCmd = async (id, act) => {
      try {
        const verb = act === 'start' ? 'başlatılıyor...' : act === 'stop' ? 'durduruluyor...' : 'yeniden başlatılıyor...';
        notify(id + ' ' + verb, 'ok');
        const res = await api('/api/process/' + id + '/' + act, 'POST', {});
        if (res && res.starting) {
          notify(id + ' arka planda yükleniyor (logları izleyebilirsiniz)...', 'ok');
        }
        await refreshProcessStatus();
      } catch (e) {
        selectLog(id);
        await refreshProcessStatus();
        notify(e.message, 'err');
      }
    };

    document.getElementById('refresh-status-btn').addEventListener('click', refreshProcessStatus);

    document.getElementById('start-all-btn').addEventListener('click', async () => {
      try {
        notify('Tüm servisler sırayla başlatılıyor...', 'ok');
        const res = await api('/api/process/start-all', 'POST', {});
        await refreshProcessStatus();
        const failed = Object.entries(res?.results || {}).filter(([, r]) => r && r.ok === false);
        if (failed.length > 0) {
          selectLog(failed[0][0]);
          notify(failed[0][0] + ' başlatılamadı: ' + (failed[0][1].error || 'hata'), 'err');
        } else {
          notify('Tüm mevcut servisler başlatıldı.', 'ok');
        }
      } catch (e) { notify(e.message, 'err'); }
    });

    document.getElementById('stop-all-btn').addEventListener('click', async () => {
      try {
        await api('/api/process/stop-all', 'POST', {});
        await refreshProcessStatus();
        notify('Yönetilen servisler durduruldu.', 'warn');
      } catch (e) { notify(e.message, 'err'); }
    });

    async function refreshProcessStatus() {
      try {
        const data = await api('/api/process/status');
        lastServices = data.services || {};
        renderServices();
      } catch {}
    }

    function updateDiagSummaryBar(diagData) {
      const checks = (diagData && diagData.checks) || [];
      const issues = checks.filter((c) => c.status !== 'ok');
      const countEl = document.getElementById('nav-diag-count');
      const bar = document.getElementById('diag-summary-bar');
      countEl.textContent = issues.length > 0 ? String(issues.length) : '';
      if (issues.length > 0) {
        bar.style.display = 'flex';
        bar.innerHTML = '<span class="warn-txt">' + issues.length + ' sistem maddesi kontrol gerektiriyor: <strong>' + esc(issues[0].title) + '</strong></span>' +
          '<button type="button" class="btn btn-sm" onclick="switchTab(\\'diagnostics\\')">Teşhise Git</button>';
      } else {
        bar.style.display = 'none';
      }
    }

    async function loadDiagnostics() {
      const list = document.getElementById('diag-list');
      if (activeTab === 'diagnostics') {
        list.innerHTML = '<div class="card"><span class="muted">Sistem taranıyor...</span></div>';
      }
      try {
        lastDiag = await api('/api/diagnostics');
        updateDiagSummaryBar(lastDiag);
        list.innerHTML = (lastDiag.checks || []).map((c, idx) => {
          const tone = c.status === 'ok' ? 'ok-txt' : c.status === 'error' ? 'err-txt' : 'warn-txt';
          const statusWord = c.status === 'ok' ? 'Hazır' : c.status === 'error' ? 'Hata' : 'Kontrol / Eksik';
          return '<div class="card">' +
            '<div class="row-between"><strong>' + esc(c.title) + '</strong><span class="mono ' + tone + '" style="font-size:12px;">' + statusWord + '</span></div>' +
            '<div class="muted" style="line-height:1.45;">' + esc(c.detail) + '</div>' +
            (c.extraCommand ? '<pre class="logs" style="height:auto;padding:8px;">' + esc(c.extraCommand) + '</pre>' : '') +
            (c.fixAction ? '<div><button type="button" class="btn btn-sm btn-primary" onclick="runFix(' + idx + ')">' + esc(c.fixLabel || 'Otomatik Düzelt') + '</button></div>' : '') +
          '</div>';
        }).join('');
      } catch (e) {
        list.innerHTML = '<div class="card err-txt">' + esc(e.message) + '</div>';
      }
    }

    window.runFix = async (idx) => {
      const item = lastDiag?.checks?.[idx];
      if (!item?.fixAction) return;
      try {
        if (item.fixAction === 'patch_st') {
          await api('/api/fix/patch-st', 'POST', {});
          notify('SillyTavern eklentisi ve settings.json hasarsız yamalandı.', 'ok');
        } else if (item.fixAction === 'sync_comfy_models') {
          await api('/api/fix/sync-comfy-model', 'POST', item.fixPayload || {});
          notify('ComfyUI model adları Sidecar ayarına eşitlendi.', 'ok');
        } else if (item.fixAction === 'start_sidecar') {
          await api('/api/process/sidecar/start', 'POST', {});
        } else if (item.fixAction === 'start_lmstudio') {
          await api('/api/process/lmstudio/start', 'POST', {});
        } else if (item.fixAction === 'start_comfyui') {
          await api('/api/process/comfyui/start', 'POST', {});
        }
        await refreshProcessStatus();
        await loadDiagnostics();
      } catch (e) {
        notify(e.message, 'err');
      }
    };

    document.getElementById('recheck-diag-btn').addEventListener('click', loadDiagnostics);

    async function loadConfigIntoForms() {
      const data = await api('/api/config');
      const c = data.config || {};
      lastConfig = c;
      document.getElementById('cfg-st').value = c.sillyTavernDir || '';
      document.getElementById('cfg-comfy').value = c.comfyUiDir || '';
      document.getElementById('cfg-comfy-script').value = c.comfyLaunchScript || 'advanced\\run_nvidia_gpu_fast_fp16_accumulation.bat';
      document.getElementById('cfg-lms').value = c.lmStudioPath || '';
      document.getElementById('gh-owner').value = c.repoOwner || '';
      document.getElementById('gh-repo').value = c.repoName || 'RPGWEBTOON';
      document.getElementById('gh-branch').value = c.branch || 'main';
    }

    document.getElementById('paths-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('/api/config', 'PUT', {
        sillyTavernDir: document.getElementById('cfg-st').value.trim(),
        comfyUiDir: document.getElementById('cfg-comfy').value.trim(),
        comfyLaunchScript: document.getElementById('cfg-comfy-script').value.trim(),
        lmStudioPath: document.getElementById('cfg-lms').value.trim(),
      });
      await loadConfigIntoForms();
      renderServices();
      notify('Klasör yolları kaydedildi.', 'ok');
    });

    document.getElementById('autodetect-btn').addEventListener('click', async () => {
      await api('/api/config/autodetect', 'POST', {});
      await loadConfigIntoForms();
      renderServices();
      notify('Otomatik tarama tamamlandı.', 'ok');
    });

    document.getElementById('patch-st-btn').addEventListener('click', async () => {
      try {
        await api('/api/fix/patch-st', 'POST', {});
        notify('SillyTavern ayarları mevcut tema ve personalar korunarak yamalandı.', 'ok');
      } catch (e) { notify(e.message, 'err'); }
    });

    document.getElementById('rebuild-exe-btn').addEventListener('click', async () => {
      try {
        notify('WebtoonRPG_Launcher.exe derleniyor...', 'ok');
        const res = await api('/api/rebuild-exe', 'POST', {});
        notify(res.pendingRestart
          ? 'Yeni .EXE derlendi (WebtoonRPG_Launcher.new.exe — mevcut .EXE kapanınca güncelleyin).'
          : 'WebtoonRPG_Launcher.exe başarıyla güncellendi!', 'ok');
      } catch (e) { notify(e.message, 'err'); }
    });

    document.getElementById('gh-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await api('/api/config', 'PUT', {
        repoOwner: document.getElementById('gh-owner').value.trim(),
        repoName: document.getElementById('gh-repo').value.trim(),
        branch: document.getElementById('gh-branch').value.trim() || 'main',
      });
      await loadConfigIntoForms();
      notify('GitHub depo bilgisi kaydedildi.', 'ok');
    });

    document.getElementById('check-gh-btn').addEventListener('click', async () => {
      const card = document.getElementById('gh-status-card');
      card.innerHTML = '<span class="muted">GitHub kontrol ediliyor...</span>';
      try {
        const res = await api('/api/github/check');
        if (res.error) {
          card.innerHTML = '<div class="warn-txt">' + esc(res.error) + '</div>';
          return;
        }
        const shaInfo = res.remoteCommitSha ? ' · commit ' + esc(res.remoteCommitSha.slice(0, 7)) : '';
        card.innerHTML = '<div class="row-between">' +
          '<div><strong>' + esc(res.repo) + ' (' + esc(res.branch) + ')</strong>' +
          '<div class="muted mono" style="margin-top:4px;">Yerel: v' + esc(res.localVersion) + ' · GitHub: v' + esc(res.remoteVersion) + shaInfo + '</div>' +
          (res.notes ? '<div class="muted" style="margin-top:6px;">' + esc(res.notes) + '</div>' : '') +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            (res.updateAvailable
              ? '<button type="button" id="apply-gh-btn" class="btn btn-primary">Güncellemeyi Çek ve Uygula</button>'
              : '<span class="ok-txt mono">En güncel sürüm kurulu</span><button type="button" id="apply-gh-btn" class="btn btn-sm">Dosyaları Yeniden Eşitle</button>') +
          '</div>' +
        '</div>';
        document.getElementById('apply-gh-btn')?.addEventListener('click', async () => {
          const btn = document.getElementById('apply-gh-btn');
          if (btn) btn.disabled = true;
          try {
            const beforeHealth = await api('/health').catch(() => ({}));
            const oldPid = beforeHealth?.pid || 0;
            notify('GitHub güncellemesi indiriliyor ve uygulanıyor...', 'ok');
            const up = await api('/api/github/update', 'POST', {});
            if (up.restarting) {
              notify('Güncelleme tamamlandı (v' + up.version + '). Başlatıcı yeni sürümle otomatik yeniden başlatılıyor, sayfa yeniden bağlanacak...', 'ok');
              const deadline = Date.now() + 25000;
              const waitReload = async () => {
                while (Date.now() < deadline) {
                  await new Promise((r) => setTimeout(r, 650));
                  try {
                    const h = await fetch('/health?t=' + Date.now(), { cache: 'no-store' });
                    if (h.ok) {
                      const hd = await h.json().catch(() => ({}));
                      if (hd?.ok && (!oldPid || hd.pid !== oldPid || hd.version === up.version)) {
                        window.location.reload();
                        return;
                      }
                    }
                  } catch {}
                }
                notify('Başlatıcı yeniden başladı ancak tarayıcı yenilenemedi — sayfayı F5 ile yenileyebilirsiniz.', 'warn');
              };
              waitReload();
            } else {
              notify('Güncelleme tamamlandı (v' + up.version + ' · yöntem: ' + up.method + ').', 'ok');
              document.getElementById('check-gh-btn').click();
            }
          } catch (e) {
            if (btn) btn.disabled = false;
            notify(e.message, 'err');
          }
        });
      } catch (e) {
        card.innerHTML = '<div class="err-txt">' + esc(e.message) + '</div>';
      }
    });

    loadConfigIntoForms().then(() => {
      refreshProcessStatus();
      loadDiagnostics();
    });
    setInterval(refreshProcessStatus, 2500);
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${LAUNCHER_PORT}`);

  try {
    if ((reqUrl.pathname === '/' || reqUrl.pathname === '/ui') && req.method === 'GET') {
      const html = renderLauncherHtml();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    if (reqUrl.pathname === '/health' && req.method === 'GET') {
      const ver = readVersionMeta();
      sendJson(res, 200, { ok: true, version: ver.version, port: LAUNCHER_PORT, pid: process.pid });
      return;
    }

    if (reqUrl.pathname === '/api/config' && req.method === 'GET') {
      sendJson(res, 200, { config: readLauncherConfig() });
      return;
    }

    if (reqUrl.pathname === '/api/config' && req.method === 'PUT') {
      const incoming = await readJsonBody(req);
      const merged = { ...readLauncherConfig(), ...incoming, comfyScriptMigratedV604: true, repoMigratedV605: true };
      const norm = normalizeComfyPaths(merged.comfyUiDir, merged.comfyLaunchScript);
      const gh = normalizeGithubRepoFields(merged.repoOwner, merged.repoName);
      const next = {
        ...merged,
        comfyUiDir: norm.comfyUiDir || DEFAULT_COMFY_DIR,
        comfyLaunchScript: norm.comfyLaunchScript || DEFAULT_COMFY_SCRIPT,
        repoOwner: gh.repoOwner,
        repoName: gh.repoName,
      };
      writeLauncherConfig(next);
      sendJson(res, 200, { config: next });
      return;
    }

    if (reqUrl.pathname === '/api/config/autodetect' && req.method === 'POST') {
      const cfg = readLauncherConfig();
      const detected = autoDetectPaths();
      const next = {
        ...cfg,
        sillyTavernDir: detected.sillyTavernDir || cfg.sillyTavernDir,
        comfyUiDir: detected.comfyUiDir || cfg.comfyUiDir,
        comfyLaunchScript: detected.comfyLaunchScript || cfg.comfyLaunchScript,
        lmStudioPath: detected.lmStudioPath || cfg.lmStudioPath,
      };
      writeLauncherConfig(next);
      sendJson(res, 200, { config: next, detected });
      return;
    }

    if (reqUrl.pathname === '/api/process/status' && req.method === 'GET') {
      sendJson(res, 200, { services: await getServicesOverview() });
      return;
    }

    if (reqUrl.pathname === '/api/process/start-all' && req.method === 'POST') {
      const cfg = readLauncherConfig();
      const results = {};
      results.lmstudio = await startService('lmstudio').catch((e) => ({ ok: false, error: e.message }));
      results.sidecar = await startService('sidecar').catch((e) => ({ ok: false, error: e.message }));
      if (cfg.comfyUiDir) {
        results.comfyui = await startService('comfyui').catch((e) => ({ ok: false, error: e.message }));
      }
      if (cfg.sillyTavernDir) {
        results.sillytavern = await startService('sillytavern').catch((e) => ({ ok: false, error: e.message }));
      }
      sendJson(res, 200, { ok: true, results, services: await getServicesOverview() });
      return;
    }

    if (reqUrl.pathname === '/api/process/stop-all' && req.method === 'POST') {
      for (const id of ['sillytavern', 'comfyui', 'sidecar', 'lmstudio']) {
        await stopService(id).catch(() => null);
      }
      sendJson(res, 200, { ok: true, services: await getServicesOverview() });
      return;
    }

    const procMatch = reqUrl.pathname.match(/^\/api\/process\/([a-z0-9]+)\/(start|stop|restart|clear-logs)$/);
    if (procMatch && req.method === 'POST') {
      const [, id, act] = procMatch;
      if (act === 'clear-logs') {
        if (services[id]) services[id].logs = [];
        sendJson(res, 200, { ok: true, services: await getServicesOverview() });
        return;
      }
      let result;
      if (act === 'restart') {
        await stopService(id).catch(() => null);
        result = await startService(id);
      } else {
        result = act === 'start' ? await startService(id) : await stopService(id);
      }
      sendJson(res, 200, { ...result, services: await getServicesOverview() });
      return;
    }

    if (reqUrl.pathname === '/api/pick-path' && req.method === 'POST') {
      const body = await readJsonBody(req);
      sendJson(res, 200, await pickWindowsPath(body || {}));
      return;
    }

    if (reqUrl.pathname === '/api/rebuild-exe' && req.method === 'POST') {
      const cfg = readLauncherConfig();
      const exeRes = await compileLauncherExe(cfg.sillyTavernDir);
      if (!exeRes.ok) {
        sendJson(res, 500, { error: exeRes.error });
        return;
      }
      sendJson(res, 200, exeRes);
      return;
    }

    if (reqUrl.pathname === '/api/diagnostics' && req.method === 'GET') {
      sendJson(res, 200, await runFullDiagnostics());
      return;
    }

    if (reqUrl.pathname === '/api/fix/patch-st' && req.method === 'POST') {
      const cfg = readLauncherConfig();
      const result = patchSillyTavern(cfg.sillyTavernDir);
      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/api/fix/sync-comfy-model' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const cfg = readLauncherConfig();
      const allowed = ['engineMode', 'unetName', 'clipName', 'vaeName', 'turboLoraName', 'refAdapterLora'];
      const patch = {};
      for (const k of allowed) {
        if (typeof body[k] === 'string' && body[k].trim()) patch[k] = body[k].trim();
      }
      if (fs.existsSync(SIDECAR_DB_PATH)) {
        const db = JSON.parse(fs.readFileSync(SIDECAR_DB_PATH, 'utf8'));
        db.config = { ...(db.config || {}), ...patch };
        fs.writeFileSync(SIDECAR_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
      }
      await fetch(`${cfg.sidecarUrl}/v1/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }).catch(() => null);
      sendJson(res, 200, { ok: true, patch });
      return;
    }

    if (reqUrl.pathname === '/api/github/check' && req.method === 'GET') {
      sendJson(res, 200, await checkGithubUpdate());
      return;
    }

    if (reqUrl.pathname === '/api/github/update' && req.method === 'POST') {
      const result = await applyGithubUpdate();
      sendJson(res, 200, result);
      if (result?.restarting) {
        scheduleSelfRestart(550);
      }
      return;
    }

    if (reqUrl.pathname === '/api/launcher/restart' && req.method === 'POST') {
      sendJson(res, 200, { ok: true, restarting: true, pid: process.pid });
      scheduleSelfRestart(450);
      return;
    }

    sendJson(res, 404, { error: 'Bilinmeyen endpoint' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

const LAUNCHER_BIND_HOST = process.env.LAUNCHER_HOST || '0.0.0.0';
server.listen(LAUNCHER_PORT, LAUNCHER_BIND_HOST, () => {
  readLauncherConfig();
  const lanIps = getLocalLanIpv4List();
  const lanMsg = lanIps.length ? ` (Yerel Ağ: http://${lanIps[0]}:${LAUNCHER_PORT})` : '';
  console.log(`[Webtoon RPG Studio Launcher v${readVersionMeta().version}] http://127.0.0.1:${LAUNCHER_PORT}${lanMsg} adresinde hazır.`);
});
