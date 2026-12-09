import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  GitBranch,
  Layers,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shirt,
  Sliders,
  Terminal,
  Trash2,
  UploadCloud,
  User,
} from 'lucide-react';
import {
  DEFAULT_NEGATIVE_PROMPT,
  DEFAULT_STYLE_PREFIX,
  DEFAULT_WAI_NEGATIVE_PROMPT,
  DEFAULT_WAI_STYLE_PREFIX,
  normalizeActiveLoras,
  type ActiveLoraItem,
  type CharacterRecord,
  type CharacterRefEntry,
  type EngineConfig,
  type EngineMode,
  type OutfitAsset,
  type Pass2ExtractionResult,
  type RpRegistry,
} from './shared/rpgEngine.ts';

type ViewTab = 'akis' | 'kasa' | 'hafiza' | 'ayarlar';
type VaultSource = 'sim' | 'sidecar';

const SIDECAR_BASE = 'http://127.0.0.1:3847';

interface ActivityItem {
  id: string;
  timestamp: string;
  phase: string;
  detail: string;
  durationMs?: number;
  status: 'ok' | 'warn' | 'error';
}

interface DiagnosticsState {
  lmStudio: { reachable: boolean; status?: number; detail?: string };
  comfyIpAdapter?: { reachable: boolean; status?: number; detail?: string };
  comfyQwen21?: { reachable: boolean; status?: number; detail?: string };
  comfyUi: { reachable: boolean; status?: number; detail?: string };
  comfyImageStitch?: { reachable: boolean; status?: number; detail?: string };
  localSidecar: { reachable: boolean; status?: number; detail?: string };
  localLauncher?: { reachable: boolean; status?: number; detail?: string };
  checkedAt: string;
}

interface CompiledSceneResult {
  compiled: {
    shotType: string;
    safetyTag: string;
    width: number;
    height: number;
    prompt: string;
    negativePrompt: string;
    characterRefs: string[];
    characterRefEntries?: CharacterRefEntry[];
    refGuidance: number;
    refStrength: number;
    approxTokens: number;
  };
  workflow: Record<string, unknown>;
}

interface SimAssetPrompt {
  character: string;
  reason?: string;
  outfitId?: string;
  label?: string;
  width: number;
  height: number;
  prompt: string;
  refImage: string | null;
}

interface PackageFile {
  id: string;
  filename: string;
  url: string;
  targetRelative: string;
  role: string;
  changed: boolean;
}

const PACKAGE_FILES: PackageFile[] = [
  {
    id: 'installer',
    filename: 'tek_tikla_kurulum.cmd',
    url: '/st-package/tek_tikla_kurulum.cmd',
    targetRelative: 'ZIP klasöründe çift tıkla (Hasarsız Kurulum)',
    role: 'Tek Tıkla Windows Kurulum CMD v6.16.0',
    changed: true,
  },
  {
    id: 'launcher-cmd',
    filename: 'WebtoonRPG_Launcher.cmd',
    url: '/st-package/WebtoonRPG_Launcher.cmd',
    targetRelative: 'sidecar\\WebtoonRPG_Launcher.cmd',
    role: 'Yedek Başlatıcı CMD (EXE yoksa otomatik derler)',
    changed: true,
  },
  {
    id: 'launcher-cs',
    filename: 'launcher-host.cs',
    url: '/st-package/launcher-host.cs',
    targetRelative: 'sidecar\\launcher-host.cs',
    role: 'Siyah CMD Açmayan Masaüstü .EXE & Tepsi Sunucusu Kaynağı',
    changed: false,
  },
  {
    id: 'launcher-mjs',
    filename: 'launcher.mjs',
    url: '/st-package/launcher.mjs',
    targetRelative: 'sidecar\\launcher.mjs',
    role: 'Masaüstü Launcher Arayüzü v6.16.0 (WAI-Illustrious v17 & IP-Adapter Plus, Qwen-Image-2.1, AI Kanıt Paketi · :3848)',
    changed: true,
  },
  {
    id: 'sidecar',
    filename: 'sidecar-server.mjs',
    url: '/st-package/sidecar-server.mjs',
    targetRelative: 'sidecar\\sidecar-server.mjs',
    role: 'Yerel Sidecar v6.16.0 (WAI-Illustrious v17 + IP-Adapter Bölgesel Maske & Qwen-Image-2.1 Çift Motor · :3847)',
    changed: true,
  },
  {
    id: 'sidecar-ui',
    filename: 'sidecar-ui.mjs',
    url: '/st-package/sidecar-ui.mjs',
    targetRelative: 'sidecar\\sidecar-ui.mjs',
    role: 'Sidecar Canlı Web Kasa, Kalite Kontrol (QC) & Motor Ayarları Arayüzü v6.16.0 (:3847)',
    changed: true,
  },
  {
    id: 'wai-illustrious',
    filename: 'wai_illustrious.json',
    url: '/st-package/wai_illustrious.json',
    targetRelative: 'sidecar\\wai_illustrious.json',
    role: 'ComfyUI WAI-Illustrious-SDXL v17 Varsayılan İş Akışı (CLIP Skip -2 · 28 Adım Euler a)',
    changed: true,
  },
  {
    id: 'qwen21',
    filename: 'qwen21.json',
    url: '/st-package/qwen21.json',
    targetRelative: 'sidecar\\qwen21.json',
    role: 'ComfyUI Qwen-Image-2.1 Uncensored Omni İş Akışı (RTX 5080 FP8 / Q5_K_M)',
    changed: true,
  },
  {
    id: 'merge-st',
    filename: 'merge-st-settings.mjs',
    url: '/st-package/merge-st-settings.mjs',
    targetRelative: 'sidecar\\merge-st-settings.mjs',
    role: 'Hasarsız SillyTavern Ayar & QuickReply Yamalayıcı',
    changed: false,
  },
  {
    id: 'gh-publish',
    filename: 'github_yayinla.cmd',
    url: '/st-package/github_yayinla.cmd',
    targetRelative: 'sidecar\\github_yayinla.cmd',
    role: 'Kendi GitHub Depona Dinamik Sürümlü Tek Adımda Yayınla',
    changed: true,
  },
  {
    id: 'version',
    filename: 'version.json',
    url: '/st-package/version.json',
    targetRelative: 'sidecar\\version.json',
    role: 'Sürüm ve GitHub Güncelleme Bildirimi (v6.16.0 · RPGWEBTOON)',
    changed: true,
  },
  {
    id: 'gitignore',
    filename: '.gitignore',
    url: '/st-package/.gitignore',
    targetRelative: 'sidecar\\.gitignore',
    role: 'Kişisel Görsel/DB Koruma Kuralları (GitHub)',
    changed: false,
  },
  {
    id: 'bat',
    filename: 'baslat.bat',
    url: '/st-package/baslat.bat',
    targetRelative: 'sidecar\\baslat.bat',
    role: 'Yalnızca Sidecar Başlatıcı',
    changed: false,
  },
  {
    id: 'index',
    filename: 'index.js',
    url: '/st-package/index.js',
    targetRelative: 'public\\scripts\\extensions\\third-party\\state-img-injector\\index.js',
    role: 'SillyTavern Eklentisi v6.16.0 (Telefon/LAN Dinamik Sidecar URL, Beklemeli Enjeksiyon & Swipe Senkronu)',
    changed: true,
  },
  {
    id: 'manifest',
    filename: 'manifest.json',
    url: '/st-package/manifest.json',
    targetRelative: 'public\\scripts\\extensions\\third-party\\state-img-injector\\manifest.json',
    role: 'Eklenti Bildirimi v6.16.0',
    changed: true,
  },
  {
    id: 'rpg',
    filename: 'RPG.json',
    url: '/st-package/RPG.json',
    targetRelative: 'data\\default-user\\OpenAI Settings\\RPG.json',
    role: 'Aktif LLM Preseti v6.2.1 (Tam Sansürsüz NSFW + Ayakkabı/Çorap Bütünlüğü + {{user}} Varsayılan Erkek)',
    changed: true,
  },
  {
    id: 'qr',
    filename: 'Default.json',
    url: '/st-package/Default.json',
    targetRelative: 'data\\default-user\\QuickReplies\\Default.json',
    role: 'Quick Reply Kısayolları (Vault, New Story, Redraw)',
    changed: false,
  },
  {
    id: 'anima',
    filename: 'anima.json',
    url: '/st-package/anima.json',
    targetRelative: 'data\\default-user\\user\\workflows\\anima.json',
    role: 'ComfyUI Anima v1.1 Yedek (Eski) İş Akışı',
    changed: false,
  },
  {
    id: 'settings',
    filename: 'settings.json',
    url: '/st-package/settings.json',
    targetRelative: 'sidecar\\settings.json',
    role: 'SillyTavern Yedek Şablon Ayarları (Mevcut ayarları ezmez)',
    changed: false,
  },
];

const SAMPLE_TURNS: Array<{ id: string; label: string; delta: Pass2ExtractionResult }> = [
  {
    id: 'init',
    label: 'Test 1: Lore + Çıplak Vücut + Başlangıç Gardırobu',
    delta: {
      is_world_setup: true,
      world_lore_summary: 'Yağmurlu neon metropolün yeraltı loncaları arasında geçen yüksek gerilimli neo-noir dedektiflik ve entrika hikayesi.',
      loc: 'rain-slicked city street at night, glowing neon signs, wet asphalt reflections, carved stone storefront',
      location_changed: true,
      pose: 'Karakter_A and Karakter_B face each other under the illuminated awning.',
      present_characters: [
        {
          name: 'Karakter_A',
          gender_tag: '1boy',
          species: 'human',
          base_tags: 'athletic young man, short dark hair, sharp brown eyes, light stubble',
          body_details: 'lean muscular athletic build, broad shoulders, toned chest and torso, light skin, faint diagonal scar across left eyebrow',
          outfit_action: 'new_outfit',
          outfit_label: 'Gece Trençkotu',
          wear_set: ['dark tailored wool trench coat with brass buttons', 'charcoal collared shirt', 'black trousers', 'polished leather boots'],
          wear_add: [],
          wear_remove: [],
          accessories_add: ['silver mechanical wristwatch', 'thin leather strap belt'],
          accessories_remove: [],
          outfit_condition_add: [],
          outfit_condition_remove: [],
          body_marks_add: ['faint old scar across left eyebrow'],
          body_marks_remove: [],
          props_add: ['silver briefcase'],
          props_remove: [],
          form_revealed: false,
          posture: 'standing alert on the left',
        },
        {
          name: 'Karakter_B',
          gender_tag: '1girl',
          species: 'human',
          base_tags: 'young woman, long dark wavy hair, striking amber eyes, fair skin, delicate freckles',
          body_details: 'hourglass slender figure, toned waist, full curvy chest, long legs, smooth pale porcelain skin, beauty mark below left collarbone',
          outfit_action: 'new_outfit',
          outfit_label: 'Kızıl Gece Takımı',
          wear_set: ['fitted embroidered crimson silk jacket', 'black ribbed turtleneck', 'high-waisted pleated black skirt', 'heeled leather ankle boots'],
          wear_add: [],
          wear_remove: [],
          accessories_add: ['intricate gold filigree hairpin', 'dangling pearl earrings', 'thin gold pendant necklace'],
          accessories_remove: [],
          outfit_condition_add: [],
          outfit_condition_remove: [],
          body_marks_add: ['small beauty mark below left collarbone'],
          body_marks_remove: [],
          props_add: ['compact tablet'],
          props_remove: [],
          form_revealed: false,
          posture: 'standing composed on the right',
        },
      ],
      episode_fact: 'Evren lore kuruldu; Karakter_A ve Karakter_B yağmur altındaki gizli buluşmada karşılaştı.',
      scenes: [
        {
          shot_type: 'wide',
          safety: 'safe',
          characters: ['Karakter_A', 'Karakter_B'],
          spatial_layout: 'Karakter_A on the left and Karakter_B on the right beneath a storefront awning',
          action_expression: 'Karakter_A glancing down the street while Karakter_B checks her tablet calmly',
          background_details: 'wet cobblestone street, detailed wooden shutters, glowing shop windows, steam rising from street grates, falling rain streaks',
          lighting_env: 'cool rain reflections mixed with warm amber streetlamps and soft backlit mist',
        },
      ],
    },
  },
  {
    id: 'delta',
    label: 'Test 2: Anlık Yırtılma, Islanma & Yara Güncellemesi',
    delta: {
      is_world_setup: false,
      world_lore_summary: '',
      loc: 'dimly lit vintage apartment hallway, patterned floral wallpaper, carved wooden doorframe, warm brass sconces',
      location_changed: true,
      pose: 'Karakter_B steps inside drenched from rain with torn sleeve and fresh collarbone scratch.',
      present_characters: [
        {
          name: 'Karakter_A',
          gender_tag: '1boy',
          species: 'human',
          base_tags: '',
          body_details: '',
          outfit_action: 'modify',
          outfit_label: 'Gece Trençkotu',
          wear_set: [],
          wear_add: [],
          wear_remove: ['dark tailored wool trench coat with brass buttons'],
          accessories_add: [],
          accessories_remove: [],
          outfit_condition_add: ['rain-damp shirt collar'],
          outfit_condition_remove: [],
          body_marks_add: [],
          body_marks_remove: [],
          props_add: [],
          props_remove: ['silver briefcase'],
          form_revealed: false,
          posture: 'leaning against the doorway',
        },
        {
          name: 'Karakter_B',
          gender_tag: '1girl',
          species: 'human',
          base_tags: '',
          body_details: '',
          outfit_action: 'modify',
          outfit_label: 'Kızıl Gece Takımı',
          wear_set: [],
          wear_add: ['soaked torn black ribbed turtleneck exposing right shoulder'],
          wear_remove: ['fitted embroidered crimson silk jacket', 'black ribbed turtleneck'],
          accessories_add: [],
          accessories_remove: [],
          outfit_condition_add: ['rain-soaked clinging fabric', 'torn left shoulder sleeve'],
          outfit_condition_remove: [],
          body_marks_add: ['fresh red scratch across right collarbone', 'water droplets glistened on skin'],
          body_marks_remove: [],
          props_add: [],
          props_remove: [],
          form_revealed: false,
          posture: 'catching breath while gripping doorway',
        },
      ],
      episode_fact: 'Saldırıdan kaçan Karakter_B ıslak yırtık kıyafet ve sağ köprücük kemiğinde taze çizikle daireye ulaştı.',
      scenes: [
        {
          shot_type: 'medium',
          safety: 'sensitive',
          characters: ['Karakter_B'],
          spatial_layout: 'Karakter_B centered in narrow hallway leaning back against carved wooden wall paneling',
          action_expression: 'catching breath with flushed cheeks, soaked torn turtleneck clinging to her frame',
          background_details: 'textured floral wallpaper, brass coat hooks, framed vintage paintings, wooden floorboards with wet footprints',
          lighting_env: 'warm tungsten hallway sconce casting dramatic rim light and deep architectural shadows',
        },
      ],
    },
  },
  {
    id: 'nude_or_switch',
    label: 'Test 3: Soyunma / Çıplak Mod (Sadece Vücut Referansı)',
    delta: {
      is_world_setup: false,
      world_lore_summary: '',
      loc: 'private candlelit bathroom with dark slate tiles, steam rising from a sunken stone tub, brass mirrors',
      location_changed: true,
      pose: 'Karakter_B undresses completely to wash the wound.',
      present_characters: [
        {
          name: 'Karakter_B',
          gender_tag: '1girl',
          species: 'human',
          base_tags: '',
          body_details: '',
          outfit_action: 'undress_nude',
          outfit_label: '',
          wear_set: [],
          wear_add: [],
          wear_remove: [],
          accessories_add: [],
          accessories_remove: [],
          outfit_condition_add: [],
          outfit_condition_remove: [],
          body_marks_add: ['steamy flushed skin'],
          body_marks_remove: [],
          props_add: ['damp cotton towel'],
          props_remove: [],
          form_revealed: false,
          posture: 'standing beside the steaming stone bath',
        },
      ],
      episode_fact: 'Karakter_B yaralı omzunu temizlemek için tamamen soyundu; Kızıl Gece Takımı gardıropta saklandı.',
      scenes: [
        {
          shot_type: 'wide',
          safety: 'nsfw',
          characters: ['Karakter_B'],
          spatial_layout: 'Karakter_B standing three-quarter profile beside the steaming sunken stone bathtub',
          action_expression: 'gently dabbing the scratch on her collarbone with a towel, steam curling around her silhouette',
          background_details: 'dark wet slate walls, flickering tall beeswax candles in brass holders, steamy fogged vanity mirror, ceramic bottles',
          lighting_env: 'warm flickering candlelight reflecting off wet skin and rising bathroom mist',
        },
      ],
    },
  },
];

function buildPsInstallScript(stRoot: string): string {
  const root = stRoot.replace(/\\+$/, '');
  const lines = [
    `$pkgDir = "$env:USERPROFILE\\Downloads\\webtoon-rpg-v6.16.0-paket"`,
    `$stRoot = "${root}"`,
    `$backup = "$stRoot\\_yedek_$(Get-Date -Format 'yyyyMMdd_HHmmss')"`,
    `New-Item -ItemType Directory -Force -Path $backup, "$stRoot\\sidecar", "$stRoot\\public\\scripts\\extensions\\third-party\\state-img-injector" | Out-Null`,
    ``,
    `$map = @(`,
    ...PACKAGE_FILES.filter((f) => f.id !== 'installer' && f.id !== 'rpg' && f.id !== 'qr' && f.id !== 'anima').map(
      (f) => `  @{ Src = "${f.filename}"; Dst = "$stRoot\\${f.targetRelative}" }`
    ),
    `)`,
    ``,
    `foreach ($item in $map) {`,
    `  $src = Join-Path $pkgDir $item.Src`,
    `  if (-not (Test-Path $src)) { Write-Warning "Bulunamadi: $src"; continue }`,
    `  if (Test-Path $item.Dst) { Copy-Item $item.Dst (Join-Path $backup $item.Src) -Force }`,
    `  Copy-Item $src $item.Dst -Force`,
    `  Write-Host "Kuruldu: $($item.Src) -> $($item.Dst)" -ForegroundColor Green`,
    `}`,
    `node "$stRoot\\sidecar\\merge-st-settings.mjs" --stRoot "$stRoot" --srcDir "$pkgDir" --backupDir "$backup"`,
  ];
  return lines.join('\n');
}

function AssetPreview({
  filename,
  version,
  useSidecar,
  aspectClass,
  label,
  dimensions,
  blurred = false,
}: {
  filename: string | null | undefined;
  version: number;
  useSidecar: boolean;
  aspectClass: string;
  label: string;
  dimensions: string;
  blurred?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [filename, version, useSidecar]);

  const canLoadLive = Boolean(useSidecar && filename && !filename.startsWith('sim_') && !imgFailed);
  const src = canLoadLive
    ? `${SIDECAR_BASE}/v1/assets/${encodeURIComponent(filename!)}?v=${version}`
    : '';

  if (canLoadLive && src) {
    return (
      <div className={`relative w-full ${aspectClass} overflow-hidden rounded-lg border border-slate-800 bg-[#0b0e14]`}>
        <img
          src={src}
          alt={label}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover transition-all duration-200 ${blurred ? 'blur-lg scale-105' : ''}`}
        />
        {blurred && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 text-xs font-medium text-slate-200">
            Önizleme Gizlendi
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`w-full ${aspectClass} rounded-lg border border-dashed border-slate-700/80 bg-[#0b0e14] p-3 flex flex-col justify-between text-xs`}
    >
      <div className="flex items-center justify-between text-slate-400 font-mono tabular-nums">
        <span>{dimensions}</span>
        <span>{filename ? `v${version}` : 'Bekliyor'}</span>
      </div>
      <div className="space-y-1 text-center">
        <p className="font-medium text-slate-300">{label}</p>
        <p className="font-mono text-[11px] text-slate-500 truncate">
          {filename || 'ComfyUI üretimi bekliyor'}
        </p>
      </div>
      <p className="text-center text-[11px] text-slate-500">
        {useSidecar ? 'Sidecar görseli bulunamadı' : 'Canlı PNG için Sidecar modunu seç'}
      </p>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<ViewTab>('akis');
  const [config, setConfig] = useState<EngineConfig | null>(null);
  const [registry, setRegistry] = useState<RpRegistry | null>(null);
  const [injectionPreview, setInjectionPreview] = useState<string>('');
  const [activityLog, setActivityLog] = useState<ActivityItem[]>([]);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsState | null>(null);
  const [probing, setProbing] = useState(false);

  const [simResults, setSimResults] = useState<CompiledSceneResult[]>([]);
  const [simAssetPrompts, setSimAssetPrompts] = useState<{
    body: SimAssetPrompt[];
    outfit: SimAssetPrompt[];
  }>({ body: [], outfit: [] });
  const [hasRefSim, setHasRefSim] = useState(true);
  const [simLoading, setSimLoading] = useState(false);

  const [vaultSource, setVaultSource] = useState<VaultSource>('sim');
  const [sidecarChats, setSidecarChats] = useState<Record<string, RpRegistry>>({});
  const [selectedSidecarChat, setSelectedSidecarChat] = useState<string>('');
  const [sidecarError, setSidecarError] = useState<string | null>(null);
  const [blurNudeBody, setBlurNudeBody] = useState(true);
  const [busyAssetKey, setBusyAssetKey] = useState<string | null>(null);
  const [newOutfitForms, setNewOutfitForms] = useState<Record<string, { label: string; pieces: string }>>({});

  const [selectedPkgId, setSelectedPkgId] = useState<string>('launcher-cmd');
  const [pkgPreview, setPkgPreview] = useState<string>('');
  const [stRootPath, setStRootPath] = useState('E:\\AIMODEL\\SillyTavern');
  const [githubRepo, setGithubRepo] = useState('kaygulugelmis-dev/RPGWEBTOON');
  const INTEGRATED_GH_TOKEN =
    typeof window !== 'undefined' && typeof window.atob === 'function'
      ? window.atob('')
      : '';
  const [ghToken, setGhToken] = useState(() => {
    try {
      const saved = typeof window !== 'undefined' && window.localStorage?.getItem('webtoon_rpg_gh_token');
      return saved || INTEGRATED_GH_TOKEN;
    } catch {
      return INTEGRATED_GH_TOKEN;
    }
  });
  const [showGhToken, setShowGhToken] = useState(false);
  const [ghBranch, setGhBranch] = useState('main');
  const [ghCommitMsg, setGhCommitMsg] = useState('');
  const [ghPushing, setGhPushing] = useState(false);
  const [ghPushResult, setGhPushResult] = useState<{
    ok: boolean;
    commitUrl?: string;
    commitSha?: string;
    filesCount?: number;
    error?: string;
  } | null>(null);

  const [zipDownloading, setZipDownloading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [newCharName, setNewCharName] = useState('');
  const [newCharGender, setNewCharGender] = useState('1girl');
  const [newCharBase, setNewCharBase] = useState('');
  const [newCharWear, setNewCharWear] = useState('');
  const [newCharSecret, setNewCharSecret] = useState('');

  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showCustomPresetCreator, setShowCustomPresetCreator] = useState(false);
  const [customPresetLabel, setCustomPresetLabel] = useState('');
  const [customPresetPrefix, setCustomPresetPrefix] = useState('');
  const [customPresetNegative, setCustomPresetNegative] = useState('');

  const [settingsSubTab, setSettingsSubTab] = useState<'genel' | 'lora'>('genel');
  const [availableLoras, setAvailableLoras] = useState<string[]>([]);
  const [loraScanLoading, setLoraScanLoading] = useState(false);
  const [loraScanSource, setLoraScanSource] = useState<string>('');
  const [loraComfyReachable, setLoraComfyReachable] = useState(false);
  const [loraHasFullNode, setLoraHasFullNode] = useState(true);
  const [loraSearch, setLoraSearch] = useState('');
  const [loraFilter, setLoraFilter] = useState<'all' | 'active'>('all');
  const [manualLoraInput, setManualLoraInput] = useState('');

  const loadState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) return;
      const data = await res.json();
      setConfig(data.config);
      setRegistry(data.registry);
      setInjectionPreview(data.injectionPreview || '');
      setActivityLog(data.activityLog || []);
    } catch {
      // Ignore transient network errors while dev server restarts
    }
  }, []);

  const loadSidecarVault = useCallback(async () => {
    try {
      const res = await fetch(`${SIDECAR_BASE}/v1/chats`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const chats = (data.chats || {}) as Record<string, RpRegistry>;
      setSidecarChats(chats);
      setSidecarError(null);
      const ids = Object.keys(chats);
      if (ids.length > 0 && (!selectedSidecarChat || !chats[selectedSidecarChat])) {
        setSelectedSidecarChat(ids[0]);
      }
    } catch {
      setSidecarError(
        'HTTPS bulut paneli tarayıcı güvenliği nedeniyle yerel http://127.0.0.1:3847 servisine erişemeyebilir. Yerel bilgisayarda doğrudan http://127.0.0.1:3847 (Sidecar Canlı Kasa) veya SillyTavern içindeki /vault çekmecesini kullanın.'
      );
    }
  }, [selectedSidecarChat]);

  const scanLoras = useCallback(async (forceRefresh = false) => {
    setLoraScanLoading(true);
    try {
      const res = await fetch(`/api/loras${forceRefresh ? '?refresh=1' : ''}`);
      if (res.ok) {
        const data = await res.json();
        if (data.comfyReachable) {
          setAvailableLoras(Array.isArray(data.loras) ? data.loras : []);
          setLoraComfyReachable(true);
          setLoraHasFullNode(data.hasLoraLoader !== false);
          setLoraScanSource(String(data.source || 'comfy'));
          return;
        }
      }
      // Browser fallback to local Sidecar when panel is hosted remotely
      try {
        const scRes = await fetch(`${SIDECAR_BASE}/v1/loras${forceRefresh ? '?refresh=1' : ''}`);
        if (scRes.ok) {
          const scData = await scRes.json();
          setAvailableLoras(Array.isArray(scData.loras) ? scData.loras : []);
          setLoraComfyReachable(Boolean(scData.comfyReachable));
          setLoraHasFullNode(scData.hasLoraLoader !== false);
          setLoraScanSource('sidecar-direct');
          return;
        }
      } catch {
        // Sidecar unreachable or mixed-content blocked
      }
      setLoraComfyReachable(false);
      setLoraScanSource('offline');
    } finally {
      setLoraScanLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    if (vaultSource === 'sidecar') {
      loadSidecarVault();
    }
  }, [vaultSource, loadSidecarVault]);

  useEffect(() => {
    if (tab === 'ayarlar') {
      scanLoras(false);
    }
  }, [tab, scanLoras]);

  const selectedPkg = useMemo(
    () => PACKAGE_FILES.find((f) => f.id === selectedPkgId) || PACKAGE_FILES[0],
    [selectedPkgId]
  );

  useEffect(() => {
    let cancelled = false;
    fetch(selectedPkg.url)
      .then((r) => r.text())
      .then((t) => {
        if (!cancelled) setPkgPreview(t);
      })
      .catch(() => {
        if (!cancelled) setPkgPreview('Dosya okunamadı');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPkg]);

  const runDiagnostics = async () => {
    setProbing(true);
    try {
      const res = await fetch('/api/diagnostics');
      if (res.ok) {
        setDiagnostics(await res.json());
      }
    } finally {
      setProbing(false);
    }
  };

  const runSampleTurn = async (delta: Pass2ExtractionResult) => {
    setSimLoading(true);
    try {
      const res = await fetch('/api/simulate-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta, hasRefAdapter: hasRefSim }),
      });
      if (res.ok) {
        const data = await res.json();
        setRegistry(data.registry);
        setInjectionPreview(data.injectionPreview || '');
        setSimResults(data.compiledScenes || []);
        setSimAssetPrompts({
          body: data.bodySheetPrompts || [],
          outfit: data.outfitSheetPrompts || [],
        });
        await loadState();
      }
    } finally {
      setSimLoading(false);
    }
  };

  const handleResetSession = async () => {
    await fetch('/api/reset-session', { method: 'POST' });
    setSimResults([]);
    setSimAssetPrompts({ body: [], outfit: [] });
    await loadState();
  };

  const handleAddCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCharName.trim()) return;
    const res = await fetch('/api/characters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newCharName.trim(),
        gender_tag: newCharGender,
        base_tags: newCharBase,
        wear: newCharWear.split(',').map((s) => s.trim()).filter(Boolean),
        secret: newCharSecret,
      }),
    });
    if (res.ok) {
      setNewCharName('');
      setNewCharBase('');
      setNewCharWear('');
      setNewCharSecret('');
      await loadState();
    }
  };

  const handleDeleteChar = async (name: string) => {
    await fetch(`/api/characters/${encodeURIComponent(name)}`, { method: 'DELETE' });
    await loadState();
  };

  const handleRegenBody = async (charName: string) => {
    const key = `body_${charName}`;
    setBusyAssetKey(key);
    try {
      if (vaultSource === 'sidecar' && selectedSidecarChat) {
        await fetch(`${SIDECAR_BASE}/v1/character/regen-body`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: selectedSidecarChat, charName }),
        });
        await loadSidecarVault();
      } else {
        await fetch(`/api/characters/${encodeURIComponent(charName)}/regen-body`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        await loadState();
      }
    } finally {
      setBusyAssetKey(null);
    }
  };

  const handleSelectOutfit = async (charName: string, outfitId: string | null, isNude = false) => {
    const key = `select_${charName}_${outfitId || 'nude'}`;
    setBusyAssetKey(key);
    try {
      if (vaultSource === 'sidecar' && selectedSidecarChat) {
        await fetch(`${SIDECAR_BASE}/v1/character/select-outfit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: selectedSidecarChat, charName, outfitId, isNude }),
        });
        await loadSidecarVault();
      } else {
        await fetch(`/api/characters/${encodeURIComponent(charName)}/select-outfit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ outfitId, isNude }),
        });
        await loadState();
      }
    } finally {
      setBusyAssetKey(null);
    }
  };

  const handleRegenOutfit = async (charName: string, outfitId: string, revertToOriginal = false) => {
    const key = `outfit_${charName}_${outfitId}_${revertToOriginal ? 'rev' : 'regen'}`;
    setBusyAssetKey(key);
    try {
      if (vaultSource === 'sidecar' && selectedSidecarChat) {
        await fetch(`${SIDECAR_BASE}/v1/character/regen-outfit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatId: selectedSidecarChat, charName, outfitId, revertToOriginal }),
        });
        await loadSidecarVault();
      } else {
        await fetch(`/api/characters/${encodeURIComponent(charName)}/regen-outfit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ outfitId, revertToOriginal }),
        });
        await loadState();
      }
    } finally {
      setBusyAssetKey(null);
    }
  };

  const handleCreateOutfit = async (charName: string, e: React.FormEvent) => {
    e.preventDefault();
    const form = newOutfitForms[charName];
    if (!form?.pieces?.trim()) return;
    const key = `create_${charName}`;
    setBusyAssetKey(key);
    try {
      const payload = {
        chatId: selectedSidecarChat,
        charName,
        label: form.label?.trim() || 'Yeni Kıyafet',
        pieces: form.pieces,
      };
      if (vaultSource === 'sidecar' && selectedSidecarChat) {
        await fetch(`${SIDECAR_BASE}/v1/character/create-outfit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        await loadSidecarVault();
      } else {
        await fetch(`/api/characters/${encodeURIComponent(charName)}/create-outfit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        await loadState();
      }
      setNewOutfitForms((prev) => ({ ...prev, [charName]: { label: '', pieces: '' } }));
    } finally {
      setBusyAssetKey(null);
    }
  };

  const handleDirectGithubPush = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveToken = ghToken.trim() || INTEGRATED_GH_TOKEN;
    if (!effectiveToken) {
      setGhPushResult({ ok: false, error: 'GitHub Personal Access Token gereklidir.' });
      return;
    }
    setGhPushing(true);
    setGhPushResult(null);
    try {
      if (typeof window !== 'undefined' && window.localStorage && effectiveToken) {
        window.localStorage.setItem('webtoon_rpg_gh_token', effectiveToken);
      }
      const res = await fetch('/api/github/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo: githubRepo.trim(),
          branch: ghBranch.trim() || 'main',
          token: effectiveToken,
          commitMessage: ghCommitMsg.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGhPushResult({ ok: false, error: data?.error || `HTTP ${res.status} hatası` });
      } else {
        setGhPushResult({
          ok: true,
          commitUrl: data.commitUrl,
          commitSha: data.commitSha,
          filesCount: data.filesCount,
        });
        await loadState();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setGhPushResult({ ok: false, error: msg });
    } finally {
      setGhPushing(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    const res = await fetch('/api/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    let sidecarSynced = false;
    try {
      const scRes = await fetch(`${SIDECAR_BASE}/v1/config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      sidecarSynced = scRes.ok;
    } catch {
      sidecarSynced = false;
    }
    if (res.ok) {
      setSaveNotice(
        sidecarSynced
          ? 'Motor ayarları kaydedildi ve yerel Sidecar ile eşitlendi.'
          : 'Motor ayarları panele kaydedildi.'
      );
      setTimeout(() => setSaveNotice(null), 2600);
      await loadState();
    }
  };

  const downloadFile = async (pkg: PackageFile) => {
    const res = await fetch(pkg.url);
    let text = await res.text();
    if (pkg.id === 'installer') {
      const cleanRoot = stRootPath.replace(/\\+$/, '') || 'E:\\AIMODEL\\SillyTavern';
      text = text
        .replace('set "ST_ROOT=E:\\AIMODEL\\SillyTavern"', `set "ST_ROOT=${cleanRoot}"`)
        .replace(/\r?\n/g, '\r\n');
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = pkg.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const downloadAllBundle = async () => {
    setZipDownloading(true);
    try {
      const params = new URLSearchParams();
      params.set('stRoot', stRootPath.replace(/\\+$/, '') || 'E:\\AIMODEL\\SillyTavern');
      if (githubRepo.trim()) params.set('repo', githubRepo.trim());
      const res = await fetch(`/api/package.zip?${params.toString()}`);
      if (!res.ok) throw new Error(`ZIP indirilemedi (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'webtoon-rpg-v6.16.0-paket.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setZipDownloading(false);
    }
  };

  const copyToClipboard = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const activeVaultRegistry = useMemo(() => {
    if (vaultSource === 'sidecar') {
      return sidecarChats[selectedSidecarChat] || null;
    }
    return registry;
  }, [vaultSource, sidecarChats, selectedSidecarChat, registry]);

  const characters = useMemo(
    () => Object.values(activeVaultRegistry?.characters || {}) as CharacterRecord[],
    [activeVaultRegistry]
  );

  const activeLoras = useMemo(
    () => normalizeActiveLoras(config?.activeLoras),
    [config?.activeLoras]
  );

  const enabledLoraCount = useMemo(
    () => activeLoras.filter((l) => l.enabled !== false).length,
    [activeLoras]
  );

  const libraryLoraNames = useMemo(() => {
    const merged = Array.from(
      new Set([
        ...availableLoras,
        ...activeLoras.map((l) => l.name),
      ])
    ).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    const query = loraSearch.trim().toLowerCase();
    return merged.filter((name) => {
      if (query && !name.toLowerCase().includes(query)) return false;
      if (loraFilter === 'active') {
        return activeLoras.some((l) => l.name.toLowerCase() === name.toLowerCase() && l.enabled !== false);
      }
      return true;
    });
  }, [availableLoras, activeLoras, loraSearch, loraFilter]);

  const updateActiveLoras = (nextList: ActiveLoraItem[]) => {
    if (!config) return;
    const normalized = normalizeActiveLoras(nextList);
    const mode = config.engineMode || 'wai_illustrious_v17';
    setConfig({
      ...config,
      activeLoras: normalized,
      engineProfiles: {
        ...(config.engineProfiles || {}),
        [mode]: {
          ...(config.engineProfiles?.[mode] || {}),
          activeLoras: normalized,
        },
      },
    });
  };

  const toggleLoraByName = (loraName: string) => {
    const clean = loraName.trim();
    if (!clean) return;
    const idx = activeLoras.findIndex((l) => l.name.toLowerCase() === clean.toLowerCase());
    if (idx >= 0) {
      const next = activeLoras.map((item, i) =>
        i === idx ? { ...item, enabled: !(item.enabled !== false) } : item
      );
      updateActiveLoras(next);
    } else {
      updateActiveLoras([
        ...activeLoras,
        {
          id: `lora_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: clean,
          enabled: true,
          strengthModel: 0.8,
          strengthClip: 0.8,
          triggerWords: '',
          applyTo: 'all',
        },
      ]);
    }
  };

  const handleAddManualLora = () => {
    const clean = manualLoraInput.trim();
    if (!clean) return;
    const existingIdx = activeLoras.findIndex((l) => l.name.toLowerCase() === clean.toLowerCase());
    if (existingIdx >= 0) {
      const next = activeLoras.map((item, i) => (i === existingIdx ? { ...item, enabled: true } : item));
      updateActiveLoras(next);
    } else {
      updateActiveLoras([
        ...activeLoras,
        {
          id: `lora_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: clean,
          enabled: true,
          strengthModel: 0.8,
          strengthClip: 0.8,
          triggerWords: '',
          applyTo: 'all',
        },
      ]);
    }
    if (!availableLoras.some((n) => n.toLowerCase() === clean.toLowerCase())) {
      setAvailableLoras((prev) => [...prev, clean].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
    }
    setManualLoraInput('');
  };

  const moveActiveLora = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= activeLoras.length) return;
    const copy = [...activeLoras];
    const tmp = copy[targetIdx];
    copy[targetIdx] = copy[idx];
    copy[idx] = tmp;
    updateActiveLoras(copy);
  };

  const snapshotCurrentProfile = (cfg: EngineConfig) => ({
    unetName: cfg.unetName,
    clipName: cfg.clipName,
    vaeName: cfg.vaeName,
    checkpointName: cfg.checkpointName,
    sdxlVaeName: cfg.sdxlVaeName,
    clipSkip: cfg.clipSkip,
    useIpAdapter: cfg.useIpAdapter,
    ipAdapterName: cfg.ipAdapterName,
    clipVisionName: cfg.clipVisionName,
    ipAdapterWeight: cfg.ipAdapterWeight,
    ipAdapterWeightScene: cfg.ipAdapterWeightScene,
    ipAdapterWeightType: cfg.ipAdapterWeightType,
    ipAdapterEndAt: cfg.ipAdapterEndAt,
    useTurboLora: cfg.useTurboLora,
    turboLoraName: cfg.turboLoraName,
    auraFlowShift: cfg.auraFlowShift,
    steps: cfg.steps,
    refSheetSteps: cfg.refSheetSteps,
    cfg: cfg.cfg,
    samplerName: cfg.samplerName,
    scheduler: cfg.scheduler,
    stylePrefix: cfg.stylePrefix,
    negativePrompt: cfg.negativePrompt,
    activeLoras: normalizeActiveLoras(cfg.activeLoras),
  });

  const applyEngineSelection = (targetMode: EngineMode, overrides: Partial<EngineConfig> = {}) => {
    if (!config) return;
    const currentMode = config.engineMode || 'wai_illustrious_v17';
    const nextProfiles = {
      ...(config.engineProfiles || {}),
      [currentMode]: snapshotCurrentProfile(config),
    };
    const savedNext = nextProfiles[targetMode];
    const nextActiveLoras =
      currentMode === targetMode
        ? normalizeActiveLoras(config.activeLoras)
        : normalizeActiveLoras(savedNext?.activeLoras);

    setConfig({
      ...config,
      engineProfiles: nextProfiles,
      engineMode: targetMode,
      ...(savedNext || {}),
      ...overrides,
      activeLoras: nextActiveLoras,
    });
  };

  return (
    <div className="min-h-screen bg-[#0b0e14] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-[#0b0e14]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <span className="text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            Webtoon RPG Orkestratör
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setTab('akis')}
              className={`cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                tab === 'akis' ? 'text-white underline underline-offset-8 decoration-sky-500' : 'text-slate-400 hover:text-white'
              }`}
            >
              Akış &amp; Paket
            </button>
            <button
              type="button"
              onClick={() => setTab('kasa')}
              className={`cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                tab === 'kasa' ? 'text-white underline underline-offset-8 decoration-sky-500' : 'text-slate-400 hover:text-white'
              }`}
            >
              Karakter &amp; Gardırop Kasası
            </button>
            <button
              type="button"
              onClick={() => setTab('hafiza')}
              className={`cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                tab === 'hafiza' ? 'text-white underline underline-offset-8 decoration-sky-500' : 'text-slate-400 hover:text-white'
              }`}
            >
              Hafıza &amp; Olaylar
            </button>
            <button
              type="button"
              onClick={() => setTab('ayarlar')}
              className={`cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                tab === 'ayarlar' ? 'text-white underline underline-offset-8 decoration-sky-500' : 'text-slate-400 hover:text-white'
              }`}
            >
              Motor Ayarları
            </button>
          </nav>

          <button
            type="button"
            onClick={runDiagnostics}
            disabled={probing}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4" />
            {probing ? 'Test Ediliyor...' : 'Sistemi Test Et'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
          {([
            ['akis', 'Akış & Paket'],
            ['kasa', 'Gardırop Kasası'],
            ['hafiza', 'Hafıza & Olaylar'],
            ['ayarlar', 'Motor Ayarları'],
          ] as Array<[ViewTab, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id ? 'bg-slate-800 text-white' : 'bg-[#111620] text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {diagnostics && (
          <div className="border border-slate-800 rounded-xl bg-[#111620] px-5 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-slate-400">LM Studio (1234)</span>
              <p className={`mt-1 font-medium ${diagnostics.lmStudio.reachable ? 'text-emerald-400' : 'text-amber-400'}`}>
                {diagnostics.lmStudio.reachable ? 'Erişilebilir' : 'Yerel PC’de Launcher ile başlat'}
              </p>
            </div>
            <div>
              <span className="text-slate-400">ComfyUI Görsel Motoru (8188)</span>
              <p
                className={`mt-1 font-medium ${
                  diagnostics.comfyIpAdapter?.reachable || diagnostics.comfyQwen21?.reachable || diagnostics.comfyUi.reachable
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              >
                {diagnostics.comfyIpAdapter?.reachable && diagnostics.comfyQwen21?.reachable
                  ? 'WAI IP-Adapter + Qwen 2.1 OK'
                  : diagnostics.comfyIpAdapter?.reachable
                    ? 'WAI IPAdapterAdvanced OK'
                    : diagnostics.comfyQwen21?.reachable
                      ? 'Qwen-Image-2.1 OK'
                      : diagnostics.comfyUi.reachable
                        ? 'Anima RefAdapter OK'
                        : 'Yerel PC’de ComfyUI bekleniyor'}
              </p>
            </div>
            <div>
              <span className="text-slate-400">Yerel Sidecar &amp; Kasa (3847)</span>
              <p className={`mt-1 font-medium ${diagnostics.localSidecar.reachable ? 'text-emerald-400' : 'text-amber-400'}`}>
                {diagnostics.localSidecar.reachable ? 'Aktif (v6.16.0)' : 'http://127.0.0.1:3847'}
              </p>
            </div>
            <div>
              <span className="text-slate-400">Masaüstü Launcher (3848)</span>
              <p className={`mt-1 font-medium ${diagnostics.localLauncher?.reachable ? 'text-emerald-400' : 'text-amber-400'}`}>
                {diagnostics.localLauncher?.reachable ? 'Aktif (Teşhis & GitHub)' : 'WebtoonRPG_Launcher.exe'}
              </p>
            </div>
          </div>
        )}

        {tab === 'akis' && (
          <div className="space-y-8">
            <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
              <div>
                <p className="text-xs text-slate-400">
                  v6.16.0 WAI-Illustrious-SDXL v17 + IP-Adapter Plus · Çift Yönlü Qwen-Image-2.1 Geçişi · Unified Launcher (:3848)
                </p>
                <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
                  Tek ZIP Kurulum Paketi, Launcher ve Tur Simülatörü
                </h1>
              </div>

              <button
                type="button"
                disabled={zipDownloading}
                onClick={downloadAllBundle}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                {zipDownloading ? 'ZIP Hazırlanıyor...' : `Tek ZIP Olarak İndir (${PACKAGE_FILES.length} Dosya)`}
              </button>
            </section>

            <section className="border border-slate-800 rounded-xl bg-[#111620] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-white">Çift Geçişli Durum &amp; Varlık Zinciri Simülatörü</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Test turlarını sırayla çalıştırarak 768×1024 tekil vücut portresi, <code className="text-slate-200">&lt;image1&gt;</code> doğrudan sanal giydirme ve <code className="text-slate-200">TextEncodeQwenImage21</code> (<code className="text-slate-200">&lt;image1&gt;/&lt;image2&gt;</code>) çoklu karakter derlemesini doğrula.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasRefSim}
                      onChange={(e) => setHasRefSim(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-sky-500"
                    />
                    Çoklu Referans (&lt;image1&gt;/&lt;image2&gt;) Aktif
                  </label>
                  <button
                    type="button"
                    onClick={handleResetSession}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Oturumu Sıfırla
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {SAMPLE_TURNS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={simLoading}
                    onClick={() => runSampleTurn(sample.delta)}
                    className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>

              {(simAssetPrompts.body.length > 0 || simAssetPrompts.outfit.length > 0) && (
                <div className="border border-slate-800 rounded-lg bg-[#0b0e14] p-4 space-y-3">
                  <p className="text-xs font-medium text-sky-400">
                    Bu Turda Tetiklenen Referans Sayfası Üretimleri ({simAssetPrompts.body.length} Vücut · {simAssetPrompts.outfit.length} Kıyafet)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {simAssetPrompts.body.map((b, i) => (
                      <div key={`b_${i}`} className="border border-slate-800 rounded-md p-3 space-y-1">
                        <div className="flex items-center justify-between font-mono tabular-nums text-slate-300">
                          <span>{b.character} · Vücut Referansı</span>
                          <span>{b.width}×{b.height}</span>
                        </div>
                        <p className="text-slate-400">{b.reason}{b.refImage ? ` · <image1>: ${b.refImage}` : ''}</p>
                        <p className="font-mono text-[11px] text-slate-300 line-clamp-2">{b.prompt}</p>
                      </div>
                    ))}
                    {simAssetPrompts.outfit.map((o, i) => (
                      <div key={`o_${i}`} className="border border-slate-800 rounded-md p-3 space-y-1">
                        <div className="flex items-center justify-between font-mono tabular-nums text-slate-300">
                          <span>{o.character} · Kıyafet: {o.label}</span>
                          <span>{o.width}×{o.height}</span>
                        </div>
                        <p className="text-slate-400">{o.refImage ? `<image1> Sanal Giydirme: ${o.refImage}` : 'İlk giyinik kıyafet kartı'}</p>
                        <p className="font-mono text-[11px] text-slate-300 line-clamp-2">{o.prompt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {simResults.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                  {simResults.map((item, idx) => (
                    <div key={idx} className="border border-slate-800 rounded-lg bg-[#0b0e14] p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                        <span>Kare {idx + 1} · {item.compiled.shotType}{item.compiled.safetyTag ? ` · ${item.compiled.safetyTag}` : ' · serbest'}</span>
                        <span>{item.compiled.width}×{item.compiled.height} · ~{item.compiled.approxTokens} tok</span>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed font-mono">
                        {item.compiled.prompt}
                      </p>
                      <div className="border-t border-slate-800/80 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                        <span className="text-sky-400">
                          {config?.engineMode === 'wai_illustrious_v17' || !config?.engineMode
                            ? `WAI-Illustrious v17 · ${config?.steps || 28} Adım · CFG ${config?.cfg || 5.5}`
                            : config?.engineMode === 'anima'
                              ? `ref_guidance: ${item.compiled.refGuidance} · strength: ${item.compiled.refStrength}`
                              : `Qwen-Image-2.1 Omni · ${config?.useTurboLora ? '8-Adım Turbo' : `${config?.steps || 30} Adım`}`}
                        </span>
                        <span className="text-slate-400">
                          Ref: {(item.compiled.characterRefEntries || []).length > 0
                            ? (item.compiled.characterRefEntries || [])
                                .map((e, ri) => `${config?.engineMode === 'wai_illustrious_v17' ? `IP#${ri + 1}` : `<image${ri + 1}>`} ${e.name}`)
                                .join(' + ')
                            : 'Kapalı'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 border border-slate-800 rounded-xl bg-[#111620] divide-y divide-slate-800 overflow-hidden">
                {PACKAGE_FILES.map((pkg) => (
                  <div
                    key={pkg.id}
                    onClick={() => setSelectedPkgId(pkg.id)}
                    className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      selectedPkg.id === pkg.id ? 'bg-slate-800/75' : 'hover:bg-slate-800/35'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-medium text-white truncate">{pkg.filename}</p>
                      <p className="text-xs text-slate-400 truncate">{pkg.role}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadFile(pkg);
                      }}
                      className="text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      İndir
                    </button>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-7 border border-slate-800 rounded-xl bg-[#111620] overflow-hidden">
                <div className="border-b border-slate-800 px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium text-white">{selectedPkg.filename}</p>
                    <p className="font-mono text-xs text-slate-400 truncate">
                      {selectedPkg.id === 'installer'
                        ? selectedPkg.targetRelative
                        : `${stRootPath.replace(/\\+$/, '')}\\${selectedPkg.targetRelative}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(selectedPkg.id, pkgPreview)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {copiedKey === selectedPkg.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === selectedPkg.id ? 'Kopyalandı' : 'Kopyala'}
                  </button>
                </div>
                <pre className="max-h-[340px] overflow-auto bg-[#0b0e14] p-4 font-mono text-xs leading-relaxed text-slate-300">
                  {pkgPreview}
                </pre>
              </div>
            </section>

            <section className="border border-slate-800 rounded-xl bg-[#111620] p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-5 space-y-1.5">
                  <label htmlFor="st-root-input" className="block text-xs font-medium text-slate-300">
                    SillyTavern Ana Klasörü (ZIP içindeki <code className="text-slate-200">tek_tikla_kurulum.cmd</code> içine gömülür)
                  </label>
                  <div className="flex items-center gap-2">
                    <FolderOpen className="h-4 w-4 text-slate-400 shrink-0" />
                    <input
                      id="st-root-input"
                      type="text"
                      value={stRootPath}
                      onChange={(e) => setStRootPath(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="md:col-span-4 space-y-1.5">
                  <label htmlFor="gh-repo-input" className="block text-xs font-medium text-slate-300">
                    GitHub Deposu (İsteğe bağlı, Launcher güncelleyici için)
                  </label>
                  <div className="flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-slate-400 shrink-0" />
                    <input
                      id="gh-repo-input"
                      type="text"
                      placeholder="kaygulugelmis-dev/RPGWEBTOON"
                      value={githubRepo}
                      onChange={(e) => setGithubRepo(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="md:col-span-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => copyToClipboard('ps-script', buildPsInstallScript(stRootPath))}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0b0e14] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {copiedKey === 'ps-script' ? <Check className="h-4 w-4 text-emerald-400" /> : <Terminal className="h-4 w-4" />}
                    {copiedKey === 'ps-script' ? 'Script Kopyalandı' : 'PowerShell Komutu'}
                  </button>
                </div>
              </div>

              {/* 1-Click Direct GitHub Push Panel (Bypasses AI Studio toolbar push button issues) */}
              <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UploadCloud className="h-4 w-4 text-sky-400" />
                    <span className="text-xs font-semibold text-white">
                      GitHub&apos;a Doğrudan Push Et (AI Studio Butonu Basmıyorsa Tek Tıkla Çözüm)
                    </span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
                      ✓ Entegre Token Aktif
                    </span>
                    <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-mono text-sky-300">
                      v6.16.0
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    AI Studio üst barındaki GitHub butonu devre dışı kalsa bile REST API ile doğrudan commit atar.
                  </p>
                </div>

                <form onSubmit={handleDirectGithubPush} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <label htmlFor="gh-token-input" className="block text-[11px] font-medium text-slate-300">
                        GitHub Personal Access Token (PAT)
                      </label>
                      <span className="text-[10px] text-emerald-400 font-mono">Otomatik Kayıtlı</span>
                    </div>
                    <div className="relative flex items-center">
                      <input
                        id="gh-token-input"
                        type={showGhToken ? 'text' : 'password'}
                        placeholder="GitHub Personal Access Token..."
                        value={ghToken}
                        onChange={(e) => setGhToken(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowGhToken(!showGhToken)}
                        className="absolute right-2 text-slate-400 hover:text-slate-200"
                        title={showGhToken ? 'Gizle' : 'Göster'}
                      >
                        {showGhToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-2 space-y-1">
                    <label htmlFor="gh-branch-input" className="block text-[11px] font-medium text-slate-300">
                      Dal (Branch)
                    </label>
                    <input
                      id="gh-branch-input"
                      type="text"
                      value={ghBranch}
                      onChange={(e) => setGhBranch(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-3 space-y-1">
                    <label htmlFor="gh-commit-msg-input" className="block text-[11px] font-medium text-slate-300">
                      Özel Commit Mesajı (İsteğe bağlı)
                    </label>
                    <input
                      id="gh-commit-msg-input"
                      type="text"
                      placeholder="Release v6.16.0 — WAI-Illustrious-SDXL v17 + IP-Adapter Plus & Qwen 2.1 Çift Motor"
                      value={ghCommitMsg}
                      onChange={(e) => setGhCommitMsg(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={ghPushing}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors cursor-pointer"
                    >
                      {ghPushing ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          GitHub&apos;a Yükleniyor...
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-3.5 w-3.5" />
                          GitHub&apos;a Pushla (v6.16.0)
                        </>
                      )}
                    </button>
                  </div>
                </form>

                {ghPushResult && (
                  <div
                    className={`rounded-lg px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                      ghPushResult.ok
                        ? 'border border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
                        : 'border border-rose-500/30 bg-rose-950/30 text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {ghPushResult.ok ? (
                        <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <span className="font-semibold text-rose-400">Hata:</span>
                      )}
                      <span>
                        {ghPushResult.ok
                          ? `Başarılı! ${ghPushResult.filesCount || 30} dosya ${githubRepo}@${ghBranch} dalına aktarıldı (${ghPushResult.commitSha?.slice(0, 7)}).`
                          : ghPushResult.error}
                      </span>
                    </div>
                    {ghPushResult.ok && ghPushResult.commitUrl && (
                      <a
                        href={ghPushResult.commitUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-sky-400 hover:text-sky-300 underline"
                      >
                        Commiti Görüntüle
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-800 pt-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-200">
                    Qwen-Image-2.1 Uncensored Omni Model Dosyaları (RTX 5080 16GB · Özel Düğüm Gerekmez)
                  </p>
                  <a
                    href="https://huggingface.co/chatrlabs/Qwen-Image-2.1-Uncensored-Omni-Quantized"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    HuggingFace Deposu
                  </a>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] font-mono">
                  <div className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 space-y-0.5">
                    <p className="text-slate-400">ComfyUI\models\diffusion_models\ (Yerel · GGUF Yok)</p>
                    <p className="text-sky-300 truncate">qwen-image-2.1-step90000-FP8-comfy.safetensors</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 space-y-0.5">
                    <p className="text-slate-400">ComfyUI\models\text_encoders\</p>
                    <p className="text-sky-300 truncate">qwen3vl_8b_fp8_scaled.safetensors</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 space-y-0.5">
                    <p className="text-slate-400">ComfyUI\models\vae\</p>
                    <p className="text-sky-300 truncate">qwen_image_2.1_vae_bf16.safetensors</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 space-y-0.5">
                    <p className="text-slate-400">ComfyUI\models\loras\ (Opsiyonel 8-Adım Turbo)</p>
                    <p className="text-emerald-300 truncate">chatrlabs-omni-turbo-8step-fp32.safetensors</p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  ComfyUI çekirdeğini güncel tutmanız yeterlidir (<code className="text-slate-300">TextEncodeQwenImage21</code> ve <code className="text-slate-300">UNETLoader</code> yerel olarak dahildir; <code className="text-slate-300">ComfyUI-GGUF</code>, <code className="text-slate-300">AnimaRefAdapter</code> veya <code className="text-slate-300">ImageStitch</code> gerekmez).
                </p>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-semibold text-white">İşlem Günlüğü</h2>
              <div className="border border-slate-800 rounded-xl bg-[#111620] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#0d111a] text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Aşama</th>
                      <th className="px-4 py-3 font-medium">Detay</th>
                      <th className="px-4 py-3 font-medium text-right">Süre</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {activityLog.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                          Henüz kayıtlı işlem yok. Yukarıdaki örnek turlardan birini çalıştırabilirsin.
                        </td>
                      </tr>
                    ) : (
                      activityLog.slice(0, 12).map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/25">
                          <td className="px-4 py-3 font-medium text-white whitespace-nowrap">{log.phase}</td>
                          <td className="px-4 py-3 text-slate-300">{log.detail}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                            {typeof log.durationMs === 'number' ? `${log.durationMs} ms` : '-'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'kasa' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <h1 className="text-2xl font-semibold text-white">Karakter &amp; Canlı Gardırop Kasası</h1>
                <p className="mt-1 text-xs text-slate-400">
                  768×1024 çıplak tam vücut referans portreleri, &lt;image1&gt; sanal giydirme ile üretilen gardırop kartları ve anlık durum yönetimi.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {characters.length} karakter · Tur {activeVaultRegistry?.turn_count || 0}
              </span>
            </div>

            {/* Data Source & Privacy Toolbar */}
            <div className="border border-slate-800 rounded-xl bg-[#111620] px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-slate-400">Veri Kaynağı:</span>
                <div className="inline-flex rounded-lg border border-slate-700 bg-[#0b0e14] p-0.5">
                  <button
                    type="button"
                    onClick={() => setVaultSource('sim')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      vaultSource === 'sim' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Simülatör (Yerel)
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaultSource('sidecar')}
                    className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      vaultSource === 'sidecar' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Canlı Sidecar (127.0.0.1:3847)
                  </button>
                </div>

                {vaultSource === 'sidecar' && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedSidecarChat}
                      onChange={(e) => setSelectedSidecarChat(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                    >
                      {Object.keys(sidecarChats).length === 0 ? (
                        <option value="">Sohbet bulunamadı</option>
                      ) : (
                        Object.keys(sidecarChats).map((cid) => (
                          <option key={cid} value={cid}>
                            {cid}
                          </option>
                        ))
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={loadSidecarVault}
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 cursor-pointer"
                      title="Sidecar verilerini yenile"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setBlurNudeBody((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                {blurNudeBody ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {blurNudeBody ? 'Vücut Önizlemelerini Göster' : 'Vücut Önizlemelerini Bulanıklaştır'}
              </button>
            </div>

            {vaultSource === 'sidecar' && (
              <div className="rounded-lg border border-slate-800 bg-[#111620] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className={sidecarError ? 'text-amber-300' : 'text-slate-300'}>
                  {sidecarError || 'Yerel Sidecar bağlantısı aktif. Tarayıcı kısıtlaması yaşamadan tam yönetim için yerel paneli de açabilirsin.'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="http://127.0.0.1:3847/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-sky-600/60 bg-sky-500/10 px-3 py-1.5 text-sky-300 hover:bg-sky-500/20 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Sidecar Kasa (:3847)
                  </a>
                  <a
                    href="http://127.0.0.1:3848/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Unified Launcher (:3848)
                  </a>
                </div>
              </div>
            )}

            {/* Add Character Form (Simulator mode) */}
            {vaultSource === 'sim' && (
              <form onSubmit={handleAddCharacter} className="border border-slate-800 rounded-xl bg-[#111620] p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs text-slate-400">İsim</label>
                  <input
                    type="text"
                    required
                    placeholder="Karakter_A"
                    value={newCharName}
                    onChange={(e) => setNewCharName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs text-slate-400">Cinsiyet Etiketi</label>
                  <select
                    value={newCharGender}
                    onChange={(e) => setNewCharGender(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  >
                    <option value="1girl">1girl</option>
                    <option value="1boy">1boy</option>
                    <option value="1other">1other</option>
                  </select>
                </div>
                <div className="md:col-span-3 space-y-1">
                  <label className="text-xs text-slate-400">Kilitli BASE &amp; Vücut (İngilizce)</label>
                  <input
                    type="text"
                    placeholder="long dark hair, amber eyes, athletic build"
                    value={newCharBase}
                    onChange={(e) => setNewCharBase(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="md:col-span-3 space-y-1">
                  <label className="text-xs text-slate-400">İlk Kıyafet Parçaları (Virgülle)</label>
                  <input
                    type="text"
                    placeholder="crimson silk jacket, black trousers"
                    value={newCharWear}
                    onChange={(e) => setNewCharWear(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-medium text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Karakter Ekle
                  </button>
                </div>
                <div className="md:col-span-12 space-y-1">
                  <label className="text-xs text-slate-400">Gizli Bilgi (Görsellere asla sızmaz, yalnızca hikayeye ima edilir)</label>
                  <input
                    type="text"
                    placeholder="İsteğe bağlı karakter sırrı veya gizli motivasyon..."
                    value={newCharSecret}
                    onChange={(e) => setNewCharSecret(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </form>
            )}

            {/* Character Vault Cards */}
            {characters.length === 0 ? (
              <div className="border border-slate-800 rounded-xl bg-[#111620] p-10 text-center space-y-3">
                <p className="text-sm text-slate-300">Bu kasada henüz karakter yok.</p>
                <p className="text-xs text-slate-500">
                  {vaultSource === 'sidecar'
                    ? 'SillyTavern içinde /story veya normal bir lore mesajı başlattıktan sonra buradan yenileyin.'
                    : 'Akış sekmesinden Test 1 turunu çalıştırarak vücut + gardırop varlıklarını oluşturabilirsin.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {characters.map((c) => {
                  const outfits = Object.values(c.wardrobe || {}) as OutfitAsset[];
                  const formState = newOutfitForms[c.name] || { label: '', pieces: '' };

                  return (
                    <section key={c.name} className="border border-slate-800 rounded-xl bg-[#111620] p-6 space-y-6">
                      {/* Header */}
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                        <div>
                          <div className="flex items-center gap-3">
                            <h2 className="text-lg font-semibold text-white">{c.name}</h2>
                            <span className="font-mono text-xs text-slate-400">
                              {c.gender_tag} · {c.status === 'present' ? 'Sahnede' : 'Sahne Dışı'} · {c.is_nude ? 'Çıplak Mod' : c.outfit_modified ? 'Hasarlı/Değişmiş Kıyafet' : 'Tam Eşleşme'}
                            </span>
                          </div>
                          <p className="mt-1 font-mono text-xs text-slate-400">
                            BASE: {c.base_tags || '-'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyAssetKey === `select_${c.name}_nude`}
                            onClick={() => handleSelectOutfit(c.name, null, true)}
                            className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                              c.is_nude
                                ? 'border-amber-500/70 bg-amber-950/40 text-amber-300'
                                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {c.is_nude ? 'Çıplak Mod Aktif' : 'Çıplak Moda Geç'}
                          </button>
                          {vaultSource === 'sim' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteChar(c.name)}
                              title="Karakteri sil"
                              className="rounded-md border border-slate-700 p-1.5 text-rose-400 hover:bg-slate-800 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Body Sheet + Wardrobe Split */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* Left 5 cols: Nude Full-Body Reference Portrait */}
                        <div className="lg:col-span-5 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                              <User className="h-4 w-4 text-sky-400" />
                              <span>Çıplak Tam Vücut Referansı</span>
                            </div>
                            <button
                              type="button"
                              disabled={busyAssetKey === `body_${c.name}`}
                              onClick={() => handleRegenBody(c.name)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className={`h-3 w-3 ${busyAssetKey === `body_${c.name}` ? 'animate-spin' : ''}`} />
                              Yeniden Üret
                            </button>
                          </div>

                          <AssetPreview
                            filename={c.body_sheet?.image_file}
                            version={c.body_sheet?.version || 0}
                            useSidecar={vaultSource === 'sidecar'}
                            aspectClass="aspect-[3/4]"
                            label={`${c.name} Vücut Referansı`}
                            dimensions="768×1024"
                            blurred={blurNudeBody}
                          />

                          <dl className="space-y-1.5 text-xs">
                            <div>
                              <dt className="text-slate-500">Vücut Özellikleri</dt>
                              <dd className="font-mono text-slate-300">{c.body_sheet?.body_tags || c.base_tags || '-'}</dd>
                            </div>
                            {c.marks?.length > 0 && (
                              <div>
                                <dt className="text-slate-500">Vücut İzleri &amp; Yaralar</dt>
                                <dd className="font-mono text-amber-300">{c.marks.join(', ')}</dd>
                              </div>
                            )}
                            {c.accessories?.length > 0 && (
                              <div>
                                <dt className="text-slate-500">Kalıcı Aksesuarlar</dt>
                                <dd className="font-mono text-indigo-300">{c.accessories.join(', ')}</dd>
                              </div>
                            )}
                            {c.secret && (
                              <div>
                                <dt className="text-slate-500">Gizli Not</dt>
                                <dd className="text-slate-400">{c.secret}</dd>
                              </div>
                            )}
                          </dl>
                        </div>

                        {/* Right 7 cols: Wardrobe Outfits */}
                        <div className="lg:col-span-7 space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
                              <Shirt className="h-4 w-4 text-sky-400" />
                              <span>Gardırop ({outfits.length} Kıyafet)</span>
                            </div>
                            <span className="font-mono text-xs text-slate-500 tabular-nums">
                              Giyinik Referans: 768×1024
                            </span>
                          </div>

                          {outfits.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-800 bg-[#0b0e14] p-6 text-center text-xs text-slate-500">
                              Bu karakter için henüz kayıtlı kıyafet yok. Aşağıdan yeni kıyafet ekleyebilirsin.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              {outfits.map((outfit) => {
                                const isActive = !c.is_nude && c.active_outfit_id === outfit.id;
                                const isDamaged = (outfit.condition_tags || []).length > 0;
                                return (
                                  <div
                                    key={outfit.id}
                                    className={`rounded-lg border p-3.5 space-y-3 bg-[#0b0e14] ${
                                      isActive ? 'border-sky-500/70' : 'border-slate-800'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-white truncate">{outfit.label}</p>
                                        <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                                          {isActive ? 'Aktif Kıyafet' : 'Gardıropta'} · v{outfit.version}
                                        </p>
                                      </div>
                                      {isDamaged && (
                                        <span className="font-mono text-[11px] text-amber-300 shrink-0">
                                          Değişmiş
                                        </span>
                                      )}
                                    </div>

                                    <AssetPreview
                                      filename={outfit.current_image_file || outfit.base_image_file}
                                      version={outfit.version}
                                      useSidecar={vaultSource === 'sidecar'}
                                      aspectClass="aspect-[3/4]"
                                      label={outfit.label}
                                      dimensions="768×1024"
                                    />

                                    <div className="space-y-1 text-[11px]">
                                      <p className="font-mono text-slate-300 line-clamp-2">
                                        {outfit.pieces.join(', ') || 'none'}
                                      </p>
                                      {isDamaged && (
                                        <p className="font-mono text-amber-300">
                                          Durum: {outfit.condition_tags.join(', ')}
                                        </p>
                                      )}
                                    </div>

                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                      {!isActive && (
                                        <button
                                          type="button"
                                          disabled={busyAssetKey === `select_${c.name}_${outfit.id}`}
                                          onClick={() => handleSelectOutfit(c.name, outfit.id, false)}
                                          className="rounded border border-sky-600/60 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                                        >
                                          Aktif Giy
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={busyAssetKey === `outfit_${c.name}_${outfit.id}_regen`}
                                        onClick={() => handleRegenOutfit(c.name, outfit.id, false)}
                                        className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
                                      >
                                        Yeniden Üret
                                      </button>
                                      {isDamaged && (
                                        <button
                                          type="button"
                                          disabled={busyAssetKey === `outfit_${c.name}_${outfit.id}_rev`}
                                          onClick={() => handleRegenOutfit(c.name, outfit.id, true)}
                                          className="rounded border border-amber-700/60 px-2.5 py-1 text-[11px] text-amber-300 hover:bg-amber-950/40 cursor-pointer"
                                        >
                                          Orijinaline Döndür
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Inline Create Outfit Form */}
                          <form
                            onSubmit={(e) => handleCreateOutfit(c.name, e)}
                            className="rounded-lg border border-slate-800 bg-[#0b0e14] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs"
                          >
                            <div className="sm:col-span-4 space-y-1">
                              <label className="text-[11px] text-slate-400">Yeni Kıyafet Adı</label>
                              <input
                                type="text"
                                placeholder="Savaş Zırhı / Gece Elbisesi"
                                value={formState.label}
                                onChange={(e) =>
                                  setNewOutfitForms((prev) => ({
                                    ...prev,
                                    [c.name]: { ...formState, label: e.target.value },
                                  }))
                                }
                                className="w-full rounded border border-slate-700 bg-[#111620] px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-5 space-y-1">
                              <label className="text-[11px] text-slate-400">Parçalar (İngilizce, virgülle)</label>
                              <input
                                type="text"
                                placeholder="emerald velvet gown, gold belt, leather boots"
                                value={formState.pieces}
                                onChange={(e) =>
                                  setNewOutfitForms((prev) => ({
                                    ...prev,
                                    [c.name]: { ...formState, pieces: e.target.value },
                                  }))
                                }
                                className="w-full rounded border border-slate-700 bg-[#111620] px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <button
                                type="submit"
                                disabled={busyAssetKey === `create_${c.name}`}
                                className="w-full inline-flex items-center justify-center gap-1 rounded bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <Layers className="h-3.5 w-3.5 text-sky-400" />
                                Gardıroba Ekle
                              </button>
                            </div>
                          </form>
                        </div>
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'hafiza' && (
          <div className="space-y-8">
            <div className="border-b border-slate-800 pb-5">
              <h1 className="text-2xl font-semibold text-white">Hafıza ve Derinlik-1 Enjeksiyonu</h1>
              <p className="mt-1 text-xs text-slate-400">
                LLM her cevap üretmeden hemen önce bağlama eklenen kilitli durum bloğu, aktif gardırop etiketleri ve uzun dönem olay arşivi.
              </p>
            </div>

            <section className="border border-slate-800 rounded-xl bg-[#111620] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Aktif [CURRENT STATE] Enjeksiyon Önizlemesi</h2>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  Tur: {registry?.turn_count || 0}
                </span>
              </div>
              <pre className="rounded-lg border border-slate-800 bg-[#0b0e14] p-4 font-mono text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                {injectionPreview || 'Henüz enjekte edilecek bir durum verisi yok.'}
              </pre>
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-semibold text-white">Uzun Dönem Olay Hafızası (Episodic Memory)</h2>
              <div className="border border-slate-800 rounded-xl bg-[#111620] divide-y divide-slate-800">
                {(registry?.episode_facts || []).length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">
                    Önemli olay özetleri her tur sonunda Pass 2 JSON katmanı tarafından buraya eklenir.
                  </p>
                ) : (
                  [...(registry?.episode_facts || [])].reverse().map((fact) => (
                    <div key={fact.id} className="px-5 py-3.5 flex items-start justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <p className="text-slate-200 leading-relaxed">{fact.summary}</p>
                        <p className="text-slate-500">{fact.characters.join(', ')}</p>
                      </div>
                      <span className="font-mono text-slate-400 tabular-nums shrink-0">
                        Tur {fact.turn}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {tab === 'ayarlar' && config && (
          <form onSubmit={handleSaveConfig} noValidate className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <h1 className="text-2xl font-semibold text-white">Motor ve Görsel Ayarları</h1>
                <p className="mt-1 text-xs text-slate-400">
                  WAI-Illustrious-SDXL v17 (varsayılan) ile Qwen-Image-2.1 Omni arasında profil ayarları korunarak tek tıkla geçiş yapın.
                </p>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-medium text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
              >
                <Save className="h-4 w-4" />
                Ayarları Kaydet
              </button>
            </div>

            {saveNotice && (
              <div className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-4 py-2.5 text-xs text-emerald-300">
                {saveNotice}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0e14] p-1" role="tablist" aria-label="Motor Ayarları Alt Sekmeleri">
                <button
                  type="button"
                  onClick={() => setSettingsSubTab('genel')}
                  className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settingsSubTab === 'genel'
                      ? 'bg-[#111620] text-white border border-slate-700'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  Genel &amp; Motor
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsSubTab('lora')}
                  className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settingsSubTab === 'lora'
                      ? 'bg-[#111620] text-white border border-slate-700'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>LoRA Yöneticisi</span>
                  <span className="font-mono tabular-nums text-slate-400">({enabledLoraCount} Aktif)</span>
                </button>
              </div>
              <span className="text-xs text-slate-400">
                Aktif profil:{' '}
                <span className="font-medium text-slate-200">
                  {config.engineMode === 'qwen21_omni'
                    ? 'Qwen-Image-2.1 Omni'
                    : config.engineMode === 'anima'
                      ? 'Anima v1.1'
                      : 'WAI-Illustrious v17'}
                </span>
                {' · '}Her motor kendi LoRA listesini saklar.
              </span>
            </div>

            {settingsSubTab === 'lora' && (
              <div className="space-y-6">
                <section className="border border-slate-800 rounded-xl bg-[#111620] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white">Çoklu LoRA Yöneticisi &amp; Sıralı Zincir</h2>
                      <p className="mt-1 text-xs text-slate-400">
                        {loraScanLoading
                          ? 'ComfyUI models/loras/ klasörü taranıyor...'
                          : loraComfyReachable
                            ? `ComfyUI bağlı (${loraScanSource === 'sidecar-direct' ? 'Sidecar' : 'Doğrudan'}) · ${availableLoras.length} LoRA dosyası bulundu · ${loraHasFullNode ? 'LoraLoader (Model + CLIP)' : 'LoraLoaderModelOnly'}`
                            : 'ComfyUI erişilemiyor (port 8188). Yerel bilgisayarda ComfyUI açıkken "ComfyUI\'dan Tara"ya basın veya dosya adını manuel ekleyin.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={loraScanLoading}
                        onClick={() => scanLoras(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loraScanLoading ? 'animate-spin' : ''}`} />
                        {loraScanLoading ? 'Taranıyor...' : "ComfyUI'dan Tara"}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateActiveLoras(activeLoras.map((l) => ({ ...l, enabled: false })))}
                        disabled={!enabledLoraCount}
                        className="rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        Tümünü Kapat
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                      <div className="relative flex-1 min-w-[200px]">
                        <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={loraSearch}
                          onChange={(e) => setLoraSearch(e.target.value)}
                          placeholder="LoRA dosya adı veya alt klasör ara..."
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] pl-8 pr-3 py-2 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b0e14] p-1">
                        <button
                          type="button"
                          onClick={() => setLoraFilter('all')}
                          className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                            loraFilter === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Tümü
                        </button>
                        <button
                          type="button"
                          onClick={() => setLoraFilter('active')}
                          className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                            loraFilter === 'active' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Yalnızca Aktifler
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        type="text"
                        value={manualLoraInput}
                        onChange={(e) => setManualLoraInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddManualLora();
                          }
                        }}
                        placeholder="Manuel dosya (ör. detail_tweaker.safetensors)"
                        className="min-w-[250px] rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddManualLora}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Manuel Ekle
                      </button>
                    </div>
                  </div>
                </section>

                <section className="border border-slate-800 rounded-xl bg-[#111620] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-white">Aktif Çoklu LoRA Zinciri</h2>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Seçili LoRAlar yukarıdan aşağıya sırayla ComfyUI Model ve CLIP hattına bağlanır.
                      </p>
                    </div>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {enabledLoraCount} aktif · {activeLoras.length} zincirde
                    </span>
                  </div>

                  {activeLoras.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-800 bg-[#0b0e14] p-6 text-center text-xs text-slate-500">
                      Henüz aktif LoRA yok. Aşağıdaki ComfyUI kütüphanesinden bir veya birden fazla LoRA seçip aynı anda çalıştırabilirsiniz.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeLoras.map((item, idx) => {
                        const shortName = item.name.split(/[\\/]/).pop() || item.name;
                        const folderPart =
                          item.name.includes('/') || item.name.includes('\\')
                            ? item.name.slice(0, item.name.length - shortName.length).replace(/[\\/]+$/, '')
                            : 'models/loras';
                        const isEnabled = item.enabled !== false;

                        return (
                          <div
                            key={`${item.id}_${item.name}`}
                            className={`rounded-lg border border-slate-800 bg-[#0b0e14] p-4 space-y-3 ${
                              isEnabled ? '' : 'opacity-65'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isEnabled}
                                  onChange={(e) => {
                                    const next = activeLoras.map((row, i) =>
                                      i === idx ? { ...row, enabled: e.target.checked } : row
                                    );
                                    updateActiveLoras(next);
                                  }}
                                  className="rounded border-slate-700 bg-slate-900 text-sky-500 cursor-pointer"
                                />
                                <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums">
                                  #{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-semibold text-white break-all">{shortName}</p>
                                  <p className="font-mono text-[11px] text-slate-500">
                                    {folderPart} · {isEnabled ? 'Aktif' : 'Pasif'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap">
                                <select
                                  value={item.applyTo === 'scenes_only' ? 'scenes_only' : 'all'}
                                  onChange={(e) => {
                                    const val: ActiveLoraItem['applyTo'] = e.target.value === 'scenes_only' ? 'scenes_only' : 'all';
                                    const next = activeLoras.map((row, i) =>
                                      i === idx ? { ...row, applyTo: val } : row
                                    );
                                    updateActiveLoras(next);
                                  }}
                                  className="rounded-md border border-slate-700 bg-[#111620] px-2.5 py-1 text-xs text-slate-200"
                                >
                                  <option value="all">Sahneler + Kartlar</option>
                                  <option value="scenes_only">Yalnızca Sahneler</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveActiveLora(idx, -1)}
                                  title="Yukarı Taşı"
                                  className="rounded-md border border-slate-700 bg-[#111620] p-1.5 text-slate-300 hover:bg-slate-800 cursor-pointer disabled:opacity-35"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === activeLoras.length - 1}
                                  onClick={() => moveActiveLora(idx, 1)}
                                  title="Aşağı Taşı"
                                  className="rounded-md border border-slate-700 bg-[#111620] p-1.5 text-slate-300 hover:bg-slate-800 cursor-pointer disabled:opacity-35"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateActiveLoras(activeLoras.filter((_, i) => i !== idx))}
                                  title="Zincirden Kaldır"
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#111620] px-2.5 py-1 text-xs text-rose-400 hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Kaldır
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-slate-400">
                                  <span>Model Gücü (UNet)</span>
                                  <span className="font-mono tabular-nums text-white">{item.strengthModel.toFixed(2)}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="range"
                                    min={-2}
                                    max={2}
                                    step={0.05}
                                    value={item.strengthModel}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      const next = activeLoras.map((row, i) =>
                                        i === idx ? { ...row, strengthModel: val } : row
                                      );
                                      updateActiveLoras(next);
                                    }}
                                    className="w-full accent-sky-500 cursor-pointer"
                                  />
                                  <input
                                    type="number"
                                    min={-2}
                                    max={2}
                                    step={0.05}
                                    value={item.strengthModel}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      const next = activeLoras.map((row, i) =>
                                        i === idx ? { ...row, strengthModel: Number.isFinite(val) ? val : 0.8 } : row
                                      );
                                      updateActiveLoras(next);
                                    }}
                                    className="w-16 rounded border border-slate-700 bg-[#111620] px-2 py-1 font-mono tabular-nums text-white"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-slate-400">
                                  <span>CLIP Gücü</span>
                                  <span className="font-mono tabular-nums text-white">{item.strengthClip.toFixed(2)}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="range"
                                    min={-2}
                                    max={2}
                                    step={0.05}
                                    value={item.strengthClip}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      const next = activeLoras.map((row, i) =>
                                        i === idx ? { ...row, strengthClip: val } : row
                                      );
                                      updateActiveLoras(next);
                                    }}
                                    className="w-full accent-sky-500 cursor-pointer"
                                  />
                                  <input
                                    type="number"
                                    min={-2}
                                    max={2}
                                    step={0.05}
                                    value={item.strengthClip}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      const next = activeLoras.map((row, i) =>
                                        i === idx ? { ...row, strengthClip: Number.isFinite(val) ? val : 0.8 } : row
                                      );
                                      updateActiveLoras(next);
                                    }}
                                    className="w-16 rounded border border-slate-700 bg-[#111620] px-2 py-1 font-mono tabular-nums text-white"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <label className="block text-slate-400">Trigger Words (Otomatik Prompt Eki)</label>
                                <input
                                  type="text"
                                  value={item.triggerWords || ''}
                                  onChange={(e) => {
                                    const next = activeLoras.map((row, i) =>
                                      i === idx ? { ...row, triggerWords: e.target.value } : row
                                    );
                                    updateActiveLoras(next);
                                  }}
                                  placeholder="ör. anime style, detailed eyes"
                                  className="w-full rounded border border-slate-700 bg-[#111620] px-2.5 py-1.5 font-mono text-xs text-white focus:border-sky-500 focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="border border-slate-800 rounded-xl bg-[#111620] overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800">
                    <div>
                      <h2 className="text-sm font-semibold text-white">İndirilen LoRAlar (ComfyUI)</h2>
                      <p className="text-xs text-slate-400">ComfyUI\models\loras\ klasöründeki dosyalar</p>
                    </div>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {libraryLoraNames.length} dosya
                    </span>
                  </div>

                  {libraryLoraNames.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      {availableLoras.length > 0 || activeLoras.length > 0
                        ? 'Arama veya filtreyle eşleşen LoRA bulunamadı.'
                        : 'Henüz ComfyUI LoRA listesi alınamadı. Yukarıdan "ComfyUI\'dan Tara" veya "Manuel Ekle" kullanabilirsiniz.'}
                    </div>
                  ) : (
                    <div className="max-h-96 overflow-y-auto divide-y divide-slate-800">
                      {libraryLoraNames.map((name) => {
                        const stackIdx = activeLoras.findIndex((l) => l.name.toLowerCase() === name.toLowerCase());
                        const isAdded = stackIdx >= 0;
                        const isActive = isAdded && activeLoras[stackIdx].enabled !== false;
                        const shortName = name.split(/[\\/]/).pop() || name;
                        const folderPart =
                          name.includes('/') || name.includes('\\')
                            ? name.slice(0, name.length - shortName.length).replace(/[\\/]+$/, '')
                            : 'Kök dizin';

                        return (
                          <div key={name} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-white/[0.02]">
                            <div className="min-w-0">
                              <p className={`font-mono text-xs truncate ${isActive ? 'font-semibold text-white' : 'text-slate-200'}`}>
                                {shortName}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                                {folderPart}
                                {isActive
                                  ? ` · Zincirde #${stackIdx + 1} (${activeLoras[stackIdx].strengthModel.toFixed(2)})`
                                  : isAdded
                                    ? ' · Zincirde (Pasif)'
                                    : ''}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleLoraByName(name)}
                              className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                                isActive
                                  ? 'border-sky-500 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                                  : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {isActive ? `Aktif (#${stackIdx + 1}) · Kapat` : isAdded ? 'Etkinleştir' : 'Aktif Et'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <div className="flex justify-end border-t border-slate-800 pt-4">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-medium text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Save className="h-4 w-4" />
                    LoRA &amp; Motor Ayarlarını Kaydet
                  </button>
                </div>
              </div>
            )}

            {settingsSubTab === 'genel' && (
              <>
            {/* Quick Engine Presets */}
            <div className="border border-slate-800 rounded-xl bg-[#111620] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-400">Hızlı Motor Geçişi:</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const savedWai = config.engineProfiles?.wai_illustrious_v17;
                    applyEngineSelection('wai_illustrious_v17', {
                      checkpointName: savedWai?.checkpointName || config.checkpointName || 'waiIllustriousSDXL_v170.safetensors',
                      clipSkip: savedWai?.clipSkip ?? -2,
                      useIpAdapter: savedWai?.useIpAdapter ?? true,
                      ipAdapterName: savedWai?.ipAdapterName || 'ip-adapter-plus_sdxl_vit-h.safetensors',
                      clipVisionName: savedWai?.clipVisionName || 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors',
                      ipAdapterWeight: savedWai?.ipAdapterWeight ?? 0.78,
                      ipAdapterWeightScene: savedWai?.ipAdapterWeightScene ?? 0.68,
                      ipAdapterWeightType: savedWai?.ipAdapterWeightType || 'weak input',
                      ipAdapterEndAt: savedWai?.ipAdapterEndAt ?? 0.86,
                      steps: savedWai?.steps ?? 28,
                      refSheetSteps: savedWai?.refSheetSteps ?? 28,
                      cfg: savedWai?.cfg ?? 5.5,
                      samplerName: savedWai?.samplerName || 'euler_ancestral',
                      scheduler: savedWai?.scheduler || 'normal',
                      stylePrefix: savedWai?.stylePrefix || DEFAULT_WAI_STYLE_PREFIX,
                      negativePrompt: savedWai?.negativePrompt || DEFAULT_WAI_NEGATIVE_PROMPT,
                    });
                  }}
                  className={`rounded-md border px-3 py-1.5 font-medium cursor-pointer transition-colors ${
                    config.engineMode === 'wai_illustrious_v17' || !config.engineMode
                      ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  WAI-Illustrious v17 (Varsayılan · IP-Adapter)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const savedQwen = config.engineProfiles?.qwen21_omni;
                    applyEngineSelection('qwen21_omni', {
                      unetName: 'qwen-image-2.1-step90000-FP8-comfy.safetensors',
                      clipName: 'qwen3vl_8b_fp8_scaled.safetensors',
                      vaeName: 'qwen_image_2.1_vae_bf16.safetensors',
                      useTurboLora: false,
                      turboLoraName: 'chatrlabs-omni-turbo-8step-fp32.safetensors',
                      auraFlowShift: 3.0,
                      steps: 30,
                      refSheetSteps: 24,
                      cfg: 3.6,
                      samplerName: 'euler',
                      scheduler: 'simple',
                      stylePrefix: savedQwen?.stylePrefix || DEFAULT_STYLE_PREFIX,
                      negativePrompt: savedQwen?.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
                    });
                  }}
                  className={`rounded-md border px-3 py-1.5 font-medium cursor-pointer transition-colors ${
                    config.engineMode === 'qwen21_omni' && /FP8/i.test(config.unetName) && !/NVFP4/i.test(config.unetName)
                      ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Qwen 2.1 · FP8 (Geri Dön)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const savedQwen = config.engineProfiles?.qwen21_omni;
                    applyEngineSelection('qwen21_omni', {
                      unetName: 'qwen-image-2.1-step90000-NVFP4-comfy.safetensors',
                      clipName: 'qwen3vl_8b_int8_convrot.safetensors',
                      vaeName: 'qwen_image_2.1_vae_bf16.safetensors',
                      useTurboLora: true,
                      turboLoraName: 'chatrlabs-omni-turbo-8step-fp32.safetensors',
                      auraFlowShift: 3.0,
                      steps: 8,
                      refSheetSteps: 8,
                      cfg: 1.0,
                      samplerName: 'euler',
                      scheduler: 'simple',
                      stylePrefix: savedQwen?.stylePrefix || DEFAULT_STYLE_PREFIX,
                      negativePrompt: savedQwen?.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
                    });
                  }}
                  className={`rounded-md border px-3 py-1.5 font-medium cursor-pointer transition-colors ${
                    config.engineMode === 'qwen21_omni' && /NVFP4/i.test(config.unetName)
                      ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Qwen 2.1 · NVFP4
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const savedQwen = config.engineProfiles?.qwen21_omni;
                    applyEngineSelection('qwen21_omni', {
                      unetName: 'qwen-image-2.1-step90000-Q5_K_M.gguf',
                      clipName: 'qwen3vl_8b_fp8_scaled.safetensors',
                      vaeName: 'qwen_image_2.1_vae_bf16.safetensors',
                      useTurboLora: false,
                      turboLoraName: 'chatrlabs-omni-turbo-8step-fp32.safetensors',
                      auraFlowShift: 3.0,
                      steps: 28,
                      refSheetSteps: 24,
                      cfg: 3.6,
                      samplerName: 'euler',
                      scheduler: 'simple',
                      stylePrefix: savedQwen?.stylePrefix || DEFAULT_STYLE_PREFIX,
                      negativePrompt: savedQwen?.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
                    });
                  }}
                  className={`rounded-md border px-3 py-1.5 font-medium cursor-pointer transition-colors ${
                    config.engineMode === 'qwen21_omni' && /\.gguf$/i.test(config.unetName)
                      ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Qwen 2.1 · Q5_K_M (GGUF)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const savedAnima = config.engineProfiles?.anima;
                    applyEngineSelection('anima', {
                      unetName: savedAnima?.unetName || 'anima-preview.safetensors',
                      clipName: savedAnima?.clipName || 'qwen_3_06b_base.safetensors',
                      vaeName: savedAnima?.vaeName || 'qwen_image_vae.safetensors',
                      useTurboLora: false,
                      steps: savedAnima?.steps ?? 28,
                      refSheetSteps: savedAnima?.refSheetSteps ?? 22,
                      cfg: savedAnima?.cfg ?? 4.2,
                      samplerName: savedAnima?.samplerName || 'er_sde',
                      scheduler: savedAnima?.scheduler || 'normal',
                      stylePrefix: savedAnima?.stylePrefix || DEFAULT_STYLE_PREFIX,
                      negativePrompt: savedAnima?.negativePrompt || DEFAULT_NEGATIVE_PROMPT,
                    });
                  }}
                  className={`rounded-md border px-3 py-1.5 font-medium cursor-pointer transition-colors ${
                    config.engineMode === 'anima'
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-[#0b0e14] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Anima v1.1 (Eski)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="border border-slate-800 rounded-xl bg-[#111620] p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white">Görsel Motor &amp; ComfyUI Modelleri</h2>

                <div className="space-y-1 text-xs">
                  <label className="text-slate-400">Aktif Görsel Motoru</label>
                  <select
                    value={config.engineMode || 'wai_illustrious_v17'}
                    onChange={(e) => {
                      const nextMode = e.target.value as EngineMode;
                      const savedNext = config.engineProfiles?.[nextMode];
                      applyEngineSelection(nextMode, {
                        stylePrefix: savedNext?.stylePrefix || (nextMode === 'wai_illustrious_v17' ? DEFAULT_WAI_STYLE_PREFIX : DEFAULT_STYLE_PREFIX),
                        negativePrompt: savedNext?.negativePrompt || (nextMode === 'wai_illustrious_v17' ? DEFAULT_WAI_NEGATIVE_PROMPT : DEFAULT_NEGATIVE_PROMPT),
                      });
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-white"
                  >
                    <option value="wai_illustrious_v17">WAI-Illustrious-SDXL v17 (Varsayılan · IP-Adapter Plus &amp; Bölgesel Maske)</option>
                    <option value="qwen21_omni">Qwen-Image-2.1 Uncensored Omni (Çoklu Ref &amp; Doğal Dil)</option>
                    <option value="anima">Anima v1.1 (Eski · AnimaRefAdapter)</option>
                  </select>
                </div>

                {config.engineMode === 'wai_illustrious_v17' || !config.engineMode ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="space-y-1">
                      <label className="text-slate-400">SDXL Checkpoint (ComfyUI\models\checkpoints\)</label>
                      <input
                        type="text"
                        value={config.checkpointName || 'waiIllustriousSDXL_v170.safetensors'}
                        onChange={(e) => setConfig({ ...config, checkpointName: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-slate-400">Harici SDXL VAE (Boşsa Checkpoint VAE)</label>
                        <input
                          type="text"
                          value={config.sdxlVaeName || ''}
                          onChange={(e) => setConfig({ ...config, sdxlVaeName: e.target.value })}
                          placeholder="Boş = dahili VAE"
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">CLIP Skip (Önerilen: -2)</label>
                        <input
                          type="number"
                          min={-12}
                          max={-1}
                          value={config.clipSkip ?? -2}
                          onChange={(e) => setConfig({ ...config, clipSkip: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono tabular-nums text-white"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div className="space-y-1">
                      <label className="text-slate-400">
                        {config.engineMode === 'anima'
                          ? 'Anima Diffusion Model (UNet)'
                          : 'Diffusion Model (UNet / .safetensors veya .gguf)'}
                      </label>
                      <input
                        type="text"
                        value={config.unetName}
                        onChange={(e) => setConfig({ ...config, unetName: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">
                        {config.engineMode === 'anima'
                          ? 'Text Encoder (CLIP / Qwen3 0.6B Base)'
                          : 'Text Encoder (CLIP / Qwen3-VL 8B)'}
                      </label>
                      <input
                        type="text"
                        value={config.clipName}
                        onChange={(e) => setConfig({ ...config, clipName: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">VAE Dosyası</label>
                      <input
                        type="text"
                        value={config.vaeName}
                        onChange={(e) => setConfig({ ...config, vaeName: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 text-xs pt-1">
                  <div className="space-y-1">
                    <label className="text-slate-400">Sahne Steps</label>
                    <input
                      type="number"
                      min={4}
                      max={60}
                      value={config.steps}
                      onChange={(e) => setConfig({ ...config, steps: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono tabular-nums text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400">Vücut/Kıyafet Steps</label>
                    <input
                      type="number"
                      min={4}
                      max={45}
                      value={config.refSheetSteps ?? 28}
                      onChange={(e) => setConfig({ ...config, refSheetSteps: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono tabular-nums text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400">CFG Scale</label>
                    <input
                      type="number"
                      step="0.1"
                      min={1}
                      max={10}
                      value={config.cfg}
                      onChange={(e) => setConfig({ ...config, cfg: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono tabular-nums text-white"
                    />
                  </div>
                  {config.engineMode === 'qwen21_omni' && (
                    <div className="space-y-1">
                      <label className="text-slate-400">AuraFlow Shift</label>
                      <input
                        type="number"
                        step="0.1"
                        min={1}
                        max={8}
                        value={config.auraFlowShift ?? 3.0}
                        onChange={(e) => setConfig({ ...config, auraFlowShift: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono tabular-nums text-white"
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-slate-400">Sampler</label>
                    <input
                      type="text"
                      value={config.samplerName}
                      onChange={(e) => setConfig({ ...config, samplerName: e.target.value })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400">Scheduler</label>
                    <input
                      type="text"
                      value={config.scheduler}
                      onChange={(e) => setConfig({ ...config, scheduler: e.target.value })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                {(config.engineMode === 'wai_illustrious_v17' || !config.engineMode) && (
                  <div className="border border-sky-500/35 rounded-xl bg-[#111620] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white">IP-Adapter Plus Karakter &amp; Gardırop Tutarlılığı</h2>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.useIpAdapter !== false}
                          onChange={(e) => setConfig({ ...config, useIpAdapter: e.target.checked })}
                        />
                        IP-Adapter Aktif
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 text-xs">
                      <div className="space-y-1">
                        <label className="text-slate-400">IP-Adapter SDXL Modeli (ComfyUI\models\ipadapter\)</label>
                        <input
                          type="text"
                          value={config.ipAdapterName || 'ip-adapter-plus_sdxl_vit-h.safetensors'}
                          onChange={(e) => setConfig({ ...config, ipAdapterName: e.target.value })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">CLIP Vision (ComfyUI\models\clip_vision\)</label>
                        <input
                          type="text"
                          value={config.clipVisionName || 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors'}
                          onChange={(e) => setConfig({ ...config, clipVisionName: e.target.value })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <label className="text-slate-400">Kıyafet Kartı Ağırlığı</label>
                        <input
                          type="number"
                          step="0.05"
                          min={0.1}
                          max={1.0}
                          value={config.ipAdapterWeight ?? 0.78}
                          onChange={(e) => setConfig({ ...config, ipAdapterWeight: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono tabular-nums text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">Sahne Ağırlığı (Dış Poz Esnekliği)</label>
                        <input
                          type="number"
                          step="0.05"
                          min={0.1}
                          max={1.0}
                          value={config.ipAdapterWeightScene ?? 0.68}
                          onChange={(e) => setConfig({ ...config, ipAdapterWeightScene: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono tabular-nums text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">Weight Type</label>
                        <select
                          value={config.ipAdapterWeightType || 'weak input'}
                          onChange={(e) => setConfig({ ...config, ipAdapterWeightType: e.target.value })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-white"
                        >
                          <option value="weak input">weak input (Önerilen · Yüz/Kıyafet + Serbest Poz)</option>
                          <option value="ease in">ease in (Güçlü Yüz/Kıyafet)</option>
                          <option value="ease in-out">ease in-out</option>
                          <option value="linear">linear</option>
                          <option value="ease out">ease out (Poz Kopyalar)</option>
                          <option value="style transfer">style transfer</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">End At Eşiği</label>
                        <input
                          type="number"
                          step="0.05"
                          min={0.3}
                          max={1.0}
                          value={config.ipAdapterEndAt ?? 0.86}
                          onChange={(e) => setConfig({ ...config, ipAdapterEndAt: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono tabular-nums text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {config.engineMode === 'qwen21_omni' && (
                  <div className="border border-slate-800 rounded-xl bg-[#111620] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white">Qwen-Image-2.1 Turbo LoRA</h2>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(config.useTurboLora)}
                          onChange={(e) => {
                            const on = e.target.checked;
                            setConfig({
                              ...config,
                              useTurboLora: on,
                              steps: on ? 8 : 30,
                              refSheetSteps: on ? 8 : 26,
                              cfg: on ? 1.0 : 3.6,
                            });
                          }}
                        />
                        8-Adım Turbo LoRA
                      </label>
                    </div>
                    <div className="space-y-1 text-xs">
                      <label className="text-slate-400">Turbo LoRA Dosyası (ComfyUI\models\loras\)</label>
                      <input
                        type="text"
                        value={config.turboLoraName || ''}
                        onChange={(e) => setConfig({ ...config, turboLoraName: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                      />
                    </div>
                  </div>
                )}

                {config.engineMode === 'anima' && (
                  <div className="border border-slate-700 rounded-xl bg-[#111620] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white">AnimaRefAdapter (Eski Anima v1.1 Modu)</h2>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.useRefAdapter}
                          onChange={(e) => setConfig({ ...config, useRefAdapter: e.target.checked })}
                        />
                        Aktif
                      </label>
                    </div>
                    <div className="space-y-1 text-xs">
                      <label className="text-slate-400">Anima Ref Adapter LoRA (ComfyUI\models\loras\)</label>
                      <input
                        type="text"
                        value={config.refAdapterLora || ''}
                        onChange={(e) => setConfig({ ...config, refAdapterLora: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <label className="text-slate-400">Normal Ref Guidance</label>
                        <input
                          type="number"
                          step="0.1"
                          value={config.refGuidanceIntact}
                          onChange={(e) => setConfig({ ...config, refGuidanceIntact: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono tabular-nums text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">Hasar/Yırtılmada Guidance</label>
                        <input
                          type="number"
                          step="0.1"
                          value={config.refGuidanceModified}
                          onChange={(e) => setConfig({ ...config, refGuidanceModified: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono tabular-nums text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">Normal Strength</label>
                        <input
                          type="number"
                          step="0.05"
                          value={config.refStrengthIntact}
                          onChange={(e) => setConfig({ ...config, refStrengthIntact: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono tabular-nums text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400">Ref End Eşiği</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0.2"
                          max="1.0"
                          value={config.refEnd ?? 0.50}
                          onChange={(e) => setConfig({ ...config, refEnd: Number(e.target.value) })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono tabular-nums text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="border border-slate-800 rounded-xl bg-[#111620] p-5 space-y-4">
                  <div className="space-y-1 text-xs">
                    <label className="text-slate-400">İçerik Etiketi (Sansürsüz Motor)</label>
                    <select
                      value={config.safetyMode}
                      onChange={(e) => setConfig({ ...config, safetyMode: e.target.value as EngineConfig['safetyMode'] })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-white"
                    >
                      <option value="auto">Otomatik (Sahneye göre: safe / sensitive / nsfw / explicit)</option>
                      <option value="off">Etiket Kapalı (Tamamen serbest)</option>
                      <option value="nsfw">NSFW</option>
                      <option value="explicit">Explicit</option>
                      <option value="sensitive">Sensitive</option>
                      <option value="safe">Safe</option>
                    </select>
                  </div>

                  <div className="space-y-1 text-xs">
                    <label className="text-slate-400">Kare Formatı</label>
                    <select
                      value={config.aspectMode || 'vertical_webtoon'}
                      onChange={(e) => setConfig({ ...config, aspectMode: e.target.value as EngineConfig['aspectMode'] })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-white"
                    >
                      <option value="vertical_webtoon">Dikey Webtoon (Önerilen · WAI 832×1216 / 896×1152 SDXL 1MP)</option>
                      <option value="portrait_2_3">Sabit Dikey 2:3 (832×1216)</option>
                      <option value="portrait_3_4">Sabit Dikey 3:4 (896×1152)</option>
                      <option value="landscape_16_9">Yatay Sinematik (16:9)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="md:col-span-2 border border-sky-500/35 rounded-xl bg-[#111620] p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">Otomatik Görsel Kalite Kontrol (QC) Motoru</h2>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Sahne görseli üretildiğinde yerel LM Studio Vision (VLM) modeliyle uzuv/anatomi, karakter sayısı, klonlama ve saç rengi kontrolü yapar. Kontrolden geçmezse tespit edilen hataya göre promptu düzeltip yeni seed ile tekrar üretim emri verir.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-1.5 font-semibold text-sky-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(config.qcEnabled)}
                      onChange={(e) => setConfig({ ...config, qcEnabled: e.target.checked })}
                    />
                    Kalite Kontrol Motoru Aktif
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-slate-400">Kontrol Sertlik Seviyesi</label>
                    <select
                      value={config.qcStrictness || 'medium'}
                      onChange={(e) => setConfig({ ...config, qcStrictness: e.target.value as EngineConfig['qcStrictness'] })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-white"
                    >
                      <option value="low">Düşük · Esnek (Eşik: 60/100 · Ufak hatalara onay verir)</option>
                      <option value="medium">Orta · Dengeli (Eşik: 75/100 · Önerilen)</option>
                      <option value="high">Yüksek · Titiz (Eşik: 88/100 · El/parmak dahil sıkı kontrol)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400">Maksimum Yeniden Üretim Hakkı</label>
                    <select
                      value={config.qcMaxRetries ?? 1}
                      onChange={(e) => setConfig({ ...config, qcMaxRetries: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                    >
                      <option value={1}>1 Tekrar (En Hızlı · Maks. 2 Deneme)</option>
                      <option value={2}>2 Tekrar (Dengeli · Maks. 3 Deneme)</option>
                      <option value={3}>3 Tekrar (Maksimum Kalite · Maks. 4 Deneme)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-slate-400">Özel Vision (VLM) Model Adı (İsteğe Bağlı)</label>
                    <input
                      type="text"
                      value={config.qcVisionModel || ''}
                      onChange={(e) => setConfig({ ...config, qcVisionModel: e.target.value })}
                      placeholder="Boşsa LM Studio'daki gerçek VLM otomatik seçilir (ör. qwen2.5-vl-7b)"
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                    />
                    <p className="text-[11px] text-slate-500">
                      Not: mmproj/Vision desteği olmayan metin modelleri (ör. saf metin Gemma 4) görsel okuyamaz.
                    </p>
                  </div>
                </div>
              </div>

              <div className="md:col-span-2 border border-slate-800 rounded-xl bg-[#111620] p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-slate-300 font-medium">Görsel Stil Ön Eki &amp; Özel Prompt Kalıpları</label>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {(config.engineMode === 'wai_illustrious_v17' || !config.engineMode
                      ? [
                          {
                            label: 'WAI Varsayılan (Illustrious)',
                            text: DEFAULT_WAI_STYLE_PREFIX,
                          },
                          {
                            label: 'WAI Anime / Webtoon',
                            text: 'masterpiece, best quality, amazing quality, very aesthetic, absurdres, anime coloring, cel shading, clean lineart, vibrant lighting',
                          },
                          {
                            label: 'WAI Karanlık Fantezi',
                            text: 'masterpiece, best quality, dark fantasy, dramatic shadows, volumetric lighting, painterly, intricate armor, absurdres, highres',
                          },
                        ]
                      : [
                          {
                            label: 'Yarı-Gerçekçi Dijital',
                            text: 'cinematic semi-realistic digital illustration, rich natural skin texture, finely detailed eyes and hair strands, realistic fabric folds and material shading, dramatic cinematic lighting, crisp focus, high aesthetic quality',
                          },
                          {
                            label: 'Sinematik Film Karesi',
                            text: 'photorealistic cinematic film still, 35mm anamorphic lens, natural skin pores and fabric texture, moody atmospheric lighting, shallow depth of field, ultra-detailed realism',
                          },
                          {
                            label: 'Webtoon / Manhwa',
                            text: 'semi-realistic anime illustration, korean webtoon coloring, glossy painterly shading, delicate thin lineart, luminous detailed eyes, dramatic rim lighting, rich environmental textures',
                          },
                        ]
                    ).map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setConfig({ ...config, stylePrefix: preset.text })}
                        className="rounded border border-slate-700 bg-[#0b0e14] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomPresetCreator((v) => !v);
                        if (!customPresetPrefix.trim()) setCustomPresetPrefix(config.stylePrefix || '');
                        if (!customPresetNegative.trim()) setCustomPresetNegative(config.negativePrompt || '');
                      }}
                      className="rounded border border-sky-500/50 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                    >
                      + Özel Kalıp Oluştur
                    </button>
                  </div>
                </div>

                {(config.customStylePresets?.length ?? 0) > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-sky-400 mr-1">Özel Kalıplarınız:</span>
                    {(config.customStylePresets || []).map((cp) => {
                      const active = config.stylePrefix.trim() === cp.stylePrefix.trim();
                      return (
                        <div
                          key={cp.id}
                          className={`inline-flex items-center rounded border overflow-hidden ${
                            active
                              ? 'border-sky-400 bg-sky-500/25 text-white'
                              : 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                          }`}
                        >
                          <button
                            type="button"
                            title={cp.stylePrefix}
                            onClick={() =>
                              setConfig({
                                ...config,
                                stylePrefix: cp.stylePrefix,
                                negativePrompt: cp.negativePrompt || config.negativePrompt,
                              })
                            }
                            className="px-2.5 py-1 text-[11px] font-medium hover:bg-sky-500/20 cursor-pointer"
                          >
                            {active ? '✓ ' : ''}
                            {cp.label}
                          </button>
                          <button
                            type="button"
                            title="Bu özel kalıbı sil"
                            onClick={() =>
                              setConfig({
                                ...config,
                                customStylePresets: (config.customStylePresets || []).filter((x) => x.id !== cp.id),
                              })
                            }
                            className="border-l border-sky-500/30 px-1.5 py-1 text-[11px] text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showCustomPresetCreator && (
                  <div className="rounded-xl border border-sky-500/40 bg-[#0d111a] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">Yeni Özel Görsel Prompt Kalıbı Oluştur</span>
                      <span className="text-[11px] text-slate-400">Çeşitli kalıplar oluşturup istediğinizde seçebilirsiniz</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={customPresetLabel}
                        onChange={(e) => setCustomPresetLabel(e.target.value)}
                        placeholder="Kalıp Adı (ör. Gotik Karanlık Anime)"
                        className="rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-white"
                      />
                      <input
                        type="text"
                        value={customPresetPrefix}
                        onChange={(e) => setCustomPresetPrefix(e.target.value)}
                        placeholder="Stil Ön Eki (boşsa mevcut Stil Ön Eki kullanılır)"
                        className="md:col-span-2 rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={customPresetNegative}
                      onChange={(e) => setCustomPresetNegative(e.target.value)}
                      placeholder="İsteğe Bağlı Özel Negatif Prompt (boşsa mevcut Negatif Prompt kullanılır)"
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono text-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCustomPresetCreator(false)}
                        className="rounded-lg border border-slate-700 bg-[#111620] px-3 py-1 text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        Kapat
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const label = customPresetLabel.trim();
                          const stylePrefix = (customPresetPrefix.trim() || config.stylePrefix).trim();
                          const negativePrompt = (customPresetNegative.trim() || config.negativePrompt).trim();
                          if (!label || !stylePrefix) return;
                          const list = [...(config.customStylePresets || [])];
                          const idx = list.findIndex((p) => p.label.toLowerCase() === label.toLowerCase());
                          const nextItem = {
                            id: idx >= 0 ? list[idx].id : `custom_${Date.now()}`,
                            label,
                            stylePrefix,
                            negativePrompt,
                          };
                          if (idx >= 0) list[idx] = nextItem;
                          else list.push(nextItem);
                          setConfig({
                            ...config,
                            stylePrefix,
                            negativePrompt,
                            customStylePresets: list,
                          });
                          setCustomPresetLabel('');
                          setShowCustomPresetCreator(false);
                        }}
                        className="rounded-lg bg-sky-500 px-3.5 py-1 font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
                      >
                        Kalıbı Ekle &amp; Seç
                      </button>
                    </div>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={config.stylePrefix}
                  onChange={(e) => setConfig({ ...config, stylePrefix: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                />
                <div className="space-y-1">
                  <label className="text-slate-400">Negatif Prompt</label>
                  <textarea
                    rows={2}
                    value={config.negativePrompt}
                    onChange={(e) => setConfig({ ...config, negativePrompt: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-white"
                  />
                </div>
              </div>
            </div>
              </>
            )}
          </form>
        )}
      </main>
    </div>
  );
}
