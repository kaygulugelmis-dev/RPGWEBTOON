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
const SIDECAR_DEBUG_DIR = path.join(__dirname, 'sidecar-data', 'debug');
const SIDECAR_REFS_DIR = path.join(__dirname, 'sidecar-data', 'refs');
const SIDECAR_DEBUG_TRACES_PATH = path.join(__dirname, 'sidecar-data', 'debug-traces.json');
const SIDECAR_PASS2_TRACES_PATH = path.join(__dirname, 'sidecar-data', 'pass2-traces.json');

const CORE_FILES_FOR_ST_ROOT = [
  'sidecar-server.mjs',
  'sidecar-ui.mjs',
  'lore-engine.mjs',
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
      version: '8.0.1',
      releasedAt: '2026-12-10',
      defaultRepoOwner: 'kaygulugelmis-dev',
      defaultRepoName: 'RPGWEBTOON',
      defaultBranch: 'main',
      notes: '',
    };
  }
}

function readLauncherDebugTraces() {
  try {
    if (!fs.existsSync(SIDECAR_DEBUG_TRACES_PATH)) {
      return { updatedAt: null, maxTraces: 50, traces: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(SIDECAR_DEBUG_TRACES_PATH, 'utf8'));
    return {
      updatedAt: parsed?.updatedAt || null,
      maxTraces: Number(parsed?.maxTraces || 50),
      traces: Array.isArray(parsed?.traces) ? parsed.traces : [],
    };
  } catch {
    return { updatedAt: null, maxTraces: 50, traces: [] };
  }
}

function readLauncherPass2Traces() {
  try {
    if (!fs.existsSync(SIDECAR_PASS2_TRACES_PATH)) {
      return { updatedAt: null, maxTraces: 20, traces: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(SIDECAR_PASS2_TRACES_PATH, 'utf8'));
    return {
      updatedAt: parsed?.updatedAt || null,
      maxTraces: Number(parsed?.maxTraces || 20),
      traces: Array.isArray(parsed?.traces) ? parsed.traces : [],
    };
  } catch {
    return { updatedAt: null, maxTraces: 20, traces: [] };
  }
}

function clearLauncherPass2Traces() {
  try {
    const dataDir = path.dirname(SIDECAR_PASS2_TRACES_PATH);
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const payload = JSON.stringify({ updatedAt: new Date().toISOString(), maxTraces: 20, traces: [] }, null, 2);
    const tmpPath = `${SIDECAR_PASS2_TRACES_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, SIDECAR_PASS2_TRACES_PATH);
  } catch {}
}

function clearLauncherDebugTraces() {
  try {
    const dataDir = path.dirname(SIDECAR_DEBUG_TRACES_PATH);
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(SIDECAR_DEBUG_DIR)) {
      for (const f of fs.readdirSync(SIDECAR_DEBUG_DIR)) {
        if (f.endsWith('.png')) {
          try { fs.unlinkSync(path.join(SIDECAR_DEBUG_DIR, f)); } catch {}
        }
      }
    }
    const payload = JSON.stringify({ updatedAt: new Date().toISOString(), maxTraces: 50, traces: [] }, null, 2);
    const tmpPath = `${SIDECAR_DEBUG_TRACES_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, SIDECAR_DEBUG_TRACES_PATH);
  } catch {}
}

function isTailscaleIpv4(ip) {
  const m = String(ip || '').match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  return a === 100 && b >= 64 && b <= 127;
}

function getNetworkInfo() {
  const tailscaleIps = [];
  const lanIps = [];
  const otherIps = [];
  try {
    const nets = os.networkInterfaces();
    for (const [ifName, entries] of Object.entries(nets || {})) {
      const lower = String(ifName || '').toLowerCase();
      const isTsIface = /tailscale/.test(lower);
      const isVirtualNonTs = !isTsIface && /(vethernet|wsl|docker|hyper-v|virtualbox|vmware|loopback)/.test(lower);
      for (const info of entries || []) {
        if (!info || info.family !== 'IPv4' || info.internal || !info.address) continue;
        const ip = info.address;
        if (isTsIface || isTailscaleIpv4(ip)) {
          if (!tailscaleIps.includes(ip)) tailscaleIps.push(ip);
        } else if (!isVirtualNonTs) {
          if (!lanIps.includes(ip)) lanIps.push(ip);
        } else if (!otherIps.includes(ip)) {
          otherIps.push(ip);
        }
      }
    }
  } catch {}
  return {
    tailscaleIps,
    lanIps,
    allIps: [...tailscaleIps, ...lanIps, ...otherIps],
  };
}

function getLocalLanIpv4List() {
  return getNetworkInfo().allIps;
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

async function getNetworkInfoWithTailscaleCli() {
  const base = getNetworkInfo();
  if (!base.tailscaleIps.length) {
    try {
      const tsRes = await execAsync('tailscale', ['ip', '-4'], { timeout: 2500 });
      if (tsRes.ok && tsRes.stdout) {
        for (const line of tsRes.stdout.split(/\r?\n/)) {
          const ip = line.trim();
          if (isTailscaleIpv4(ip) && !base.tailscaleIps.includes(ip)) {
            base.tailscaleIps.push(ip);
            if (!base.allIps.includes(ip)) base.allIps.unshift(ip);
          }
        }
      }
    } catch {}
  }
  return base;
}

function inspectSillyTavernRemoteConfig(stDir) {
  const cfgPath = stDir ? path.join(stDir, 'config.yaml') : '';
  if (!cfgPath || !fs.existsSync(cfgPath)) {
    return { exists: false, listenEnabled: false, whitelistMode: true, whitelistEntries: [], allowsLan: false, allowsTailscale: false };
  }
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const lines = raw.split(/\r?\n/);
  let listenEnabled = false;
  let whitelistMode = true;
  const whitelistEntries = [];
  let inWhitelist = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (/^listen\s*:\s*(true|false)/i.test(trimmed) && !line.startsWith(' ') && !line.startsWith('\t')) {
      listenEnabled = /true/i.test(trimmed);
      inWhitelist = false;
      continue;
    }
    if (/^whitelistMode\s*:\s*(true|false)/i.test(trimmed) && !line.startsWith(' ') && !line.startsWith('\t')) {
      whitelistMode = /true/i.test(trimmed);
      inWhitelist = false;
      continue;
    }
    const inlineWl = trimmed.match(/^whitelist\s*:\s*\[(.*)\]\s*(?:#.*)?$/);
    if (inlineWl && !line.startsWith(' ') && !line.startsWith('\t')) {
      for (const item of inlineWl[1].split(',')) {
        const cleaned = item.trim().replace(/^['"]|['"]$/g, '');
        if (cleaned) whitelistEntries.push(cleaned);
      }
      inWhitelist = false;
      continue;
    }
    if (/^whitelist\s*:\s*(?:#.*)?$/.test(trimmed) && !line.startsWith(' ') && !line.startsWith('\t')) {
      inWhitelist = true;
      continue;
    }
    if (inWhitelist) {
      if (!line.startsWith(' ') && !line.startsWith('\t') && !line.startsWith('-')) {
        inWhitelist = false;
      } else {
        const m = trimmed.match(/^-\s*(.+?)\s*(?:#.*)?$/);
        if (m) {
          const val = m[1].trim().replace(/^['"]|['"]$/g, '');
          if (val) whitelistEntries.push(val);
        }
      }
    }
  }

  const allowsTailscale = !whitelistMode || whitelistEntries.some((w) => /^100\.(64\.0\.0\/10|\*)/.test(w) || isTailscaleIpv4(w.split('/')[0]));
  const allowsLan = !whitelistMode || whitelistEntries.some((w) => /^192\.168\./.test(w) || /^10\./.test(w) || /^0\.0\.0\.0/.test(w));
  return {
    exists: true,
    path: cfgPath,
    listenEnabled,
    whitelistMode,
    whitelistEntries,
    allowsLan,
    allowsTailscale,
  };
}

function patchSillyTavernRemoteConfig(stDir) {
  const cfgPath = stDir ? path.join(stDir, 'config.yaml') : '';
  if (!cfgPath || !fs.existsSync(cfgPath)) {
    throw new Error('SillyTavern config.yaml bulunamadı. Önce SillyTavern klasörünü doğrulayın.');
  }
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const backupPath = `${cfgPath}.bak.${Date.now()}`;
  fs.writeFileSync(backupPath, raw, 'utf8');

  const requiredCidrs = ['::1', '127.0.0.1', '192.168.0.0/16', '100.64.0.0/10', '10.0.0.0/8', '172.16.0.0/12'];
  const lines = raw.split(/\r?\n/);
  const out = [];
  let foundListen = false;
  let foundWhitelist = false;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const isTopLevel = !line.startsWith(' ') && !line.startsWith('\t');

    if (isTopLevel && /^listen\s*:\s*(true|false)/i.test(trimmed)) {
      out.push('listen: true');
      foundListen = true;
      i++;
      continue;
    }

    if (isTopLevel && /^whitelist\s*:/i.test(trimmed)) {
      foundWhitelist = true;
      const existing = [];
      const inlineWl = trimmed.match(/^whitelist\s*:\s*\[(.*)\]\s*(?:#.*)?$/);
      if (inlineWl) {
        for (const item of inlineWl[1].split(',')) {
          const cleaned = item.trim().replace(/^['"]|['"]$/g, '');
          if (cleaned) existing.push(cleaned);
        }
        i++;
      } else {
        i++;
        while (i < lines.length) {
          const nxt = lines[i];
          const nt = nxt.trim();
          if (!nt || nt.startsWith('#')) {
            i++;
            continue;
          }
          if (!nxt.startsWith(' ') && !nxt.startsWith('\t') && !nxt.startsWith('-')) {
            break;
          }
          const m = nt.match(/^-\s*(.+?)\s*(?:#.*)?$/);
          if (m) {
            const val = m[1].trim().replace(/^['"]|['"]$/g, '');
            if (val) existing.push(val);
          }
          i++;
        }
      }
      const merged = [];
      for (const entry of [...existing, ...requiredCidrs]) {
        if (entry && !merged.includes(entry)) merged.push(entry);
      }
      out.push('whitelist:');
      for (const entry of merged) {
        out.push(`  - ${entry}`);
      }
      continue;
    }

    out.push(line);
    i++;
  }

  if (!foundListen) out.unshift('listen: true');
  if (!foundWhitelist) {
    out.push('whitelist:');
    for (const entry of requiredCidrs) out.push(`  - ${entry}`);
  }

  fs.writeFileSync(cfgPath, out.join('\n'), 'utf8');
  return { ok: true, cfgPath, backupPath };
}

const FIREWALL_RULES_SPEC = [
  { name: 'Webtoon RPG Sidecar 3847', port: 3847 },
  { name: 'Webtoon RPG Launcher 3848', port: 3848 },
  { name: 'Webtoon RPG SillyTavern 8000', port: 8000 },
];

async function checkWindowsFirewallRules() {
  if (process.platform !== 'win32') {
    return { checked: false, allAllowedAny: true, issues: [] };
  }
  const issues = [];
  for (const r of FIREWALL_RULES_SPEC) {
    const res = await execAsync('netsh', ['advfirewall', 'firewall', 'show', 'rule', `name=${r.name}`, 'verbose'], { timeout: 5000 });
    if (!res.ok || !/Profiles:\s*.*(?:Public|Domain,Private,Public|All)/i.test(res.stdout)) {
      issues.push(`${r.port}`);
    }
  }
  return { checked: true, allAllowedAny: issues.length === 0, issues };
}

async function applyWindowsFirewallRules() {
  if (process.platform !== 'win32') {
    return { ok: true, skipped: true };
  }
  const cmds = [];
  for (const r of FIREWALL_RULES_SPEC) {
    cmds.push(`netsh advfirewall firewall delete rule name="${r.name}" >nul 2>&1`);
    cmds.push(`netsh advfirewall firewall add rule name="${r.name}" dir=in action=allow protocol=TCP localport=${r.port} profile=any`);
  }

  // First try direct execution (succeeds if Launcher already runs elevated)
  let directOk = true;
  for (const r of FIREWALL_RULES_SPEC) {
    await execAsync('netsh', ['advfirewall', 'firewall', 'delete', 'rule', `name=${r.name}`], { timeout: 4000 });
    const addRes = await execAsync('netsh', [
      'advfirewall', 'firewall', 'add', 'rule',
      `name=${r.name}`, 'dir=in', 'action=allow', 'protocol=TCP', `localport=${r.port}`, 'profile=any',
    ], { timeout: 5000 });
    if (!addRes.ok) {
      directOk = false;
      break;
    }
  }
  if (directOk) {
    return { ok: true, elevated: false };
  }

  // Fallback: trigger UAC elevation via PowerShell Start-Process -Verb RunAs
  const joinedCmd = cmds.join(' & ');
  const psArgs = [
    '-NoProfile',
    '-Command',
    `Start-Process cmd.exe -Verb RunAs -Wait -ArgumentList '/c ${joinedCmd.replace(/'/g, "''")}'`,
  ];
  const elevRes = await execAsync('powershell', psArgs, { timeout: 35000 });
  const verify = await checkWindowsFirewallRules();
  return { ok: verify.allAllowedAny || elevRes.ok, elevated: true, issues: verify.issues };
}

async function fixRemoteAccessAll(cfg) {
  const results = { configPatched: false, firewallOk: false, stRestarted: false };
  if (cfg.sillyTavernDir && fs.existsSync(path.join(cfg.sillyTavernDir, 'config.yaml'))) {
    patchSillyTavernRemoteConfig(cfg.sillyTavernDir);
    results.configPatched = true;
  }
  const fw = await applyWindowsFirewallRules();
  results.firewallOk = Boolean(fw.ok);

  if (services.sillytavern?.proc && services.sillytavern.status === 'running') {
    await stopService('sillytavern').catch(() => null);
    await startService('sillytavern').catch(() => null);
    results.stRestarted = true;
  }

  const netInfo = await getNetworkInfoWithTailscaleCli();
  const tsMsg = netInfo.tailscaleIps[0] ? ` Tailscale adresiniz: http://${netInfo.tailscaleIps[0]}:8000` : '';
  return {
    ok: results.firewallOk || results.configPatched,
    ...results,
    networkInfo: netInfo,
    message: `SillyTavern config.yaml ve Güvenlik Duvarı (3847, 3848, 8000 · Any profili) güncellendi.${results.stRestarted ? ' SillyTavern yeniden başlatıldı.' : ' Eğer SillyTavern dışarıdan açıksa kapatıp yeniden başlatın.'}${tsMsg}`,
  };
}

async function inspectComfyAccelerationEnv(cfg) {
  const target = resolveComfyScriptTarget(cfg);
  const comfyDir = target.comfyDir || '';
  const customNodesDir = comfyDir ? path.join(comfyDir, 'ComfyUI', 'custom_nodes') : '';
  const pyCandidates = [
    comfyDir ? path.join(comfyDir, 'python_embeded', 'python.exe') : '',
    comfyDir ? path.join(comfyDir, 'python_embeded', 'python') : '',
    comfyDir ? path.join(comfyDir, 'venv', 'Scripts', 'python.exe') : '',
    comfyDir ? path.join(comfyDir, '.venv', 'Scripts', 'python.exe') : '',
  ].filter(Boolean);
  const pythonExe = pyCandidates.find((p) => fs.existsSync(p)) || '';

  let batText = '';
  if (target.exists && /\.(bat|cmd)$/i.test(target.scriptFull)) {
    try { batText = fs.readFileSync(target.scriptFull, 'utf8'); } catch {}
  }

  const out = {
    comfyDir,
    scriptFull: target.scriptFull || '',
    scriptExists: Boolean(target.exists),
    isBatScript: Boolean(target.exists && /\.(bat|cmd)$/i.test(target.scriptFull)),
    pythonExe,
    pythonFound: Boolean(pythonExe),
    torchVersion: '',
    cudaVersion: '',
    cudaAvailable: false,
    gpuName: '',
    vramTotalGb: null,
    hasTriton: false,
    hasSageAttention: false,
    hasKjNodes: Boolean(customNodesDir && fs.existsSync(path.join(customNodesDir, 'ComfyUI-KJNodes'))),
    hasWaveSpeed: Boolean(customNodesDir && (fs.existsSync(path.join(customNodesDir, 'Comfy-WaveSpeed')) || fs.existsSync(path.join(customNodesDir, 'ComfyUI-WaveSpeed')))),
    batHasFastFlag: /--fast\b/i.test(batText),
    batHasSageFlag: /--use-sage-attention\b/i.test(batText),
    batHasCacheLruFlag: /--cache-lru\b/i.test(batText),
    installCommands: [],
    note: '',
  };

  if (pythonExe) {
    const pyCode = [
      'import json, importlib.util',
      'd = {"triton": importlib.util.find_spec("triton") is not None, "sage": importlib.util.find_spec("sageattention") is not None}',
      'try:',
      '  import torch',
      '  d["torch"] = str(getattr(torch, "__version__", ""))',
      '  d["cuda"] = str(getattr(torch.version, "cuda", "") or "")',
      '  d["cuda_ok"] = bool(torch.cuda.is_available())',
      '  if d["cuda_ok"]:',
      '    d["gpu"] = str(torch.cuda.get_device_name(0))',
      '    d["vram_gb"] = round(torch.cuda.get_device_properties(0).total_memory / (1024**3), 1)',
      'except Exception as e:',
      '  d["err"] = str(e)',
      'print(json.dumps(d))',
    ].join('\n');
    const res = await execAsync(pythonExe, ['-c', pyCode], { timeout: 14000 });
    if (res.ok && res.stdout) {
      try {
        const lastLine = res.stdout.split(/\r?\n/).filter(Boolean).pop() || '{}';
        const parsed = JSON.parse(lastLine);
        out.torchVersion = String(parsed.torch || '');
        out.cudaVersion = String(parsed.cuda || '');
        out.cudaAvailable = Boolean(parsed.cuda_ok);
        out.gpuName = String(parsed.gpu || '');
        out.vramTotalGb = typeof parsed.vram_gb === 'number' ? parsed.vram_gb : null;
        out.hasTriton = Boolean(parsed.triton);
        out.hasSageAttention = Boolean(parsed.sage);
      } catch {}
    }
  } else {
    out.note = 'ComfyUI python_embeded yolu bulunamadı. Yollar sekmesinden ComfyUI klasörünü doğrulayın.';
  }

  const pyQuoted = pythonExe ? `"${pythonExe}"` : 'python_embeded\\python.exe';
  if (!out.hasTriton) {
    out.installCommands.push(`${pyQuoted} -m pip install -U triton-windows`);
  }
  if (!out.hasSageAttention) {
    out.installCommands.push(`${pyQuoted} -m pip install -U sageattention`);
  }
  if (!out.hasKjNodes && customNodesDir) {
    out.installCommands.push(`git -C "${customNodesDir}" clone https://github.com/kijai/ComfyUI-KJNodes.git`);
  }
  return out;
}

async function optimizeComfyLaunchScript(cfg) {
  const env = await inspectComfyAccelerationEnv(cfg);
  if (!env.scriptExists || !env.isBatScript) {
    throw new Error('Optimize edilecek ComfyUI .bat başlatma dosyası bulunamadı.');
  }
  const raw = fs.readFileSync(env.scriptFull, 'utf8');
  const backupPath = `${env.scriptFull}.bak.${Date.now()}`;
  fs.writeFileSync(backupPath, raw, 'utf8');

  const lines = raw.split(/\r?\n/);
  let patchedLine = false;
  const addedFlags = [];
  const removedFlags = [];

  const updated = lines.map((line) => {
    if (patchedLine) return line;
    const trimmed = line.trim();
    if (!trimmed || /^(@?echo\b|rem\b|::|pause\b|set\b)/i.test(trimmed)) return line;
    if (!/python(?:\.exe)?/i.test(trimmed) || !/main\.py/i.test(trimmed)) return line;

    let next = line;
    // CRITICAL (v7.5.1): Strip --cache-lru <N> because pinning multiple Krea 2 + Qwen3-VL-4B graphs
    // causes massive RAM/Shared GPU Memory spillover on 16 GB VRAM / 32 GB RAM machines.
    if (/--cache-lru(?:\s+\d+)?\b/i.test(next)) {
      next = next.replace(/\s*--cache-lru(?:\s+\d+)?\b/gi, '');
      removedFlags.push('--cache-lru');
    }
    // v7.5.5: Upgrade overly high --reserve-vram 3.5 (which starved 16GB RTX 5080 and caused Shared GPU Memory spillover) to 1.2
    if (/--reserve-vram(?:\s+|=)(?:3(?:\.\d+)?|4(?:\.\d+)?|5(?:\.\d+)?)\b/i.test(next)) {
      next = next.replace(/--reserve-vram(?:\s+|=)(?:3(?:\.\d+)?|4(?:\.\d+)?|5(?:\.\d+)?)\b/gi, '--reserve-vram 1.2');
      addedFlags.push('--reserve-vram 1.2');
    } else if (!/--(reserve-vram|lowvram|novram)\b/i.test(next)) {
      next += ' --reserve-vram 1.2';
      addedFlags.push('--reserve-vram 1.2');
    }
    if (!/--fast\b/i.test(next)) {
      next += ' --fast fp16_accumulation';
      addedFlags.push('--fast fp16_accumulation');
    }
    // Only add --use-sage-attention when sageattention is verified installed in ComfyUI's Python!
    if (env.hasSageAttention && !/--use-sage-attention\b/i.test(next)) {
      next += ' --use-sage-attention';
      addedFlags.push('--use-sage-attention');
    }
    patchedLine = true;
    return next;
  });

  if (!patchedLine) {
    throw new Error('Başlatma betiğinde ComfyUI main.py satırı bulunamadı (yedek korundu).');
  }
  fs.writeFileSync(env.scriptFull, updated.join('\r\n'), 'utf8');
  const changes = [];
  if (removedFlags.length) changes.push(`kaldırıldı: ${removedFlags.join(', ')}`);
  if (addedFlags.length) changes.push(`eklendi: ${addedFlags.join(', ')}`);
  return {
    ok: true,
    scriptFull: env.scriptFull,
    backupPath,
    addedFlags,
    removedFlags,
    sageApplied: env.hasSageAttention && addedFlags.includes('--use-sage-attention'),
    message: changes.length
      ? `Başlatma betiği yedeklenip optimize edildi (${changes.join(' · ')}). Değişikliklerin geçerli olması için ComfyUI'yi yeniden başlatın.`
      : 'Başlatma betiği zaten temiz ve tüm güvenli hız bayraklarını içeriyor.',
  };
}

async function installComfyKjNodes(cfg) {
  const target = resolveComfyScriptTarget(cfg);
  const customNodesDir = target.comfyDir ? path.join(target.comfyDir, 'ComfyUI', 'custom_nodes') : '';
  if (!customNodesDir || !fs.existsSync(customNodesDir)) {
    throw new Error('ComfyUI/custom_nodes klasörü bulunamadı. Önce Yollar sekmesinden ComfyUI klasörünü doğrulayın.');
  }
  const kjDir = path.join(customNodesDir, 'ComfyUI-KJNodes');
  if (fs.existsSync(kjDir)) {
    return { ok: true, alreadyInstalled: true, message: 'ComfyUI-KJNodes zaten kurulu.' };
  }
  const gitRes = await execAsync('git', ['clone', '--depth', '1', 'https://github.com/kijai/ComfyUI-KJNodes.git', kjDir], { timeout: 90000 });
  if (!gitRes.ok) {
    throw new Error(`git clone başarısız: ${gitRes.stderr || gitRes.error || 'git kurulu olmayabilir'}`);
  }
  return { ok: true, alreadyInstalled: false, message: 'ComfyUI-KJNodes kuruldu! Yeni düğümlerin yüklenmesi için ComfyUI servisini yeniden başlatın.' };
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
      // v7.5.5: Reserve 1.2 GB VRAM headroom (not 3.5 GB!) so 16GB RTX 5080 keeps the ~12GB Krea 2 UNet inside Dedicated GDDR7 VRAM instead of spilling into Shared GPU Memory.
      postArgs.push('--reserve-vram', '1.2');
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
        !hasReserveFlag ? '--reserve-vram 1.2' : '',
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
      appendServiceLog('comfyui', `Python betiği başlatılıyor: "${pyCmd}" "${scriptFull}" --enable-cors-header * --reserve-vram 1.2`);
      child = spawn(pyCmd, [scriptFull, '--enable-cors-header', '*', '--reserve-vram', '1.2'], {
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
        if (/\.(safetensors|ckpt|pt|gguf|bin|pth)$/i.test(f)) {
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
  const netInfo = await getNetworkInfoWithTailscaleCli();
  const lanHint = netInfo.tailscaleIps.length
    ? ` · Tailscale: http://${netInfo.tailscaleIps[0]}:3847`
    : netInfo.lanIps.length
      ? ` · Yerel Ağ: http://${netInfo.lanIps[0]}:3847`
      : '';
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

  // 4b. Tailscale & Telefon Uzaktan Erişim Kontrolü (ST config.yaml + Windows Güvenlik Duvarı 3847/3848/8000 profile=any)
  const stRemoteCfg = inspectSillyTavernRemoteConfig(cfg.sillyTavernDir);
  const fwStatus = await checkWindowsFirewallRules();
  const remoteProblems = [];
  if (stExists && !stRemoteCfg.exists) {
    remoteProblems.push('SillyTavern config.yaml henüz oluşmamış');
  } else if (stExists) {
    if (!stRemoteCfg.listenEnabled) remoteProblems.push('SillyTavern config.yaml içinde listen: false (uzak/Tailscale bağlantılarını reddeder)');
    if (stRemoteCfg.whitelistMode && !stRemoteCfg.allowsTailscale) remoteProblems.push('config.yaml whitelist içinde Tailscale IP aralığı (100.64.0.0/10) eksik');
  }
  if (fwStatus.checked && !fwStatus.allAllowedAny) {
    remoteProblems.push(`Windows Güvenlik Duvarı Public/Any profili eksik (${fwStatus.issues.join(', ')})`);
  }
  const tsAddrText = netInfo.tailscaleIps.length ? `Tailscale: http://${netInfo.tailscaleIps[0]}:8000` : 'Tailscale IP algılanmadı';
  const lanAddrText = netInfo.lanIps.length ? `Ev Wi-Fi: http://${netInfo.lanIps[0]}:8000` : '';
  checks.push({
    id: 'remote_tailscale_access',
    title: 'Telefon & Tailscale Uzaktan Erişim (8000 · 3847 · 3848)',
    status: remoteProblems.length === 0 ? 'ok' : 'warn',
    detail: remoteProblems.length === 0
      ? `Hazır (${[tsAddrText, lanAddrText].filter(Boolean).join(' · ')})`
      : `${remoteProblems.join(' · ')}. (${tsAddrText})`,
    fixAction: remoteProblems.length > 0 ? 'fix_remote_access' : null,
    fixLabel: 'Tailscale & Telefon Erişimini Aç (ST + Güvenlik Duvarı)',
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

  // 6. ComfyUI Krea 2 live OR disk check
  const localSidecarCfg = readSidecarDbConfig() || {};

  if (sidecarDiag.ok && sidecarDiag.data?.comfyReachable) {
    const d = sidecarDiag.data;
    const hasRefNode = Boolean(d.hasKrea2RefEncoder || d.hasAltKrea2Encoder);
    const hasRefLoraNode = Boolean(d.hasKrea2RefLoraLoader || d.hasLoraLoaderModelOnly);
    const nodesOk = Boolean(d.hasKrea2ClipType && hasRefNode && hasRefLoraNode);
    const nodeIssues = [];
    if (!d.hasKrea2ClipType) nodeIssues.push('CLIPLoader type="krea2" desteklenmiyor (ComfyUI sürümünü güncelleyin)');
    if (!hasRefNode) nodeIssues.push('TextEncodeKrea2Reference eksik (ComfyUI-Krea2-Reference kurun)');
    if (!hasRefLoraNode) nodeIssues.push('Krea2ReferenceLoraLoader / LoraLoaderModelOnly eksik');

    checks.push({
      id: 'comfy_nodes',
      title: 'ComfyUI Krea 2 & Referans Düğümleri (TextEncodeKrea2Reference)',
      status: nodesOk ? 'ok' : 'warn',
      detail: nodesOk
        ? `CLIPLoader (type: krea2), ${d.hasKrea2RefEncoder ? 'TextEncodeKrea2Reference' : 'Krea2TextEncode'} ve ${d.hasKrea2RefLoraLoader ? 'Krea2ReferenceLoraLoader' : 'LoraLoaderModelOnly'} hazır`
        : nodeIssues.join(' · '),
      extraCommand: !hasRefNode ? 'git clone https://github.com/KonokoAz/ComfyUI-Krea2-Reference.git' : null,
    });

    const expectedUnet = localSidecarCfg.unetName || 'krea2_turbo_fp8_scaled.safetensors';
    const expectedClip = localSidecarCfg.clipName || 'qwen3vl_4b_bf16.safetensors';
    const expectedVae = localSidecarCfg.vaeName || 'qwen_image_vae.safetensors';
    const expectedRefLora = (localSidecarCfg.refLoraName && !/reference_v1/i.test(localSidecarCfg.refLoraName))
      ? localSidecarCfg.refLoraName
      : 'krea2_identity_edit_v2.safetensors';

    const clipList = d.availableClips || [];
    const bf16ClipList = clipList.filter((c) => !/fp8/i.test(c));
    const modelChecks = [
      { key: 'unetName', label: 'Krea 2 UNet', expected: expectedUnet, matched: d.unetMatched, resolved: d.resolvedUnetName, list: d.availableUnets || [], pattern: /krea2/i, required: true },
      { key: 'clipName', label: 'Qwen3-VL 4B (BF16)', expected: expectedClip, matched: d.clipMatched, resolved: d.resolvedClipName, list: bf16ClipList.length ? bf16ClipList : clipList, pattern: /qwen3.*vl.*4b/i, required: true },
      { key: 'vaeName', label: 'Qwen Image VAE', expected: expectedVae, matched: d.vaeMatched, resolved: d.resolvedVaeName, list: d.availableVaes || [], pattern: /qwen.*image.*vae|qwen.*vae/i, required: true },
      { key: 'refLoraName', label: 'Krea 2 Identity Edit v2 LoRA', expected: expectedRefLora, matched: d.refLoraMatched, resolved: d.resolvedRefLoraName, list: d.availableLoras || [], pattern: /krea2.*(identity|edit|ref)/i, required: localSidecarCfg.useRefLora !== false },
    ];

    const missingRequired = modelChecks.filter((m) => m.required && !m.matched);
    const fixablePayload = {};
    for (const m of modelChecks) {
      if (!m.matched && m.list.length > 0) {
        const fuzzy = m.list.find((x) => m.pattern.test(x));
        if (fuzzy) fixablePayload[m.key] = fuzzy;
      } else if (m.matched && m.resolved && m.resolved !== m.expected) {
        fixablePayload[m.key] = m.resolved;
      }
    }

    if (d.clipIsFp8Warning || /fp8/i.test(d.resolvedClipName || expectedClip)) {
      checks.push({
        id: 'comfy_clip_bf16',
        title: 'KRİTİK UYARI: Text Encoder BF16 Olmalı (FP8 Vision Tower\'ı Bozar)',
        status: 'warn',
        detail: `Seçili Text Encoder FP8 görünüyor (${d.resolvedClipName || expectedClip}). Qwen3-VL 4B FP8 sürümü vision tower'ı bozar; ComfyUI\\models\\text_encoders\\ içine mutlaka qwen3vl_4b bf16 sürümünü yerleştirin.`,
      });
    }

    checks.push({
      id: 'comfy_models',
      title: 'Krea 2 Model Dosyaları (UNet / Qwen3-VL 4B BF16 / VAE / Reference LoRA)',
      status: missingRequired.length === 0 && !d.clipIsFp8Warning ? 'ok' : 'warn',
      detail: missingRequired.length === 0
        ? `Tüm Krea 2 modelleri hazır (${modelChecks.filter((m) => m.matched).map((m) => `${m.label}: ${path.basename(m.resolved || m.expected)}`).join(' · ')})`
        : `Eksik model: ${missingRequired.map((m) => `${m.label} (${m.expected})`).join(', ')}`,
      fixAction: Object.keys(fixablePayload).length > 0 ? 'sync_comfy_models' : null,
      fixPayload: fixablePayload,
      fixLabel: 'Bulunan Model Adını Sidecar Ayarına Eşitle',
    });
  } else {
    const disk = scanDiskComfyModels(cfg.comfyUiDir);
    const hasCustomDir = cfg.comfyUiDir && fs.existsSync(cfg.comfyUiDir);
    const hasKrea2Unet = disk.unets.some((u) => /krea2/i.test(u));
    const hasClipBf16 = disk.clips.some((c) => /qwen3.*vl.*4b/i.test(c) && !/fp8/i.test(c));
    const hasClipFp8Only = !hasClipBf16 && disk.clips.some((c) => /qwen3.*vl.*4b/i.test(c) && /fp8/i.test(c));
    const hasVae = disk.vaes.some((v) => /qwen.*image.*vae|qwen.*vae/i.test(v));
    const hasRefLora = disk.loras.some((l) => /krea2.*(identity|edit|ref)/i.test(l));
    const hasKrea2Node = disk.customNodes.some((n) => /krea2/i.test(n));

    checks.push({
      id: 'comfy_disk',
      title: 'ComfyUI Klasörü & Krea 2 Disk Tarama (Port 8188 Kapalı)',
      status: hasCustomDir && hasKrea2Unet && hasClipBf16 && hasVae && hasRefLora && hasKrea2Node ? 'ok' : 'warn',
      detail: hasCustomDir
        ? `Klasör bulundu · Krea 2 UNet: ${hasKrea2Unet ? 'Var' : 'Yok (models/diffusion_models)'} · Qwen3-VL 4B BF16: ${hasClipBf16 ? 'Var' : hasClipFp8Only ? 'YALNIZCA FP8 VAR (BF16 Gerekli!)' : 'Yok (models/text_encoders)'} · VAE: ${hasVae ? 'Var' : 'Yok'} · Identity LoRA (v2): ${hasRefLora ? 'Var' : 'Yok'} · Krea2-Reference Node: ${hasKrea2Node ? 'Var' : 'Yok'}`
        : 'ComfyUI klasörü tanımlanmamış veya port 8188 kapalı',
      extraCommand: hasCustomDir && !hasKrea2Node ? 'git clone https://github.com/KonokoAz/ComfyUI-Krea2-Reference.git' : null,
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
    for (const f of [...CORE_FILES_FOR_ST_ROOT, 'RPG.json', 'Default.json', 'krea2.json', 'settings.json']) {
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
    .dbg-toolbar { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
    .dbg-filters { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
    .dbg-layout { display:grid; grid-template-columns:340px minmax(0,1fr); gap:16px; align-items:start; min-width:0; }
    .dbg-list-wrap { background:var(--surface); border:1px solid var(--border); border-radius:12px; overflow:hidden; display:flex; flex-direction:column; max-height:calc(100vh - 220px); }
    .dbg-list-head { padding:10px 14px; border-bottom:1px solid var(--border); display:flex; align-items:center; justify-content:space-between; font-size:12px; color:var(--muted); }
    .dbg-list { overflow:auto; display:flex; flex-direction:column; }
    .dbg-row { display:flex; gap:10px; padding:10px 12px; border:none; border-bottom:1px solid rgba(30,41,59,0.75); background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; width:100%; align-items:flex-start; }
    .dbg-row:last-child { border-bottom:none; }
    .dbg-row:hover { background:rgba(30,41,59,0.45); }
    .dbg-row.active { background:#151d2b; box-shadow:inset 2px 0 0 var(--accent); }
    .dbg-thumb { width:52px; height:68px; border-radius:6px; object-fit:cover; background:#070a10; border:1px solid var(--border); flex-shrink:0; }
    .dbg-thumb-empty { width:52px; height:68px; border-radius:6px; background:#070a10; border:1px solid var(--border); display:flex; align-items:center; justify-content:center; color:var(--dim); font-size:10px; flex-shrink:0; }
    .dbg-row-body { min-width:0; flex:1; display:flex; flex-direction:column; gap:3px; }
    .dbg-row-file { font-size:12px; font-weight:600; color:#f8fafc; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .dbg-row-meta { font-size:11.5px; color:var(--muted); line-height:1.4; }
    .dbg-detail { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:18px; display:flex; flex-direction:column; gap:16px; min-width:0; }
    .dbg-hero { display:flex; gap:16px; align-items:flex-start; flex-wrap:wrap; border-bottom:1px solid var(--border); padding-bottom:16px; }
    .dbg-preview-img { width:168px; max-height:240px; object-fit:contain; border-radius:8px; border:1px solid var(--border); background:#070a10; cursor:zoom-in; flex-shrink:0; }
    .dbg-hero-meta { flex:1; min-width:240px; display:flex; flex-direction:column; gap:10px; }
    .dbg-metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:8px 14px; padding-top:8px; border-top:1px solid rgba(30,41,59,0.8); }
    .dbg-metric-k { font-size:10.5px; text-transform:uppercase; letter-spacing:0.05em; color:var(--dim); }
    .dbg-metric-v { font-size:12px; color:#e2e8f0; margin-top:2px; word-break:break-word; }
    .dbg-section { border-top:1px solid var(--border); padding-top:14px; display:flex; flex-direction:column; gap:8px; }
    .dbg-section:first-child { border-top:none; padding-top:0; }
    .dbg-sec-title { font-size:12.5px; font-weight:600; color:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
    .dbg-code { background:var(--bg); border:1px solid var(--border); border-radius:8px; padding:10px 12px; font-size:11.5px; line-height:1.55; color:#e2e8f0; white-space:pre-wrap; word-break:break-word; margin:0; max-height:260px; overflow:auto; }
    .dbg-table { width:100%; border-collapse:collapse; font-size:12px; }
    .dbg-table th, .dbg-table td { text-align:left; padding:7px 8px; border-bottom:1px solid rgba(30,41,59,0.8); vertical-align:top; }
    .dbg-table th { font-size:11px; text-transform:uppercase; letter-spacing:0.04em; color:var(--dim); font-weight:600; }
    .dbg-qc-box { border-left:2px solid var(--warn); background:rgba(251,191,36,0.05); padding:10px 12px; border-radius:0 8px 8px 0; display:flex; flex-direction:column; gap:6px; font-size:12px; }
    .dbg-qc-box.passed { border-left-color:var(--ok); background:rgba(52,211,153,0.05); }
    .dbg-qc-box.failed { border-left-color:var(--err); background:rgba(251,113,133,0.05); }
    .dbg-chain-bar { display:flex; align-items:center; gap:6px; flex-wrap:wrap; padding:8px 10px; background:var(--bg); border:1px solid var(--border); border-radius:8px; }
    details.dbg-details { border:1px solid var(--border); border-radius:8px; background:rgba(11,14,20,0.65); }
    details.dbg-details summary { cursor:pointer; padding:9px 12px; font-size:12px; font-weight:600; color:#cbd5e1; user-select:none; }
    details.dbg-details[open] summary { border-bottom:1px solid var(--border); }
    .dbg-details-body { padding:10px 12px; display:flex; flex-direction:column; gap:10px; }
    .dbg-kv { display:grid; grid-template-columns:160px minmax(0,1fr); gap:6px 12px; font-size:12px; }
    .dbg-kv-k { color:var(--dim); }
    .dbg-kv-v { color:#e2e8f0; word-break:break-word; }
    .dbg-lightbox { position:fixed; inset:0; background:rgba(5,7,11,0.88); display:none; align-items:center; justify-content:center; padding:24px; z-index:9999; }
    .dbg-lightbox.open { display:flex; }
    .dbg-lightbox-inner { max-width:92vw; max-height:92vh; display:flex; flex-direction:column; gap:10px; align-items:center; }
    .dbg-lightbox-inner img { max-width:90vw; max-height:82vh; border-radius:8px; border:1px solid #334155; background:#070a10; }
    @media (max-width: 1120px) {
      .dbg-layout { grid-template-columns:1fr; }
      .dbg-list-wrap { max-height:360px; }
    }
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
          <button type="button" class="nav-btn" data-tab="debug">
            <span>Hata Ayıklama</span>
            <span id="nav-debug-count" class="nav-count" style="color:var(--accent);"></span>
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
          <a class="btn btn-sm" id="ql-sidecar" href="http://127.0.0.1:3847/" target="_blank" rel="noopener noreferrer">Kasa :3847</a>
          <a class="btn btn-sm" id="ql-st" href="http://127.0.0.1:8000/" target="_blank" rel="noopener noreferrer">ST :8000</a>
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

        <div id="remote-access-card" class="card" style="gap:10px;">
          <div class="row-between">
            <div>
              <strong style="font-size:14px;">Telefon &amp; Tailscale Uzaktan Erişim Adresleri</strong>
              <div class="dim" style="margin-top:2px;">Ev dışından Tailscale ile bağlanırken <code class="mono">192.168.x.x</code> değil, <code class="mono">100.x.y.z</code> Tailscale IP adresini kullanın.</div>
            </div>
            <button type="button" id="fix-remote-btn" class="btn btn-sm btn-primary">Tailscale &amp; Güvenlik Duvarı İzinlerini Aç</button>
          </div>
          <div id="remote-access-urls" class="grid-2" style="gap:10px;"></div>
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
            <p class="page-desc">Eksik eklenti, yamalanmamış SillyTavern ayarı, LM Studio modeli ve Krea 2 (UNet, Qwen3-VL 4B BF16, VAE, Reference LoRA, TextEncodeKrea2Reference) düğümlerini tarar.</p>
          </div>
          <button type="button" id="recheck-diag-btn" class="btn btn-primary">Yeniden Tara</button>
        </div>
        <div class="card" id="comfy-accel-card" style="gap:10px;">
          <div class="row-between">
            <div>
              <strong style="font-size:14px;">RTX 5080 / ComfyUI Donanım Hızlandırma Yardımcısı</strong>
              <div class="dim" style="margin-top:2px;">PyTorch/CUDA, Triton, SageAttention, ComfyUI-KJNodes ve 16 GB VRAM güvenli başlatma bayraklarını (<code class="mono">--fast</code>, <code class="mono">--use-sage-attention</code>; bellek şişiren <code class="mono">--cache-lru</code> otomatik temizlenir) denetler.</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" id="accel-scan-btn" class="btn btn-sm">Ortamı Tara</button>
              <button type="button" id="accel-install-kj-btn" class="btn btn-sm">KJNodes Kur</button>
              <button type="button" id="accel-opt-bat-btn" class="btn btn-sm btn-primary">Başlatma .bat Optimize Et (Yedekli)</button>
            </div>
          </div>
          <div id="comfy-accel-body" class="muted">Ortam taraması bekleniyor...</div>
        </div>
        <div id="diag-list" class="grid-2"></div>
      </section>

      <section id="tab-debug" class="tab-panel" style="display:none;flex-direction:column;gap:14px;">
        <div class="top-bar">
          <div>
            <h1 class="page-title">Hata Ayıklama &amp; Prompt Müfettişi</h1>
            <p class="page-desc">Pass 2 LLM token/hız darboğazlarını ve görsel modele gönderilen her pozitif, negatif, QC promptunu gerçek referans slotlarıyla inceler.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="dbg-refresh-btn" class="btn">Yenile</button>
            <button type="button" id="dbg-clear-btn" class="btn btn-danger">Görsel Geçmişi Temizle</button>
          </div>
        </div>

        <div class="card" id="p2-profiler-card" style="gap:10px;">
          <div class="row-between">
            <div>
              <strong style="font-size:14px;">Pass 2 LLM &amp; Token Darboğazı Müfettişi (Canlı Teşhis)</strong>
              <div class="muted" style="margin-top:2px;">Pass 2 aşamasının kaç saniye sürdüğünü, &lt;think&gt; token şişmesi olup olmadığını, LM Studio hızını (tok/sn) ve KV-önbellek tasarrufunu ölçer.</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <select id="p2-run-select" class="input mono" style="width:auto;min-width:210px;padding:5px 8px;font-size:12px;"></select>
              <button type="button" id="p2-copy-btn" class="btn btn-primary btn-sm">Pass 2 Kanıt Paketi Kopyala</button>
              <button type="button" id="p2-clear-btn" class="btn btn-sm btn-danger">Pass 2 Logunu Temizle</button>
            </div>
          </div>
          <div id="p2-profiler-body" class="muted">Pass 2 metrikleri yükleniyor...</div>
        </div>

        <div class="dbg-toolbar">
          <div class="dbg-filters">
            <button type="button" class="btn btn-sm dbg-filter-btn active-tab" data-dbg-filter="all">Tümü</button>
            <button type="button" class="btn btn-sm dbg-filter-btn" data-dbg-filter="scene">Sahne</button>
            <button type="button" class="btn btn-sm dbg-filter-btn" data-dbg-filter="qc_edit">QC Edit / Revize</button>
            <button type="button" class="btn btn-sm dbg-filter-btn" data-dbg-filter="card">Vücut / Kıyafet Kartı</button>
            <button type="button" class="btn btn-sm dbg-filter-btn" data-dbg-filter="qc_fail">QC Hatalı</button>
          </div>
          <input id="dbg-search" class="input mono" style="max-width:300px;" placeholder="Dosya adı, karakter veya prompt ara..." />
        </div>

        <div class="dbg-layout">
          <div class="dbg-list-wrap">
            <div class="dbg-list-head">
              <span>Üretim Zaman Çizelgesi</span>
              <span id="dbg-list-count" class="mono">0 / 50</span>
            </div>
            <div id="dbg-timeline" class="dbg-list">
              <div style="padding:18px;" class="muted">Yükleniyor...</div>
            </div>
          </div>

          <div id="dbg-inspector" class="dbg-detail">
            <div class="muted">İncelemek için sol zaman çizelgesinden bir görsel seçin.</div>
          </div>
        </div>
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
      if (tabId === 'debug') loadDebugTraces();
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

    let lastNetworkInfo = { tailscaleIps: [], lanIps: [], allIps: [] };

    function serviceUrl(port, hostOverride) {
      const rawHost = hostOverride || (typeof window !== 'undefined' && window.location?.hostname) || '127.0.0.1';
      const h = rawHost.includes(':') && !rawHost.startsWith('[') ? '[' + rawHost + ']' : rawHost;
      return 'http://' + h + ':' + port;
    }

    function updateQuickHostLinks() {
      const qlSc = document.getElementById('ql-sidecar');
      const qlSt = document.getElementById('ql-st');
      if (qlSc) qlSc.href = serviceUrl(3847);
      if (qlSt) qlSt.href = serviceUrl(8000);
    }

    function renderRemoteAccessCard() {
      const box = document.getElementById('remote-access-urls');
      if (!box) return;
      const tsIps = lastNetworkInfo.tailscaleIps || [];
      const lanIps = lastNetworkInfo.lanIps || [];
      const mkBox = (title, ip, hint) => {
        if (!ip) {
          return '<div style="padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);">' +
            '<div class="muted" style="font-weight:600;">' + esc(title) + '</div>' +
            '<div class="dim" style="margin-top:4px;">' + esc(hint) + '</div></div>';
        }
        const stUrl = serviceUrl(8000, ip);
        const vaultUrl = serviceUrl(3847, ip) + '/vault';
        return '<div style="padding:10px;border:1px solid var(--border);border-radius:8px;background:var(--bg);display:flex;flex-direction:column;gap:5px;">' +
          '<div class="row-between"><strong style="font-size:12.5px;">' + esc(title) + '</strong><span class="mono ok-txt" style="font-size:11.5px;">' + esc(ip) + '</span></div>' +
          '<div class="mono" style="font-size:11.5px;">ST: <a href="' + stUrl + '" target="_blank" style="color:var(--accent);">' + esc(stUrl) + '</a></div>' +
          '<div class="mono" style="font-size:11.5px;">Lore &amp; Kasa: <a href="' + vaultUrl + '" target="_blank" style="color:var(--accent);">' + esc(vaultUrl) + '</a></div>' +
          '<div class="row-between" style="margin-top:2px;"><span class="dim">' + esc(hint) + '</span>' +
          '<button type="button" class="btn btn-sm btn-copy-remote" data-copy-url="' + esc(stUrl) + '">ST Linkini Kopyala</button></div>' +
        '</div>';
      };
      box.innerHTML =
        mkBox('Tailscale (Ev Dışı / Mobil Veri)', tsIps[0] || '', tsIps.length ? 'Tailscale aktifken her yerden bu adresi açın.' : 'PC üzerinde Tailscale bağlı değil veya IP bulunamadı.') +
        mkBox('Ev Wi-Fi (Aynı Modem)', lanIps[0] || '', lanIps.length ? 'Sadece aynı Wi-Fi ağındayken kullanın.' : 'Yerel Wi-Fi/Ethernet IP bulunamadı.');
      box.querySelectorAll('.btn-copy-remote').forEach((btn) => {
        btn.addEventListener('click', () => copyTextReliable(btn.getAttribute('data-copy-url') || '', 'Adres kopyalandı.'));
      });
    }

    function renderServices() {
      updateQuickHostLinks();
      renderRemoteAccessCard();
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
            (s.id === 'sillytavern' && active ? '<a class="btn btn-sm" href="' + serviceUrl(8000) + '" target="_blank">ST Aç</a>' : '') +
            (s.id === 'sidecar' && active ? '<a class="btn btn-sm" href="' + serviceUrl(3847) + '" target="_blank">Kasa Aç</a>' : '') +
            (s.id === 'comfyui' && active ? '<a class="btn btn-sm" href="' + serviceUrl(8188) + '" target="_blank">Comfy Aç</a>' : '') +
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
        if (data.networkInfo) lastNetworkInfo = data.networkInfo;
        renderServices();
      } catch {}
    }

    document.getElementById('fix-remote-btn')?.addEventListener('click', async () => {
      try {
        notify('SillyTavern config.yaml ve Windows Güvenlik Duvarı (Public/Any · 3847, 3848, 8000) ayarlanıyor...', 'ok');
        const res = await api('/api/fix/remote-access', 'POST', {});
        notify(res.message || 'Tailscale ve telefon erişim izinleri uygulandı.', res.ok ? 'ok' : 'warn');
        await refreshProcessStatus();
        await loadDiagnostics();
      } catch (e) { notify(e.message, 'err'); }
    });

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
        } else if (item.fixAction === 'fix_remote_access') {
          const res = await api('/api/fix/remote-access', 'POST', {});
          notify(res.message || 'Tailscale & Telefon erişimi ayarlandı.', res.ok ? 'ok' : 'warn');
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

    async function loadComfyAccelEnv() {
      const box = document.getElementById('comfy-accel-body');
      if (!box) return;
      box.innerHTML = '<span class="muted">ComfyUI Python &amp; CUDA ortamı taranıyor...</span>';
      try {
        const a = await api('/api/comfy-accel/inspect');
        const chip = (ok, yesTxt, noTxt) => '<span class="mono ' + (ok ? 'ok-txt' : 'warn-txt') + '" style="padding:3px 7px;border:1px solid var(--border);border-radius:6px;font-size:11px;background:rgba(15,23,42,0.5);">' + (ok ? '✓ ' : '○ ') + esc(ok ? yesTxt : noTxt) + '</span>';
        const kjBtn = document.getElementById('accel-install-kj-btn');
        if (kjBtn) kjBtn.style.display = a.hasKjNodes ? 'none' : '';
        let outHtml = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
          chip(a.cudaAvailable, (a.gpuName || 'NVIDIA GPU') + (a.vramTotalGb ? ' (' + a.vramTotalGb + ' GB)' : ''), 'CUDA algılanmadı') +
          chip(Boolean(a.torchVersion), 'PyTorch ' + a.torchVersion + (a.cudaVersion ? ' / CUDA ' + a.cudaVersion : ''), 'PyTorch okunamadı') +
          chip(a.hasTriton, 'triton-windows kurulu', 'triton-windows eksik') +
          chip(a.hasSageAttention, 'SageAttention kurulu', 'SageAttention eksik (%30-60 hız potansiyeli)') +
          chip(a.hasKjNodes, 'ComfyUI-KJNodes kurulu', 'ComfyUI-KJNodes eksik') +
          chip(a.batHasFastFlag, '.bat --fast aktif', '.bat --fast eklenebilir') +
          chip(!a.batHasCacheLruFlag, '--cache-lru yok (VRAM/RAM güvenli)', 'UYARI: .bat içinde --cache-lru var (kaldırılmalı!)') +
          chip(a.batHasSageFlag, '.bat --use-sage-attention aktif', a.hasSageAttention ? '.bat --use-sage-attention eklenebilir' : 'SageAttention kurulunca açılır') +
        '</div>';
        if (a.batHasCacheLruFlag) {
          outHtml += '<div class="err-txt" style="font-size:12px;margin-bottom:6px;padding:6px 8px;border:1px solid rgba(239,68,68,0.45);border-radius:6px;background:rgba(239,68,68,0.1);"><strong>VRAM / RAM Şişme Uyarısı:</strong> Başlatma .bat dosyasında <code class="mono">--cache-lru</code> tespit edildi. 16 GB VRAM / 32 GB RAM sistemlerde bu bayrak paylaşılan GPU belleğini doldurup yavaşlamaya yol açar. Sağ üstteki <strong>"Başlatma .bat Optimize Et"</strong> butonuna basıp ComfyUI&#39;yi yeniden başlatın.</div>';
        }
        if (a.note) {
          outHtml += '<div class="warn-txt" style="font-size:12px;margin-bottom:6px;">' + esc(a.note) + '</div>';
        }
        if (Array.isArray(a.installCommands) && a.installCommands.length > 0) {
          const joined = a.installCommands.join('\\n');
          outHtml += '<div class="dim" style="font-size:11px;margin-bottom:4px;">Eksik hızlandırıcılar için güvenli kurulum komutları (PowerShell / CMD):</div>' +
            '<pre class="logs" style="height:auto;max-height:110px;padding:8px;margin:0 0 6px 0;">' + esc(joined) + '</pre>' +
            '<button type="button" class="btn btn-sm" id="accel-copy-cmd-btn">Komutları Kopyala</button>';
        } else if (a.pythonFound) {
          outHtml += '<div class="ok-txt" style="font-size:12px;">Tüm önerilen RTX hızlandırma bileşenleri kurulu!</div>';
        }
        box.innerHTML = outHtml;
        const copyBtn = document.getElementById('accel-copy-cmd-btn');
        if (copyBtn) {
          copyBtn.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText((a.installCommands || []).join('\\n'));
              notify('Kurulum komutları panoya kopyalandı.', 'ok');
            } catch {
              notify('Panoya kopyalanamadı — metni elle seçip kopyalayabilirsiniz.', 'warn');
            }
          });
        }
      } catch (e) {
        box.innerHTML = '<span class="err-txt">Ortam taranamadı: ' + esc(e.message) + '</span>';
      }
    }

    document.getElementById('accel-scan-btn')?.addEventListener('click', loadComfyAccelEnv);
    document.getElementById('accel-opt-bat-btn')?.addEventListener('click', async () => {
      try {
        const res = await api('/api/comfy-accel/optimize-bat', 'POST', {});
        notify(res.message || 'Başlatma betiği optimize edildi.', 'ok');
        await loadComfyAccelEnv();
      } catch (e) {
        notify(e.message, 'err');
      }
    });
    document.getElementById('accel-install-kj-btn')?.addEventListener('click', async () => {
      try {
        notify('ComfyUI-KJNodes kuruluyor (git clone)...', 'ok');
        const res = await api('/api/comfy-accel/install-kjnodes', 'POST', {});
        notify(res.message || 'ComfyUI-KJNodes kuruldu.', 'ok');
        await loadComfyAccelEnv();
        await loadDiagnostics();
      } catch (e) {
        notify(e.message, 'err');
      }
    });

    document.getElementById('recheck-diag-btn').addEventListener('click', () => { loadDiagnostics(); loadComfyAccelEnv(); });
    loadComfyAccelEnv();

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

    let debugTraces = [];
    let selectedDebugId = '';
    let debugFilter = 'all';
    let debugSearchQuery = '';
    let debugClearArmed = false;
    let debugClearTimer = null;
    let pass2Traces = [];
    let selectedPass2Id = '';

    function dbgKindLabel(kind) {
      if (kind === 'qc_edit') return 'QC Edit';
      if (kind === 'qc_retry') return 'QC Yeniden Çizim';
      if (kind === 'body_sheet') return 'Vücut Kartı';
      if (kind === 'outfit_sheet') return 'Kıyafet Kartı';
      return 'Sahne';
    }

    function dbgTimeShort(iso) {
      if (!iso) return '-';
      try {
        const d = new Date(iso);
        return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      } catch {
        return String(iso);
      }
    }

    async function copyTextReliable(text, okMsg) {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          notify(okMsg || 'Panoya kopyalandı.', 'ok');
          return;
        }
      } catch {}
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        notify(okMsg || 'Panoya kopyalandı.', 'ok');
      } catch (e) {
        notify('Panoya kopyalanamadı: ' + (e.message || e), 'err');
      }
    }

    function formatSingleTraceMarkdown(t) {
      const FENCE = String.fromCharCode(96, 96, 96);
      const wf = t.workflow || {};
      const lines = [];
      lines.push('### ' + (t.comfyFilename || t.savedAssetFilename || t.id) + ' (' + dbgKindLabel(t.kind) + ' · Deneme ' + (t.attempt || 1) + '/' + (t.totalAttempts || 1) + (t.selectedAsFinal ? ' · SEÇİLEN FİNAL' : '') + ')');
      lines.push('- **Zaman / Süre:** ' + (t.createdAt || '-') + ' · ' + (t.durationMs ? (t.durationMs / 1000).toFixed(1) + 's' : '-'));
      lines.push('- **Sohbet / Tur / Panel:** chat=' + (t.chatId || '-') + ' · tur=' + (t.turnNumber || 0) + (t.panelIndex ? ' · panel=' + t.panelIndex : '') + (t.characterName ? ' · karakter=' + t.characterName : '') + (t.outfitLabel ? ' · kıyafet=' + t.outfitLabel : ''));
      if (t.savedAssetFilename && t.savedAssetFilename !== t.comfyFilename) {
        lines.push('- **Kaydedilen Kart Dosyası:** ' + t.savedAssetFilename);
      }
      lines.push('- **Çözünürlük & Çerçeve:** ' + (t.width || 0) + 'x' + (t.height || 0) + (t.shotType ? ' · shot=' + t.shotType : '') + (t.cameraAngle ? ' · angle=' + t.cameraAngle : '') + (t.interactionMode ? ' · interaction=' + t.interactionMode : '') + (t.safetyTag ? ' · safety=' + t.safetyTag : ''));
      const appliedLoras = Array.isArray(wf.customLoras) && wf.customLoras.length
        ? wf.customLoras
        : (Array.isArray(wf.activeLoras) ? wf.activeLoras : []);
      const loraStr = appliedLoras.length
        ? ' · LoRAs=' + appliedLoras.map((l) => (l.name || l.loraName || '') + '(' + (l.strengthModel ?? 0.8) + '/' + (l.strengthClip ?? 0.8) + ')').join('+')
        : '';
      const refLoraDetail = wf.refLoraName
        ? (wf.refLoraNode === 'LoraLoaderModelOnly'
          ? ' · IdentityLoRA=' + wf.refLoraName + ' (LoraLoaderModelOnly, strength=' + (wf.refLoraTextFusion ?? 1) + ')'
          : ' · RefLoRA=' + wf.refLoraName + ' (text=' + (wf.refLoraTextFusion ?? 1) + ', dit=' + (wf.refLoraDitBody ?? 1) + ')')
        : '';
      lines.push('- **Motor & Örnekleme:** engine=krea2 · encoder=' + (wf.encoderNode || '-') + ' · unet=' + (wf.unetName || '-') + ' · clip=' + (wf.clipName || '-') + ' · seed=' + (wf.seed ?? '-') + ' · steps=' + (wf.steps ?? '-') + ' · cfg=' + (wf.cfg ?? '-') + (wf.samplingShift ? ' · shift=' + wf.samplingShift : '') + ' · sampler=' + (wf.samplerName || '-') + '/' + (wf.scheduler || '-') + refLoraDetail + loraStr);

      if (wf.refLoraAudit || (Array.isArray(wf.loraAudit) && wf.loraAudit.length) || appliedLoras.length) {
        lines.push('');
        lines.push('#### LoRA & Kimlik Enjeksiyon Denetimi');
        if (wf.refLoraAudit) {
          const ra = wf.refLoraAudit;
          lines.push('- **Identity/Ref LoRA:** ' + ra.name + ' · [' + (ra.applied ? 'DEVREDE' : 'ATLANDI') + '] · node=' + (ra.nodeType || '-') + ' #' + (ra.nodeId || '-') + ' · model=' + (ra.strengthModel ?? '-') + ' · comfyMatch=' + (ra.verifiedInComfy === null ? '-' : ra.verifiedInComfy) + ' · ksamplerLink=' + Boolean(ra.modelLinkedToKSampler) + ' · executed=' + (ra.executedByComfy === null ? '-' : Boolean(ra.executedByComfy)));
        }
        if (Array.isArray(wf.loraAudit) && wf.loraAudit.length) {
          for (const la of wf.loraAudit) {
            const st = la.applied ? 'DEVREDE' : ('ATLANDI: ' + (la.skippedReason || 'bilinmiyor'));
            lines.push('- **LoRA:** ' + (la.resolvedName || la.name) + ' · [' + st + '] · applyTo=' + (la.applyTo || 'all') + ' · scope=' + (la.scope || '-') + ' · safety=' + (la.safetyTag || '-') + ' · node=' + (la.nodeType || '-') + (la.nodeId ? ' #' + la.nodeId : '') + ' · M=' + (la.strengthModel ?? 0) + '/C=' + (la.strengthClip ?? 0) + ' · comfyMatch=' + (la.verifiedInComfy === null ? '-' : la.verifiedInComfy) + ' · ksamplerLink=' + Boolean(la.modelLinkedToKSampler) + ' · clipLink=' + Boolean(la.clipLinkedToTextEncode) + ' · executed=' + (la.executedByComfy === null ? '-' : Boolean(la.executedByComfy)));
          }
        } else {
          for (const l of appliedLoras) {
            lines.push('- **LoRA (Graf):** ' + (l.name || l.loraName || '-') + ' · node=' + (l.nodeType || '-') + (l.nodeId ? ' #' + l.nodeId : '') + ' · M=' + (l.strengthModel ?? 0) + '/C=' + (l.strengthClip ?? 0) + ' · ksamplerLink=' + Boolean(l.modelLinkedToKSampler) + ' · executed=' + (l.executedByComfy === null ? '-' : Boolean(l.executedByComfy)));
          }
        }
      }

      if (Array.isArray(t.referenceSlots) && t.referenceSlots.length) {
        lines.push('');
        lines.push('#### Krea 2 Referans Slotları (character1..4)');
        for (const r of t.referenceSlots) {
          lines.push('- ' + r.slot + ': ' + (r.characterName || '-') + ' [' + (r.sourceType || '-') + '] -> ' + (r.filename || r.comfyInputName || '-'));
        }
      }

      if (t.qcEditMeta) {
        lines.push('');
        lines.push('#### QC Revize Kaynağı & Komutu');
        lines.push('- **Kaynak Görsel:** ' + (t.qcEditMeta.editedFromComfyFilename || '-'));
        if (t.qcEditMeta.sourceScore !== null && t.qcEditMeta.sourceScore !== undefined) {
          lines.push('- **Kaynak QC Skoru / Kusurlar:** ' + t.qcEditMeta.sourceScore + '/100 · ' + ((t.qcEditMeta.sourceDefects || []).join(', ') || 'yok'));
        }
        lines.push('- **VLM Revize Komutu:** ' + (t.qcEditMeta.vlmEditInstructionEn || '(boş)'));
        lines.push('- **Uygulanan Revize Komutu:** ' + (t.qcEditMeta.appliedEditInstructionEn || '-'));
      }

      if (t.qc && t.qc.enabled) {
        lines.push('');
        lines.push('#### VLM Kalite Kontrol Raporu');
        lines.push('- **Sonuç:** ' + (t.qc.passed ? 'ONAYLANDI' : t.qc.skippedVisionError ? 'VLM ATLANDI' : 'REDDEDİLDİ') + ' · Skor: ' + (t.qc.score ?? 0) + '/' + (t.qc.threshold ?? 0) + ' (' + (t.qc.strictness || '-') + ') · Model: ' + (t.qc.modelUsed || '-'));
        lines.push('- **Kişi Sayısı:** algılanan=' + (t.qc.personCountDetected ?? '-') + ' / beklenen=' + (t.qc.expectedPersonCount ?? '-'));
        lines.push('- **Kusurlar:** ' + ((t.qc.defects || []).join(', ') || 'yok') + ((t.qc.blockingDefects || []).length ? ' · Engelleyici: ' + t.qc.blockingDefects.join(', ') : ''));
        if (t.qc.summaryTr) lines.push('- **Özet (TR):** ' + t.qc.summaryTr);
        if (t.qc.promptIssueEn) lines.push('- **Prompt Sorunu (EN):** ' + t.qc.promptIssueEn);
        if (t.qc.editInstructionEn) lines.push('- **Sonraki QC Revize Komutu (EN):** ' + t.qc.editInstructionEn);
      }

      if (t.pass2Metrics) {
        const pm = t.pass2Metrics;
        lines.push('');
        lines.push('#### Pass 2 LLM Performans & Token Dökümü');
        lines.push('- **Süre & Hız:** ' + ((pm.durationMs || 0) / 1000).toFixed(2) + 's (TTFT/Prefill: ' + ((pm.ttftMs || 0) / 1000).toFixed(2) + 's · Gen: ' + ((pm.generationMs || 0) / 1000).toFixed(2) + 's · ' + (pm.tokensPerSecond || '-') + ' tok/sn)');
        lines.push('- **Model & Bağlam:** ' + (pm.modelActual || '-') + (pm.quantization ? ' (' + pm.quantization + ')' : '') + ' · loadedModels=' + (pm.loadedModelCount ?? '-') + ' · ctx=' + (pm.loadedContextLength ?? '-'));
        lines.push('- **Tokenlar:** prompt=' + (pm.promptTokens ?? 0) + ' · completion=' + (pm.completionTokens ?? 0) + ' · think=' + (pm.reasoningTokens ?? 0) + ' (' + (pm.totalThinkChars ?? 0) + ' kar) · json=' + (pm.jsonTokens ?? 0) + ' (' + (pm.jsonChars ?? 0) + ' kar)');
        lines.push('- **Mod & Bastırma:** schema=' + (pm.schemaMode || '-') + ' · reasoningParam=' + (pm.reasoningParamApplied || '-') + ' · retries=' + (pm.retryCount ?? 0) + ' · cardCompacted=' + Boolean(pm.cardCompacted));
        if (pm.diagnosis?.label) lines.push('- **Otomatik Teşhis:** ' + pm.diagnosis.label + ' — ' + (pm.diagnosis.detail || ''));
      }

      const posText = String(t.finalPositivePrompt || '');
      const posChars = t.positiveCharCount || posText.length;
      const posToks = t.approxPositiveTokens || Math.ceil(posText.length / 4);
      lines.push('');
      lines.push('#### Modele Gönderilen NİHAİ Pozitif Prompt (' + posChars + ' kar / ~' + posToks + ' tok)');
      lines.push(FENCE + 'text');
      lines.push(posText);
      lines.push(FENCE);

      lines.push('');
      lines.push('#### Modele Gönderilen NİHAİ Negatif Prompt (' + (t.negativeTagCount || 0) + ' etiket)');
      lines.push(FENCE + 'text');
      lines.push(t.finalNegativePrompt || '(boş)');
      lines.push(FENCE);
      if (t.compiledNegativePrompt && t.compiledNegativePrompt.trim() !== (t.finalNegativePrompt || '').trim()) {
        lines.push('*(Not: Turbo LoRA nedeniyle ComfyUI\\'ye boş negatif gitti; derlenen tam negatif prompt aşağıdadır:)*');
        lines.push(FENCE + 'text');
        lines.push(t.compiledNegativePrompt);
        lines.push(FENCE);
      }

      if (t.promptBreakdown) {
        lines.push('');
        lines.push('#### Prompt Kaynak Ayrıştırması (LLM vs Hardcode)');
        lines.push(FENCE + 'json');
        lines.push(JSON.stringify(t.promptBreakdown, null, 2));
        lines.push(FENCE);
      }

      if (t.storyContext && (t.storyContext.userMessageExcerpt || t.storyContext.assistantMessageExcerpt)) {
        lines.push('');
        lines.push('#### Hikaye Bağlamı (' + (t.storyContext.sourceAction || '-') + ')');
        if (t.storyContext.userMessageExcerpt) lines.push('- **Kullanıcı:** ' + t.storyContext.userMessageExcerpt);
        if (t.storyContext.assistantMessageExcerpt) lines.push('- **Asistan:** ' + t.storyContext.assistantMessageExcerpt);
      }

      return lines.join('\\n');
    }

    function buildAiEvidenceBundle(trace, includeChain) {
      const chain = includeChain && trace.traceGroupId
        ? debugTraces
            .filter((x) => x.traceGroupId === trace.traceGroupId)
            .slice()
            .sort((a, b) => (a.attempt || 0) - (b.attempt || 0))
        : [trace];
      const header = [
        '# Webtoon RPG Studio — AI Hata Kanıt Paketi',
        '- **Kapsam:** ' + (chain.length > 1 ? 'Tam QC Deneme Zinciri (' + chain.length + ' deneme)' : 'Tekil Görsel Üretimi'),
        '- **Dışa Aktarım:** ' + new Date().toISOString(),
        '',
      ];
      return header.join('\\n') + chain.map(formatSingleTraceMarkdown).join('\\n\\n---\\n\\n');
    }

    function downloadDebugJson(trace, includeChain) {
      const chain = includeChain && trace.traceGroupId
        ? debugTraces.filter((x) => x.traceGroupId === trace.traceGroupId).slice().sort((a, b) => (a.attempt || 0) - (b.attempt || 0))
        : [trace];
      const payload = chain.length > 1 ? { traceGroupId: trace.traceGroupId, attempts: chain } : trace;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const baseName = (trace.comfyFilename || trace.savedAssetFilename || trace.id || 'debug-trace').replace(/\\.png$/i, '');
      a.href = url;
      a.download = baseName + (chain.length > 1 ? '_qc_chain' : '') + '_evidence.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify('JSON kanıt dosyası indirildi.', 'ok');
    }

    function getFilteredDebugTraces() {
      const q = debugSearchQuery.trim().toLowerCase();
      return debugTraces.filter((t) => {
        if (debugFilter === 'scene' && t.kind !== 'scene') return false;
        if (debugFilter === 'qc_edit' && t.kind !== 'qc_edit' && t.kind !== 'qc_retry') return false;
        if (debugFilter === 'card' && t.kind !== 'body_sheet' && t.kind !== 'outfit_sheet') return false;
        if (debugFilter === 'qc_fail' && !(t.qc && t.qc.enabled && !t.qc.passed && !t.qc.skippedVisionError)) return false;
        if (q) {
          const hay = [
            t.comfyFilename,
            t.savedAssetFilename,
            t.characterName,
            t.outfitLabel,
            t.chatId,
            t.finalPositivePrompt,
            t.finalNegativePrompt,
            t.qc?.summaryTr,
            t.qc?.editInstructionEn,
            t.qcEditMeta?.appliedEditInstructionEn,
          ].filter(Boolean).join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    function renderDebugTimeline() {
      const listEl = document.getElementById('dbg-timeline');
      const countEl = document.getElementById('dbg-list-count');
      const navBadge = document.getElementById('nav-debug-count');
      if (navBadge) navBadge.textContent = debugTraces.length ? String(debugTraces.length) : '';
      const filtered = getFilteredDebugTraces();
      if (countEl) countEl.textContent = filtered.length + ' / ' + debugTraces.length;

      if (!debugTraces.length) {
        listEl.innerHTML = '<div style="padding:20px;display:flex;flex-direction:column;gap:8px;">' +
          '<strong style="font-size:13px;">Henüz kaydedilmiş görsel üretimi yok</strong>' +
          '<span class="muted">SillyTavern üzerinden ilk sahne veya karakter kartı üretildiğinde tüm pozitif/negatif promptlar ve QC denemeleri burada otomatik listelenir.</span>' +
        '</div>';
        document.getElementById('dbg-inspector').innerHTML = '<div class="muted">Kayıt oluştuğunda dosya adı, referans slotları, LLM/hardcode kırılımı ve QC edit promptları burada görünecek.</div>';
        return;
      }

      if (!filtered.length) {
        listEl.innerHTML = '<div style="padding:18px;display:flex;flex-direction:column;gap:8px;">' +
          '<span class="muted">Aktif filtre veya arama ile eşleşen kayıt bulunamadı.</span>' +
          '<button type="button" id="dbg-reset-filters" class="btn btn-sm" style="align-self:flex-start;">Filtreyi Sıfırla</button>' +
        '</div>';
        document.getElementById('dbg-reset-filters')?.addEventListener('click', () => {
          debugFilter = 'all';
          debugSearchQuery = '';
          const si = document.getElementById('dbg-search');
          if (si) si.value = '';
          document.querySelectorAll('.dbg-filter-btn').forEach((b) => b.classList.toggle('active-tab', b.dataset.dbgFilter === 'all'));
          renderDebugTimeline();
        });
        return;
      }

      if (!selectedDebugId || !filtered.some((x) => x.id === selectedDebugId)) {
        selectedDebugId = filtered[0].id;
      }

      listEl.innerHTML = filtered.map((t) => {
        const displayFile = t.comfyFilename || t.savedAssetFilename || t.id;
        const imgUrl = t.previewImageFile ? '/api/debug/image/' + encodeURIComponent(t.previewImageFile) : '';
        let qcPart = '';
        if (t.qc && t.qc.enabled) {
          const cls = t.qc.passed ? 'ok-txt' : t.qc.skippedVisionError ? 'warn-txt' : 'err-txt';
          qcPart = ' · <span class="' + cls + ' mono">QC ' + (t.qc.score ?? 0) + '/' + (t.qc.threshold ?? 0) + '</span>';
        }
        const attemptPart = (t.totalAttempts || 1) > 1 ? ' · Deneme ' + (t.attempt || 1) + '/' + t.totalAttempts : '';
        const finalMark = t.selectedAsFinal && (t.totalAttempts || 1) > 1 ? ' · <span class="ok-txt">Final</span>' : '';
        const kindTone = t.kind === 'qc_edit' || t.kind === 'qc_retry' ? 'warn-txt' : (t.kind === 'body_sheet' || t.kind === 'outfit_sheet') ? 'muted' : '';
        return '<button type="button" class="dbg-row' + (t.id === selectedDebugId ? ' active' : '') + '" data-dbg-id="' + esc(t.id) + '">' +
          (imgUrl
            ? '<img class="dbg-thumb" src="' + imgUrl + '" alt="" loading="lazy" />'
            : '<div class="dbg-thumb-empty mono">PNG</div>') +
          '<div class="dbg-row-body">' +
            '<div class="dbg-row-file mono" title="' + esc(displayFile) + '">' + esc(displayFile) + '</div>' +
            '<div class="dbg-row-meta"><span class="' + kindTone + '">' + esc(dbgKindLabel(t.kind)) + '</span>' + attemptPart + qcPart + finalMark + '</div>' +
            '<div class="dim mono">' + esc(dbgTimeShort(t.createdAt)) + (t.turnNumber ? ' · T' + t.turnNumber : '') + (t.characterName ? ' · ' + esc(t.characterName) : '') + '</div>' +
          '</div>' +
        '</button>';
      }).join('');

      listEl.querySelectorAll('.dbg-row').forEach((row) => {
        row.addEventListener('click', () => {
          selectedDebugId = row.dataset.dbgId || '';
          renderDebugTimeline();
        });
      });

      const activeTrace = filtered.find((x) => x.id === selectedDebugId) || filtered[0];
      renderDebugInspector(activeTrace);
    }

    function openDebugLightbox(imgUrl, caption) {
      const lb = document.getElementById('dbg-lightbox');
      const img = document.getElementById('dbg-lightbox-img');
      const cap = document.getElementById('dbg-lightbox-cap');
      if (!lb || !img) return;
      img.src = imgUrl;
      if (cap) cap.textContent = caption || '';
      lb.classList.add('open');
    }

    function closeDebugLightbox() {
      const lb = document.getElementById('dbg-lightbox');
      if (lb) lb.classList.remove('open');
    }

    function renderDebugInspector(t) {
      const host = document.getElementById('dbg-inspector');
      if (!t) {
        host.innerHTML = '<div class="muted">İncelemek için bir kayıt seçin.</div>';
        return;
      }

      const wf = t.workflow || {};
      const displayFile = t.comfyFilename || t.savedAssetFilename || t.id;
      const imgUrl = t.previewImageFile ? '/api/debug/image/' + encodeURIComponent(t.previewImageFile) : '';
      const chain = t.traceGroupId
        ? debugTraces.filter((x) => x.traceGroupId === t.traceGroupId).slice().sort((a, b) => (a.attempt || 0) - (b.attempt || 0))
        : [t];

      let chainHtml = '';
      if (chain.length > 1) {
        chainHtml = '<div class="dbg-chain-bar">' +
          '<span class="dim">Aynı Sahne Deneme Zinciri:</span>' +
          chain.map((c) => {
            const label = 'Deneme ' + (c.attempt || 1) + ' (' + dbgKindLabel(c.kind) + (c.qc && c.qc.enabled ? ' · ' + c.qc.score + 'p' : '') + (c.selectedAsFinal ? ' · Final' : '') + ')';
            return '<button type="button" class="btn btn-sm dbg-chain-pick' + (c.id === t.id ? ' active-tab' : '') + '" data-pick-id="' + esc(c.id) + '">' + esc(label) + '</button>';
          }).join('') +
        '</div>';
      }

      let refHtml = '';
      if (Array.isArray(t.referenceSlots) && t.referenceSlots.length) {
        refHtml = '<div class="dbg-section">' +
          '<div class="dbg-sec-title"><span>Krea 2 Referans Slot Eşlemesi (character1..4)</span><span class="dim mono">' + t.referenceSlots.length + ' slot</span></div>' +
          '<table class="dbg-table mono"><thead><tr><th>Slot</th><th>Karakter / Rol</th><th>Kaynak Türü</th><th>Dosya Adı</th></tr></thead><tbody>' +
          t.referenceSlots.map((r) => '<tr><td>' + esc(r.slot) + '</td><td>' + esc(r.characterName || '-') + '</td><td class="muted">' + esc(r.sourceType || '-') + '</td><td>' + esc(r.filename || r.comfyInputName || '-') + '</td></tr>').join('') +
          '</tbody></table>' +
        '</div>';
      }

      const appliedLoras = Array.isArray(wf.customLoras) && wf.customLoras.length
        ? wf.customLoras
        : (Array.isArray(wf.activeLoras) ? wf.activeLoras : []);
      const skipReasonLabel = (code) => ({
        disabled: 'Devre dışı',
        strength_zero: 'Güç = 0',
        scope_card_only: 'Yalnızca Kart üretimi (scope=' + (t.kind || 'scene') + ')',
        scope_scene_only: 'Yalnızca Sahne üretimi (scope=card)',
        scope_body_only: 'Yalnızca Çıplak Gövde Kartı',
        safety_safe_not_nsfw: 'Sahne safe etiketli (NSFW LoRA atlandı)',
        not_attached_to_graph: 'Grafa bağlanmadı',
      }[code] || code || '-');
      let loraAuditHtml = '';
      const hasAuditRows = Boolean(wf.refLoraAudit) || (Array.isArray(wf.loraAudit) && wf.loraAudit.length > 0) || appliedLoras.length > 0;
      if (hasAuditRows) {
        const auditRows = [];
        if (wf.refLoraAudit) {
          const ra = wf.refLoraAudit;
          const comfyBadge = ra.verifiedInComfy === true ? 'Comfy: Var' : ra.verifiedInComfy === false ? 'Comfy: BULUNAMADI' : 'Comfy: ?';
          const execBadge = ra.executedByComfy === true ? ' · Çalıştı' : ra.executedByComfy === false ? ' · Çalışmadı' : '';
          auditRows.push(
            '<tr>' +
              '<td><div>' + esc(ra.name || '-') + '</div><div class="dim">Identity / TextFusion LoRA</div></td>' +
              '<td><span class="' + (ra.applied ? 'ok-txt' : 'warn-txt') + '">' + (ra.applied ? 'DEVREDE' : 'ATLANDI') + '</span></td>' +
              '<td>' + esc((ra.nodeType || '-') + ' #' + (ra.nodeId || '-')) + '<div class="dim">M:' + esc(String(ra.strengthModel ?? 1)) + '</div></td>' +
              '<td>' + esc(comfyBadge) + '<div class="dim">KSampler:' + (ra.modelLinkedToKSampler ? 'Bağlı' : 'Yok') + execBadge + '</div></td>' +
              '<td class="muted">core · ' + esc(t.safetyTag || 'safe') + '</td>' +
            '</tr>'
          );
        }
        if (Array.isArray(wf.loraAudit) && wf.loraAudit.length) {
          for (const la of wf.loraAudit) {
            const comfyBadge = la.verifiedInComfy === true ? 'Comfy: Var' : la.verifiedInComfy === false ? 'Comfy: BULUNAMADI' : 'Comfy: ?';
            const execBadge = la.executedByComfy === true ? ' · Çalıştı' : la.executedByComfy === false ? ' · Çalışmadı' : '';
            const statusHtml = la.applied
              ? '<span class="ok-txt">DEVREDE</span>'
              : '<span class="warn-txt">ATLANDI</span><div class="dim">' + esc(skipReasonLabel(la.skippedReason)) + '</div>';
            auditRows.push(
              '<tr>' +
                '<td><div>' + esc(la.resolvedName || la.name || '-') + '</div>' + (la.resolvedName && la.resolvedName !== la.name ? '<div class="dim">Ayar: ' + esc(la.name) + '</div>' : '') + '</td>' +
                '<td>' + statusHtml + '</td>' +
                '<td>' + esc((la.nodeType || '-') + (la.nodeId ? ' #' + la.nodeId : '')) + '<div class="dim">M:' + esc(String(la.strengthModel ?? 0)) + ' · C:' + esc(String(la.strengthClip ?? 0)) + '</div></td>' +
                '<td>' + esc(comfyBadge) + '<div class="dim">KSampler:' + (la.modelLinkedToKSampler ? 'Bağlı' : 'Yok') + ' · CLIP:' + (la.clipLinkedToTextEncode ? 'Bağlı' : 'Pasif') + execBadge + '</div></td>' +
                '<td class="muted">' + esc((la.applyTo || 'all') + ' · ' + (la.scope || '-') + ' · ' + (la.safetyTag || '-')) + '</td>' +
              '</tr>'
            );
          }
        } else {
          for (const l of appliedLoras) {
            auditRows.push(
              '<tr>' +
                '<td>' + esc(l.name || l.loraName || '-') + '</td>' +
                '<td><span class="ok-txt">DEVREDE (Graf)</span></td>' +
                '<td>' + esc((l.nodeType || '-') + (l.nodeId ? ' #' + l.nodeId : '')) + '<div class="dim">M:' + esc(String(l.strengthModel ?? 0)) + ' · C:' + esc(String(l.strengthClip ?? 0)) + '</div></td>' +
                '<td><div class="dim">KSampler:' + (l.modelLinkedToKSampler ? 'Bağlı' : '?') + '</div></td>' +
                '<td class="muted">' + esc(t.safetyTag || 'safe') + '</td>' +
              '</tr>'
            );
          }
        }
        loraAuditHtml = '<div class="dbg-section">' +
          '<div class="dbg-sec-title"><span>LoRA &amp; Identity Enjeksiyon Denetimi</span><span class="dim mono">' + auditRows.length + ' kayıt · safety=' + esc(t.safetyTag || 'safe') + '</span></div>' +
          '<table class="dbg-table mono"><thead><tr><th>LoRA Dosyası</th><th>Durum</th><th>Düğüm &amp; Güç</th><th>ComfyUI / Bağlantı</th><th>Kural / Kapsam</th></tr></thead><tbody>' +
          auditRows.join('') +
          '</tbody></table>' +
        '</div>';
      }

      let qcEditHtml = '';
      if (t.qcEditMeta) {
        qcEditHtml = '<div class="dbg-section">' +
          '<div class="dbg-sec-title"><span>Krea 2 QC Revize Denemesi</span><span class="warn-txt mono">Kaynak: ' + esc(t.qcEditMeta.editedFromComfyFilename || '-') + '</span></div>' +
          '<div class="dbg-qc-box">' +
            '<div><strong>VLM Revize Komutu:</strong> <span class="mono">' + esc(t.qcEditMeta.vlmEditInstructionEn || '(boş)') + '</span></div>' +
            '<div><strong>Krea 2 Promptuna Eklenen Düzeltme:</strong> <span class="mono">' + esc(t.qcEditMeta.appliedEditInstructionEn || '-') + '</span></div>' +
            (t.qcEditMeta.sourceDefects && t.qcEditMeta.sourceDefects.length ? '<div class="muted">Kaynak Kusurlar: <span class="mono">' + esc(t.qcEditMeta.sourceDefects.join(', ')) + '</span> (Önceki Skor: ' + esc(String(t.qcEditMeta.sourceScore ?? '-')) + ')</div>' : '') +
          '</div>' +
        '</div>';
      }

      let qcReportHtml = '';
      if (t.qc && t.qc.enabled) {
        const boxCls = t.qc.passed ? 'passed' : t.qc.skippedVisionError ? '' : 'failed';
        const statusTxt = t.qc.passed ? 'ONAYLANDI' : t.qc.skippedVisionError ? 'VLM ATLANDI' : 'REDDEDİLDİ';
        qcReportHtml = '<div class="dbg-section">' +
          '<div class="dbg-sec-title"><span>VLM Kalite Kontrol Raporu</span><span class="mono ' + (t.qc.passed ? 'ok-txt' : t.qc.skippedVisionError ? 'warn-txt' : 'err-txt') + '">' + statusTxt + ' · ' + esc(String(t.qc.score ?? 0)) + '/' + esc(String(t.qc.threshold ?? 0)) + ' (' + esc(t.qc.strictness || '-') + ')</span></div>' +
          '<div class="dbg-qc-box ' + boxCls + '">' +
            '<div class="mono">Model: ' + esc(t.qc.modelUsed || '-') + ' · Algılanan Kişi: ' + esc(String(t.qc.personCountDetected ?? '-')) + ' / Beklenen: ' + esc(String(t.qc.expectedPersonCount ?? '-')) + '</div>' +
            (t.qc.summaryTr ? '<div><strong>Özet:</strong> ' + esc(t.qc.summaryTr) + '</div>' : '') +
            '<div><strong>Kusurlar:</strong> <span class="mono">' + esc((t.qc.defects || []).join(', ') || 'Yok') + '</span>' + ((t.qc.blockingDefects || []).length ? ' · <span class="err-txt mono">Engelleyici: ' + esc(t.qc.blockingDefects.join(', ')) + '</span>' : '') + '</div>' +
            (t.qc.promptIssueEn ? '<div><strong>Prompt Sorunu:</strong> <span class="mono">' + esc(t.qc.promptIssueEn) + '</span></div>' : '') +
            (t.qc.editInstructionEn ? '<div><strong>Sonraki Revize İçin Üretilen QC Komutu (EN):</strong><pre class="dbg-code mono" style="margin-top:6px;">' + esc(t.qc.editInstructionEn) + '</pre></div>' : '') +
          '</div>' +
        '</div>';
      }

      const turboBlankNegNote = t.compiledNegativePrompt && t.compiledNegativePrompt.trim() !== (t.finalNegativePrompt || '').trim()
        ? '<div class="warn-txt" style="font-size:11.5px;">Not: Krea 2 CFG ≤ 1.0 (Turbo) modunda ConditioningZeroOut kullanıldığı için negatif prompt sıfırlandı.</div>' +
          '<pre class="dbg-code mono">' + esc(t.compiledNegativePrompt) + '</pre>'
        : '';

      let breakdownHtml = '';
      if (t.promptBreakdown) {
        const pb = t.promptBreakdown;
        const hc = pb.hardcodedSegments || {};
        const nl = pb.negativeLayers || {};
        const hcRows = Object.entries(hc).filter(([, v]) => Boolean(v)).map(([k, v]) => '<div class="dbg-kv-k mono">' + esc(k) + '</div><div class="dbg-kv-v mono">' + esc(String(v)) + '</div>').join('');
        const nlRows = Object.entries(nl).filter(([, v]) => Boolean(v)).map(([k, v]) => '<div class="dbg-kv-k mono">' + esc(k) + '</div><div class="dbg-kv-v mono">' + esc(String(v)) + '</div>').join('');
        const llmObj = pb.llmSceneRaw || pb.llmInputs || null;
        breakdownHtml = '<div class="dbg-section">' +
          '<details class="dbg-details">' +
            '<summary>Prompt Kaynak Ayrıştırması — LLM Ham Çıktısı vs. Hardcode / Sistem Katmanları</summary>' +
            '<div class="dbg-details-body">' +
              (hcRows ? '<div><div class="muted" style="margin-bottom:6px;">Hardcode / Sistem Pozitif Parçaları</div><div class="dbg-kv">' + hcRows + '</div></div>' : '') +
              (nlRows ? '<div><div class="muted" style="margin-bottom:6px;">Negatif Prompt Alt Katmanları</div><div class="dbg-kv">' + nlRows + '</div></div>' : '') +
              (llmObj ? '<div><div class="muted" style="margin-bottom:6px;">LLM Ham Girdisi (JSON)</div><pre class="dbg-code mono">' + esc(JSON.stringify(llmObj, null, 2)) + '</pre></div>' : '') +
              (Array.isArray(pb.activeCharacters) && pb.activeCharacters.length ? '<div><div class="muted" style="margin-bottom:6px;">Aktif Karakter Kayıtları</div><pre class="dbg-code mono">' + esc(JSON.stringify(pb.activeCharacters, null, 2)) + '</pre></div>' : '') +
            '</div>' +
          '</details>' +
        '</div>';
      }

      let storyHtml = '';
      if (t.storyContext && (t.storyContext.userMessageExcerpt || t.storyContext.assistantMessageExcerpt)) {
        storyHtml = '<div class="dbg-section">' +
          '<details class="dbg-details">' +
            '<summary>Hikaye Bağlamı (' + esc(t.storyContext.sourceAction || 'turn') + ')</summary>' +
            '<div class="dbg-details-body">' +
              (t.storyContext.userMessageExcerpt ? '<div><div class="dim">Kullanıcı Mesajı</div><pre class="dbg-code">' + esc(t.storyContext.userMessageExcerpt) + '</pre></div>' : '') +
              (t.storyContext.assistantMessageExcerpt ? '<div><div class="dim">Asistan Hikayesi</div><pre class="dbg-code">' + esc(t.storyContext.assistantMessageExcerpt) + '</pre></div>' : '') +
            '</div>' +
          '</details>' +
        '</div>';
      }

      host.innerHTML =
        chainHtml +
        '<div class="dbg-hero">' +
          (imgUrl ? '<img id="dbg-hero-img" class="dbg-preview-img" src="' + imgUrl + '" alt="' + esc(displayFile) + '" title="Tam boy görmek için tıklayın" />' : '') +
          '<div class="dbg-hero-meta">' +
            '<div class="row-between">' +
              '<div>' +
                '<div class="mono" style="font-size:15px;font-weight:700;color:#fff;">' + esc(displayFile) + '</div>' +
                '<div class="muted" style="margin-top:3px;">' + esc(dbgKindLabel(t.kind)) + ' · Tur ' + esc(String(t.turnNumber || 0)) + (t.panelIndex ? ' · Panel ' + t.panelIndex : '') + ' · Deneme ' + esc(String(t.attempt || 1)) + '/' + esc(String(t.totalAttempts || 1)) + (t.characterName ? ' · ' + esc(t.characterName) : '') + (t.outfitLabel ? ' (' + esc(t.outfitLabel) + ')' : '') + '</div>' +
                (t.savedAssetFilename && t.savedAssetFilename !== displayFile ? '<div class="dim mono" style="margin-top:2px;">Disk Kartı: ' + esc(t.savedAssetFilename) + '</div>' : '') +
              '</div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
                '<button type="button" id="dbg-copy-bundle-btn" class="btn btn-primary btn-sm">AI Kanıt Paketi Kopyala</button>' +
                (chain.length > 1 ? '<button type="button" id="dbg-copy-chain-btn" class="btn btn-sm">Tüm QC Zincirini Kopyala (' + chain.length + ')</button>' : '') +
                '<button type="button" id="dbg-dl-json-btn" class="btn btn-sm">JSON İndir</button>' +
              '</div>' +
            '</div>' +
            '<div class="dbg-metrics mono">' +
              '<div><div class="dbg-metric-k">Çözünürlük</div><div class="dbg-metric-v">' + esc(String(t.width || 0)) + ' × ' + esc(String(t.height || 0)) + '</div></div>' +
              '<div><div class="dbg-metric-k">Süre</div><div class="dbg-metric-v">' + (t.durationMs ? (t.durationMs / 1000).toFixed(1) + ' sn' : '-') + '</div></div>' +
              '<div><div class="dbg-metric-k">Seed</div><div class="dbg-metric-v">' + esc(String(wf.seed ?? '-')) + '</div></div>' +
              '<div><div class="dbg-metric-k">Steps / CFG' + (wf.samplingShift ? ' / Shift' : '') + '</div><div class="dbg-metric-v">' + esc(String(wf.steps ?? '-')) + ' / ' + esc(String(wf.cfg ?? '-')) + (wf.samplingShift ? ' / ' + wf.samplingShift : '') + '</div></div>' +
              '<div><div class="dbg-metric-k">Sampler / Sched</div><div class="dbg-metric-v">' + esc((wf.samplerName || '-') + ' · ' + (wf.scheduler || '-')) + '</div></div>' +
              '<div><div class="dbg-metric-k">Motor / Encoder</div><div class="dbg-metric-v">' + esc('krea2 · ' + (wf.encoderNode || '-')) + '</div></div>' +
              (appliedLoras.length
                ? '<div><div class="dbg-metric-k">Aktif LoRA (' + appliedLoras.length + ')</div><div class="dbg-metric-v">' + esc(appliedLoras.map((l) => String(l.name || l.loraName || '').split(/[\\/]/).pop() + ' (' + (l.strengthModel ?? 0.8) + '/' + (l.strengthClip ?? 0) + ')').join(', ')) + '</div></div>'
                : '<div><div class="dbg-metric-k">Aktif LoRA</div><div class="dbg-metric-v dim">Yok (0)</div></div>') +
              (t.shotType || t.cameraAngle ? '<div><div class="dbg-metric-k">Çerçeve / Açı</div><div class="dbg-metric-v">' + esc((t.shotType || '-') + ' · ' + (t.cameraAngle || '-')) + '</div></div>' : '') +
              '<div><div class="dbg-metric-k">Saat</div><div class="dbg-metric-v">' + esc(dbgTimeShort(t.createdAt)) + '</div></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        refHtml +
        loraAuditHtml +
        qcEditHtml +
        qcReportHtml +
        '<div class="dbg-section">' +
          '<div class="dbg-sec-title"><span>Nihai Pozitif Prompt (Modele Birebir Giden)</span><div style="display:flex;gap:8px;align-items:center;"><span class="dim mono">' + esc(String(t.positiveCharCount || 0)) + ' kar · ~' + esc(String(t.approxPositiveTokens || 0)) + ' tok</span><button type="button" id="dbg-copy-pos-btn" class="btn btn-sm">Kopyala</button></div></div>' +
          '<pre class="dbg-code mono">' + esc(t.finalPositivePrompt || '(boş)') + '</pre>' +
        '</div>' +
        '<div class="dbg-section">' +
          '<div class="dbg-sec-title"><span>Nihai Negatif Prompt (Modele Birebir Giden)</span><div style="display:flex;gap:8px;align-items:center;"><span class="dim mono">' + esc(String(t.negativeTagCount || 0)) + ' etiket</span><button type="button" id="dbg-copy-neg-btn" class="btn btn-sm">Kopyala</button></div></div>' +
          '<pre class="dbg-code mono">' + esc(t.finalNegativePrompt || '(boş)') + '</pre>' +
          turboBlankNegNote +
        '</div>' +
        breakdownHtml +
        storyHtml;

      document.getElementById('dbg-hero-img')?.addEventListener('click', () => openDebugLightbox(imgUrl, displayFile));
      document.getElementById('dbg-copy-bundle-btn')?.addEventListener('click', () => copyTextReliable(buildAiEvidenceBundle(t, false), 'AI Kanıt Paketi panoya kopyalandı.'));
      document.getElementById('dbg-copy-chain-btn')?.addEventListener('click', () => copyTextReliable(buildAiEvidenceBundle(t, true), 'Tüm QC deneme zinciri AI Kanıt Paketi olarak kopyalandı.'));
      document.getElementById('dbg-dl-json-btn')?.addEventListener('click', () => downloadDebugJson(t, chain.length > 1));
      document.getElementById('dbg-copy-pos-btn')?.addEventListener('click', () => copyTextReliable(t.finalPositivePrompt || '', 'Pozitif prompt kopyalandı.'));
      document.getElementById('dbg-copy-neg-btn')?.addEventListener('click', () => copyTextReliable(t.finalNegativePrompt || t.compiledNegativePrompt || '', 'Negatif prompt kopyalandı.'));
      host.querySelectorAll('.dbg-chain-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedDebugId = btn.dataset.pickId || '';
          renderDebugTimeline();
        });
      });
    }

    function buildPass2EvidenceReport(pm) {
      const targetList = pm ? [pm, ...pass2Traces.filter((x) => x.id !== pm.id).slice(0, 4)] : pass2Traces.slice(0, 5);
      if (!targetList.length) return '# Pass 2 Teşhis Raporu\\nHenüz Pass 2 kaydı yok.';
      const lines = [
        '# Webtoon RPG Studio — Pass 2 LLM Darboğaz & Token Kanıt Raporu',
        '- **Dışa Aktarım:** ' + new Date().toISOString(),
        '- **Toplam Kayıt:** ' + pass2Traces.length,
        '',
      ];
      targetList.forEach((m, idx) => {
        lines.push('## ' + (idx === 0 ? 'Seçili / Son Tur' : 'Önceki Tur #' + idx) + ' (Tur ' + (m.turnNumber || '?') + ' · ' + (m.createdAt || '-') + ')');
        lines.push('- **Toplam Süre:** ' + ((m.durationMs || 0) / 1000).toFixed(2) + 's (TTFT/Prefill: ' + ((m.ttftMs || 0) / 1000).toFixed(2) + 's · Üretim: ' + ((m.generationMs || 0) / 1000).toFixed(2) + 's)');
        lines.push('- **Üretim Hızı:** ' + (m.tokensPerSecond || '-') + ' tok/sn');
        lines.push('- **Model Bilgisi:** requested=' + (m.modelRequested || '-') + ' · actual=' + (m.modelActual || '-') + ' · arch=' + (m.arch || '-') + ' · quant=' + (m.quantization || '-') + ' · ctx=' + (m.loadedContextLength ?? '-') + ' · loadedCount=' + (m.loadedModelCount ?? '-') + ((m.loadedModelIds || []).length ? ' [' + m.loadedModelIds.join(', ') + ']' : ''));
        lines.push('- **Token Dökümü:** prompt=' + (m.promptTokens ?? 0) + ' tok · completion=' + (m.completionTokens ?? 0) + ' tok · thinking=' + (m.reasoningTokens ?? 0) + ' tok (' + (m.totalThinkChars ?? 0) + ' kar) · json=' + (m.jsonTokens ?? 0) + ' tok (' + (m.jsonChars ?? 0) + ' kar) · finish=' + (m.finishReason || '-'));
        lines.push('- **İstem Boyutları (Karakter):** toplamPrompt=' + (m.promptChars ?? 0) + ' (system=' + (m.systemChars ?? 0) + ', user=' + (m.userChars ?? 0) + ', card=' + (m.cardCharsSent ?? 0) + ', persona=' + (m.personaCharsSent ?? 0) + ', known=' + (m.knownCharCount ?? 0) + ' kar / ' + (m.knownCharsLen ?? 0) + ' ch, story=' + (m.storyCharsSent ?? 0) + ') · cardCompacted=' + Boolean(m.cardCompacted));
        lines.push('- **Şema & Bastırma:** schemaMode=' + (m.schemaMode || '-') + ' · maxPanels=' + (m.maxPanelsAllowed ?? '-') + ' · maxTokens=' + (m.maxTokens ?? '-') + ' · fastReasoning=' + Boolean(m.fastReasoningEnabled) + ' · appliedProfile=' + (m.reasoningParamApplied || '-') + ' · retryCount=' + (m.retryCount ?? 0));
        if (m.diagnosis) lines.push('- **Otomatik Teşhis:** [' + (m.diagnosis.severity || '-') + '] ' + (m.diagnosis.label || '-') + ' — ' + (m.diagnosis.detail || ''));
        lines.push('');
      });
      return lines.join('\\n');
    }

    function renderPass2Profiler() {
      const sel = document.getElementById('p2-run-select');
      const body = document.getElementById('p2-profiler-body');
      if (!body) return;
      if (!pass2Traces.length) {
        if (sel) sel.innerHTML = '<option value="">Henüz kayıt yok</option>';
        body.innerHTML = '<div class="muted">Henüz kaydedilmiş Pass 2 çalışması yok. SillyTavern üzerinden bir mesaj gönderdiğinizde süre, token, &lt;think&gt; oranı, LM Studio tok/sn ve otomatik darboğaz teşhisi burada canlı listelenir.</div>';
        return;
      }
      if (!selectedPass2Id || !pass2Traces.some((x) => x.id === selectedPass2Id)) {
        selectedPass2Id = pass2Traces[0].id;
      }
      if (sel) {
        sel.innerHTML = pass2Traces.map((m, idx) => {
          const sec = ((m.durationMs || 0) / 1000).toFixed(1) + 's';
          return '<option value="' + esc(m.id) + '"' + (m.id === selectedPass2Id ? ' selected' : '') + '>' + (idx === 0 ? '[SON] ' : '') + 'Tur ' + esc(String(m.turnNumber || '?')) + ' · ' + sec + ' · ' + esc(String(m.tokensPerSecond || '-')) + ' tok/s (' + esc(dbgTimeShort(m.createdAt)) + ')</option>';
        }).join('');
      }
      const m = pass2Traces.find((x) => x.id === selectedPass2Id) || pass2Traces[0];
      const diag = m.diagnosis || {};
      const qcBoxCls = diag.severity === 'ok' ? 'passed' : diag.severity === 'err' ? 'failed' : '';
      const badgeTone = diag.severity === 'ok' ? 'ok-txt' : diag.severity === 'err' ? 'err-txt' : 'warn-txt';
      const thinkTone = Number(m.reasoningTokens || 0) > 80 ? 'err-txt' : 'ok-txt';
      const durSec = ((m.durationMs || 0) / 1000).toFixed(2) + 's';
      const ttftSec = m.ttftMs ? (m.ttftMs / 1000).toFixed(2) + 's' : '-';
      const genSec = m.generationMs ? (m.generationMs / 1000).toFixed(2) + 's' : '-';
      body.innerHTML =
        '<div class="dbg-qc-box ' + qcBoxCls + '">' +
          '<div><strong class="' + badgeTone + '">Teşhis: ' + esc(diag.label || 'Hazır') + '</strong></div>' +
          '<div class="muted">' + esc(diag.detail || '') + '</div>' +
        '</div>' +
        '<div class="dbg-metrics mono">' +
          '<div><div class="dbg-metric-k">Toplam Pass 2 Süresi</div><div class="dbg-metric-v">' + esc(durSec) + '</div></div>' +
          '<div><div class="dbg-metric-k">Prefill / Üretim</div><div class="dbg-metric-v">' + esc(ttftSec) + ' / ' + esc(genSec) + '</div></div>' +
          '<div><div class="dbg-metric-k">Üretim Hızı</div><div class="dbg-metric-v">' + esc(String(m.tokensPerSecond || '-')) + ' tok/sn</div></div>' +
          '<div><div class="dbg-metric-k">Prompt / Çıktı Tok</div><div class="dbg-metric-v">' + esc(String(m.promptTokens ?? 0)) + ' / ' + esc(String(m.completionTokens ?? 0)) + '</div></div>' +
          '<div><div class="dbg-metric-k">&lt;think&gt; / JSON Tok</div><div class="dbg-metric-v"><span class="' + thinkTone + '">' + esc(String(m.reasoningTokens ?? 0)) + '</span> / ' + esc(String(m.jsonTokens ?? 0)) + ' (' + esc(String(m.jsonChars ?? 0)) + ' kar)</div></div>' +
          '<div><div class="dbg-metric-k">Aktif Model</div><div class="dbg-metric-v">' + esc(m.modelActual || '-') + (m.quantization ? ' (' + esc(m.quantization) + ')' : '') + '</div></div>' +
          '<div><div class="dbg-metric-k">Yüklü Model / Ctx</div><div class="dbg-metric-v">' + esc(String(m.loadedModelCount ?? '-')) + ' model · ctx ' + esc(String(m.loadedContextLength ?? '-')) + '</div></div>' +
          '<div><div class="dbg-metric-k">Şema &amp; Bastırma</div><div class="dbg-metric-v">' + esc((m.schemaMode || '-') + ' · ' + (m.reasoningParamApplied || '-')) + (m.retryCount ? ' · retry:' + m.retryCount : '') + '</div></div>' +
          '<div><div class="dbg-metric-k">İstem Diyeti</div><div class="dbg-metric-v">prompt ' + esc(String(m.promptChars ?? 0)) + ' kar · card:' + esc(String(m.cardCharsSent ?? 0)) + (m.cardCompacted ? ' (özet)' : ' (tam)') + ' · known:' + esc(String(m.knownCharCount ?? 0)) + '</div></div>' +
          '<div><div class="dbg-metric-k">Bitiş / Panel Limiti</div><div class="dbg-metric-v">' + esc((m.finishReason || '-') + ' · max ' + (m.maxPanelsAllowed ?? 2) + ' panel') + '</div></div>' +
        '</div>';
    }

    async function loadDebugTraces(showFeedback) {
      try {
        const [res, p2Res] = await Promise.all([
          api('/api/debug/traces'),
          api('/api/debug/pass2-metrics').catch(() => ({ traces: [] })),
        ]);
        debugTraces = Array.isArray(res.traces) ? res.traces : [];
        pass2Traces = Array.isArray(p2Res?.traces) ? p2Res.traces : [];
        renderPass2Profiler();
        renderDebugTimeline();
        if (showFeedback) notify('Hata ayıklama kayıtları yenilendi (' + debugTraces.length + ' görsel · ' + pass2Traces.length + ' Pass 2).', 'ok');
      } catch (e) {
        notify('Hata ayıklama kayıtları okunamadı: ' + (e.message || e), 'err');
      }
    }

    document.getElementById('p2-run-select')?.addEventListener('change', (e) => {
      selectedPass2Id = e.target.value || '';
      renderPass2Profiler();
    });

    document.getElementById('p2-copy-btn')?.addEventListener('click', () => {
      const m = pass2Traces.find((x) => x.id === selectedPass2Id) || pass2Traces[0] || null;
      copyTextReliable(buildPass2EvidenceReport(m), 'Pass 2 teşhis & token kanıt raporu panoya kopyalandı.');
    });

    document.getElementById('p2-clear-btn')?.addEventListener('click', async () => {
      try {
        await api('/api/debug/pass2-clear', 'POST', {});
        pass2Traces = [];
        selectedPass2Id = '';
        renderPass2Profiler();
        notify('Pass 2 teşhis kayıtları temizlendi.', 'ok');
      } catch (e) {
        notify('Temizleme hatası: ' + (e.message || e), 'err');
      }
    });

    document.querySelectorAll('.dbg-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        debugFilter = btn.dataset.dbgFilter || 'all';
        document.querySelectorAll('.dbg-filter-btn').forEach((b) => b.classList.toggle('active-tab', b === btn));
        renderDebugTimeline();
      });
    });

    document.getElementById('dbg-search')?.addEventListener('input', (e) => {
      debugSearchQuery = e.target.value || '';
      renderDebugTimeline();
    });

    document.getElementById('dbg-refresh-btn')?.addEventListener('click', () => loadDebugTraces(true));

    document.getElementById('dbg-clear-btn')?.addEventListener('click', async () => {
      const btn = document.getElementById('dbg-clear-btn');
      if (!debugClearArmed) {
        debugClearArmed = true;
        if (btn) btn.textContent = 'Emin misiniz? Tekrar Tıkla';
        clearTimeout(debugClearTimer);
        debugClearTimer = setTimeout(() => {
          debugClearArmed = false;
          if (btn) btn.textContent = 'Görsel Geçmişi Temizle';
        }, 4200);
        return;
      }
      debugClearArmed = false;
      clearTimeout(debugClearTimer);
      if (btn) btn.textContent = 'Görsel Geçmişi Temizle';
      try {
        await api('/api/debug/clear', 'POST', {});
        debugTraces = [];
        selectedDebugId = '';
        renderDebugTimeline();
        notify('Tüm görsel hata ayıklama kayıtları ve önizlemeleri temizlendi.', 'ok');
      } catch (e) {
        notify('Temizleme başarısız: ' + (e.message || e), 'err');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDebugLightbox();
    });

    loadConfigIntoForms().then(() => {
      refreshProcessStatus();
      loadDiagnostics();
      loadDebugTraces(false);
    });
    setInterval(refreshProcessStatus, 2500);
  </script>
  <div id="dbg-lightbox" class="dbg-lightbox" onclick="if(event.target===this)closeDebugLightbox()">
    <div class="dbg-lightbox-inner">
      <div class="row-between" style="width:100%;">
        <span id="dbg-lightbox-cap" class="mono" style="color:#f8fafc;font-size:13px;"></span>
        <button type="button" class="btn btn-sm" onclick="closeDebugLightbox()">Kapat (ESC)</button>
      </div>
      <img id="dbg-lightbox-img" src="" alt="" />
    </div>
  </div>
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

    if (reqUrl.pathname === '/api/debug/traces' && req.method === 'GET') {
      const data = readLauncherDebugTraces();
      sendJson(res, 200, { ok: true, count: data.traces.length, maxTraces: data.maxTraces, updatedAt: data.updatedAt, traces: data.traces });
      return;
    }

    if (reqUrl.pathname === '/api/debug/pass2-metrics' && req.method === 'GET') {
      const data = readLauncherPass2Traces();
      sendJson(res, 200, { ok: true, count: data.traces.length, maxTraces: data.maxTraces, updatedAt: data.updatedAt, latest: data.traces[0] || null, traces: data.traces });
      return;
    }

    if (reqUrl.pathname === '/api/debug/pass2-clear' && req.method === 'POST') {
      clearLauncherPass2Traces();
      sendJson(res, 200, { ok: true, count: 0 });
      return;
    }

    if (reqUrl.pathname.startsWith('/api/debug/image/') && req.method === 'GET') {
      const rawName = decodeURIComponent(reqUrl.pathname.slice('/api/debug/image/'.length));
      const safeFile = path.basename(rawName);
      if (!safeFile || !safeFile.endsWith('.png')) {
        sendJson(res, 400, { error: 'Geçersiz dosya adı' });
        return;
      }
      const dbgPath = path.join(SIDECAR_DEBUG_DIR, safeFile);
      const refPath = path.join(SIDECAR_REFS_DIR, safeFile);
      const fullPath = fs.existsSync(dbgPath) ? dbgPath : fs.existsSync(refPath) ? refPath : '';
      if (!fullPath) {
        sendJson(res, 404, { error: 'Önizleme bulunamadı' });
        return;
      }
      const buf = fs.readFileSync(fullPath);
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store',
        'Content-Length': String(buf.length),
      });
      res.end(buf);
      return;
    }

    if (reqUrl.pathname === '/api/debug/clear' && req.method === 'POST') {
      clearLauncherDebugTraces();
      sendJson(res, 200, { ok: true, count: 0 });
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
      sendJson(res, 200, { services: await getServicesOverview(), networkInfo: await getNetworkInfoWithTailscaleCli() });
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

    if (reqUrl.pathname === '/api/fix/remote-access' && req.method === 'POST') {
      const cfg = readLauncherConfig();
      const result = await fixRemoteAccessAll(cfg);
      sendJson(res, 200, result);
      return;
    }

    if (reqUrl.pathname === '/api/comfy-accel/inspect' && req.method === 'GET') {
      const cfg = readLauncherConfig();
      sendJson(res, 200, await inspectComfyAccelerationEnv(cfg));
      return;
    }

    if (reqUrl.pathname === '/api/comfy-accel/optimize-bat' && req.method === 'POST') {
      const cfg = readLauncherConfig();
      sendJson(res, 200, await optimizeComfyLaunchScript(cfg));
      return;
    }

    if (reqUrl.pathname === '/api/comfy-accel/install-kjnodes' && req.method === 'POST') {
      const cfg = readLauncherConfig();
      sendJson(res, 200, await installComfyKjNodes(cfg));
      return;
    }

    if (reqUrl.pathname === '/api/fix/sync-comfy-model' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const cfg = readLauncherConfig();
      const allowed = ['unetName', 'clipName', 'vaeName', 'refLoraName'];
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
