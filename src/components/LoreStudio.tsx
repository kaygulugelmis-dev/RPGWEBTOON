import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  buildCharacterCardPngBytes,
  buildDeterministicCharacterCard,
  buildSillyTavernCharacterCardV2,
  buildSillyTavernWorldInfoFile,
  computeLorebookStats,
  countWords,
  createDefaultGuideTemplate,
  estimateTokens,
  normalizeCardMode,
  normalizeSillyTavernEntry,
  parseGuideStructure,
  parseSillyTavernWorldInfoFile,
  sanitizeBookFilename,
  sanitizeCardFilename,
  simulateWorldInfoTriggers,
  ST_POSITION_LABELS,
  ST_ROLE_LABELS,
  ST_SELECTIVE_LOGIC_LABELS,
  type CharacterCardDraft,
  type CharacterCardMode,
  type LinkedStCharacterCard,
  type LorebookRecord,
  type LoreEngineProvider,
  type LoreGenerationMode,
  type LoreGuideTemplate,
  type LorePartState,
  type LoreProject,
  type SillyTavernWorldInfoEntry,
} from '../shared/loreEngine.ts';

type LoreSubTab = 'forge' | 'inspector' | 'library' | 'card' | 'guide';

interface LoreStudioProps {
  sidecarBase: string;
  sidecarReachable: boolean;
}

interface StWorldsMeta {
  found: boolean;
  stRoot: string | null;
  globalSelect: string[];
  wiSettings?: {
    depth: number;
    budget: number;
    recursive: boolean;
  } | null;
}

interface LmModelOption {
  id: string;
  state: string;
}

export function LoreStudio({ sidecarBase, sidecarReachable }: LoreStudioProps) {
  const [subTab, setSubTab] = useState<LoreSubTab>('forge');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);

  // Core data stores
  const [guides, setGuides] = useState<LoreGuideTemplate[]>([createDefaultGuideTemplate()]);
  const [projects, setProjects] = useState<LoreProject[]>([]);
  const [library, setLibrary] = useState<LorebookRecord[]>([]);
  const [stCharacters, setStCharacters] = useState<LinkedStCharacterCard[]>([]);
  const [playerPersonas, setPlayerPersonas] = useState<LinkedStCharacterCard[]>([]);
  const [activePlayerAvatar, setActivePlayerAvatar] = useState('');
  const [stWorldsInfo, setStWorldsInfo] = useState<StWorldsMeta>({ found: false, stRoot: null, globalSelect: [] });
  const [lmModels, setLmModels] = useState<LmModelOption[]>([]);
  const [geminiAvailable, setGeminiAvailable] = useState(false);

  // Character Card Studio state
  const [cardBookId, setCardBookId] = useState('');
  const [cardMode, setCardMode] = useState<CharacterCardMode>('focal');
  const [cardEngine, setCardEngine] = useState<LoreEngineProvider>('lmstudio');
  const [cardLmModel, setCardLmModel] = useState('');
  const [cardConcept, setCardConcept] = useState('');
  const [cardDraft, setCardDraft] = useState<CharacterCardDraft | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [cardPortraitBusy, setCardPortraitBusy] = useState(false);
  const [cardPortraitPreview, setCardPortraitPreview] = useState<{
    pngBase64: string;
    assetFilename: string;
    isClothedRef: boolean;
    durationMs: number;
  } | null>(null);
  const [cardGenPortrait, setCardGenPortrait] = useState(true);
  const [cardAlsoGlobal, setCardAlsoGlobal] = useState(false);
  const [cardLastSaved, setCardLastSaved] = useState<{
    name: string;
    avatarFilename: string;
    linkedWorld: string;
    cardMode?: CharacterCardMode;
  } | null>(null);

  // Active Forge Project state
  const [activeProject, setActiveProject] = useState<LoreProject>(() => {
    const defGuide = createDefaultGuideTemplate();
    const parsed = parseGuideStructure(defGuide.systemPrompt);
    const now = new Date().toISOString();
    return {
      id: `proj_${Date.now()}`,
      title: 'Yeni Evren Lorebook',
      seedPrompt: '',
      language: 'Türkçe',
      engine: 'lmstudio',
      modelName: '',
      mode: 'step',
      guideId: defGuide.id,
      status: 'draft',
      outline: '',
      continuityAnchor: '',
      parts: parsed.sections.map((s) => ({
        index: s.index,
        id: s.id,
        title: s.title,
        instructions: s.instructions,
        status: 'pending',
        content: '',
        summary: '',
        wordCount: 0,
        charCount: 0,
      })),
      compiledBookId: null,
      createdAt: now,
      updatedAt: now,
    };
  });
  const [selectedPartIdx, setSelectedPartIdx] = useState(0);
  const [partCustomHint, setPartCustomHint] = useState('');
  const [showAnchorBox, setShowAnchorBox] = useState(false);

  // Generation control refs
  const [isRunning, setIsRunning] = useState(false);
  const [runStatusText, setRunStatusText] = useState('');
  const [isCompiling, setIsCompiling] = useState(false);
  const [deterministicCompile, setDeterministicCompile] = useState(false);
  const abortRunRef = useRef(false);

  // Inspector state
  const [selectedBookId, setSelectedBookId] = useState<string>('');
  const [inspectorEntries, setInspectorEntries] = useState<SillyTavernWorldInfoEntry[]>([]);
  const [inspectorBookName, setInspectorBookName] = useState('');
  const [inspectorBookDesc, setInspectorBookDesc] = useState('');
  const [selectedEntryUid, setSelectedEntryUid] = useState<number>(0);
  const [entryFilter, setEntryFilter] = useState<'all' | 'constant' | 'triggered' | 'disabled'>('all');
  const [entrySearch, setEntrySearch] = useState('');
  const [simSampleText, setSimSampleText] = useState('');
  const [simRecursive, setSimRecursive] = useState(true);
  const [activatingBookKey, setActivatingBookKey] = useState<string | null>(null);

  // Guide editor state
  const [editingGuideId, setEditingGuideId] = useState<string>('default_omnibus_v1');
  const [guideNameDraft, setGuideNameDraft] = useState('');
  const [guideDescDraft, setGuideDescDraft] = useState('');
  const [guidePromptDraft, setGuidePromptDraft] = useState('');

  // File input refs
  const jsonImportRef = useRef<HTMLInputElement | null>(null);
  const guideImportRef = useRef<HTMLInputElement | null>(null);

  const flash = useCallback((kind: 'ok' | 'err' | 'info', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5200);
  }, []);

  // Backend base resolver: prefer local Sidecar for storage/ST integration when reachable
  const sidecarAliveRef = useRef(sidecarReachable);
  sidecarAliveRef.current = sidecarReachable;

  const loadLoreState = useCallback(async () => {
    setLoading(true);
    try {
      let scData: {
        guides?: LoreGuideTemplate[];
        projects?: LoreProject[];
        library?: LorebookRecord[];
        stWorldsInfo?: StWorldsMeta;
        stCharacters?: LinkedStCharacterCard[];
        playerPersonas?: LinkedStCharacterCard[];
        activePlayerAvatar?: string;
        lmModels?: LmModelOption[];
      } | null = null;
      let srvData: {
        guides?: LoreGuideTemplate[];
        projects?: LoreProject[];
        library?: LorebookRecord[];
        geminiAvailable?: boolean;
      } | null = null;

      try {
        const sr = await fetch('/api/lore/state');
        if (sr.ok) srvData = await sr.json();
      } catch {
        // ignore
      }

      try {
        const cr = await fetch(`${sidecarBase}/v1/lore/state`);
        if (cr.ok) scData = await cr.json();
      } catch {
        // Sidecar may be offline
      }

      setGeminiAvailable(Boolean(srvData?.geminiAvailable));

      if (scData) {
        const loadedGuides = scData.guides?.length ? scData.guides : [createDefaultGuideTemplate()];
        setGuides(loadedGuides);
        setProjects(scData.projects || []);
        setLibrary(scData.library || []);
        setStCharacters(scData.stCharacters || []);
        setPlayerPersonas(scData.playerPersonas || []);
        setActivePlayerAvatar(scData.activePlayerAvatar || '');
        setStWorldsInfo(scData.stWorldsInfo || { found: false, stRoot: null, globalSelect: [] });
        setLmModels(scData.lmModels || []);

        const firstGuide = loadedGuides.find((g) => g.id === editingGuideId) || loadedGuides[0];
        if (firstGuide) {
          setEditingGuideId(firstGuide.id);
          setGuideNameDraft(firstGuide.name);
          setGuideDescDraft(firstGuide.description || '');
          setGuidePromptDraft(firstGuide.systemPrompt);
        }
      } else if (srvData) {
        const loadedGuides = srvData.guides?.length ? srvData.guides : [createDefaultGuideTemplate()];
        setGuides(loadedGuides);
        setProjects(srvData.projects || []);
        setLibrary(srvData.library || []);
        setStWorldsInfo({ found: false, stRoot: null, globalSelect: [] });

        const firstGuide = loadedGuides.find((g) => g.id === editingGuideId) || loadedGuides[0];
        if (firstGuide) {
          setEditingGuideId(firstGuide.id);
          setGuideNameDraft(firstGuide.name);
          setGuideDescDraft(firstGuide.description || '');
          setGuidePromptDraft(firstGuide.systemPrompt);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [sidecarBase, editingGuideId]);

  useEffect(() => {
    loadLoreState();
  }, [loadLoreState]);

  const activeGuide = useMemo(
    () => guides.find((g) => g.id === activeProject.guideId) || guides[0] || createDefaultGuideTemplate(),
    [guides, activeProject.guideId]
  );

  const parsedEditingGuide = useMemo(() => parseGuideStructure(guidePromptDraft), [guidePromptDraft]);

  const totalProjectWords = useMemo(
    () => activeProject.parts.reduce((acc, p) => acc + countWords(p.content), 0),
    [activeProject.parts]
  );

  const approvedCount = useMemo(
    () => activeProject.parts.filter((p) => p.status === 'approved').length,
    [activeProject.parts]
  );

  const filledPartsCount = useMemo(
    () => activeProject.parts.filter((p) => p.content.trim().length > 0).length,
    [activeProject.parts]
  );

  const persistProject = useCallback(
    async (proj: LoreProject) => {
      const payload = { ...proj, guideText: activeGuide.systemPrompt };
      try {
        await fetch('/api/lore/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } catch {
        // ignore server fallback error
      }
      try {
        const scRes = await fetch(`${sidecarBase}/v1/lore/projects`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (scRes.ok) {
          const d = await scRes.json();
          if (Array.isArray(d.projects)) setProjects(d.projects);
          return;
        }
      } catch {
        // sidecar offline
      }
      setProjects((prev) => {
        const idx = prev.findIndex((p) => p.id === proj.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = proj;
          return copy;
        }
        return [proj, ...prev];
      });
    },
    [sidecarBase, activeGuide.systemPrompt]
  );

  const callLoreEndpoint = useCallback(
    async <T,>(pathSuffix: string, body: Record<string, unknown>, engine: LoreEngineProvider): Promise<T> => {
      // Gemini ALWAYS runs via Web Studio Express server (/api/lore/*)
      // Local LM Studio prefers Sidecar (:3847/v1/lore/*) when reachable, falling back to /api/lore/*
      const useSidecar = engine === 'lmstudio' && sidecarAliveRef.current;
      const url = useSidecar ? `${sidecarBase}/v1/lore/${pathSuffix}` : `/api/lore/${pathSuffix}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status} hatası`);
      }
      return data as T;
    },
    [sidecarBase]
  );

  const handleNewProject = () => {
    const parsed = parseGuideStructure(activeGuide.systemPrompt);
    const now = new Date().toISOString();
    const fresh: LoreProject = {
      id: `proj_${Date.now()}`,
      title: 'Yeni Evren Lorebook',
      seedPrompt: '',
      language: 'Türkçe',
      engine: activeProject.engine,
      modelName: activeProject.modelName,
      mode: activeProject.mode,
      guideId: activeGuide.id,
      status: 'draft',
      outline: '',
      continuityAnchor: '',
      parts: parsed.sections.map((s) => ({
        index: s.index,
        id: s.id,
        title: s.title,
        instructions: s.instructions,
        status: 'pending',
        content: '',
        summary: '',
        wordCount: 0,
        charCount: 0,
      })),
      compiledBookId: null,
      createdAt: now,
      updatedAt: now,
    };
    setActiveProject(fresh);
    setSelectedPartIdx(0);
    flash('info', 'Yeni boş evren taslağı oluşturuldu.');
  };

  const handleSwitchGuideForProject = (nextGuideId: string) => {
    const g = guides.find((x) => x.id === nextGuideId);
    if (!g) return;
    const parsed = parseGuideStructure(g.systemPrompt);
    setActiveProject((prev) => {
      const hasGenerated = prev.parts.some((p) => p.content.trim().length > 0);
      if (hasGenerated) {
        return { ...prev, guideId: g.id, updatedAt: new Date().toISOString() };
      }
      return {
        ...prev,
        guideId: g.id,
        parts: parsed.sections.map((s) => ({
          index: s.index,
          id: s.id,
          title: s.title,
          instructions: s.instructions,
          status: 'pending',
          content: '',
          summary: '',
          wordCount: 0,
          charCount: 0,
        })),
        updatedAt: new Date().toISOString(),
      };
    });
    setSelectedPartIdx(0);
  };

  const generateOutlineStep = async (projSnapshot: LoreProject): Promise<LoreProject> => {
    setRunStatusText('Adım 0: Evren İskeleti ve Süreklilik Çıpası üretiliyor...');
    const data = await callLoreEndpoint<{
      outline: string;
      continuityAnchor: string;
      model: string;
    }>(
      'generate-outline',
      {
        worldTitle: projSnapshot.title,
        seedPrompt: projSnapshot.seedPrompt,
        guideId: projSnapshot.guideId,
        guideText: activeGuide.systemPrompt,
        language: projSnapshot.language,
        engine: projSnapshot.engine,
        modelName: projSnapshot.modelName,
      },
      projSnapshot.engine
    );

    const updated: LoreProject = {
      ...projSnapshot,
      outline: data.outline,
      continuityAnchor: data.continuityAnchor,
      status: 'generating',
      updatedAt: new Date().toISOString(),
    };
    setActiveProject(updated);
    await persistProject(updated);
    return updated;
  };

  const generateSinglePart = async (
    projSnapshot: LoreProject,
    partIndex: number,
    options: { expandMode?: boolean; customInstruction?: string; autoApprove?: boolean } = {}
  ): Promise<LoreProject> => {
    const targetPart = projSnapshot.parts[partIndex];
    if (!targetPart) return projSnapshot;

    setSelectedPartIdx(partIndex);
    setRunStatusText(
      options.expandMode
        ? `Kısım ${partIndex + 1}/${projSnapshot.parts.length} genişletiliyor: ${targetPart.title}`
        : `Kısım ${partIndex + 1}/${projSnapshot.parts.length} yazılıyor: ${targetPart.title}`
    );

    const markGenerating: LoreProject = {
      ...projSnapshot,
      status: 'generating',
      parts: projSnapshot.parts.map((p, idx) =>
        idx === partIndex ? { ...p, status: 'generating', error: undefined } : p
      ),
    };
    setActiveProject(markGenerating);

    const previousSummaries = markGenerating.parts
      .filter((p) => p.index < partIndex && (p.summary || p.content))
      .map((p) => ({
        index: p.index,
        title: p.title,
        summary: p.summary || p.content.slice(0, 600),
      }));

    try {
      const data = await callLoreEndpoint<{
        content: string;
        summary: string;
        anchorDelta?: string;
        wordCount: number;
        charCount: number;
      }>(
        'generate-part',
        {
          worldTitle: markGenerating.title,
          seedPrompt: markGenerating.seedPrompt,
          guideId: markGenerating.guideId,
          guideText: activeGuide.systemPrompt,
          partIndex,
          continuityAnchor: markGenerating.continuityAnchor,
          previousSummaries,
          existingContent: options.expandMode ? targetPart.content : '',
          expandMode: Boolean(options.expandMode),
          customInstruction: options.customInstruction || '',
          language: markGenerating.language,
          engine: markGenerating.engine,
          modelName: markGenerating.modelName,
        },
        markGenerating.engine
      );

      const nextAnchor = data.anchorDelta
        ? `${markGenerating.continuityAnchor}\n\n[Kısım ${partIndex + 1} Ekleri]\n${data.anchorDelta}`.trim()
        : markGenerating.continuityAnchor;

      const nextStatus: LorePartState['status'] = options.autoApprove ? 'approved' : 'awaiting_approval';
      const nextParts = markGenerating.parts.map((p, idx) =>
        idx === partIndex
          ? {
              ...p,
              status: nextStatus,
              content: data.content,
              summary: data.summary,
              wordCount: data.wordCount,
              charCount: data.charCount,
              error: undefined,
              updatedAt: new Date().toISOString(),
            }
          : p
      );

      const allDone = nextParts.every((p) => p.status === 'approved');
      const updated: LoreProject = {
        ...markGenerating,
        continuityAnchor: nextAnchor,
        parts: nextParts,
        status: allDone ? 'completed' : options.autoApprove ? 'generating' : 'awaiting_approval',
        updatedAt: new Date().toISOString(),
      };
      setActiveProject(updated);
      await persistProject(updated);
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const failed: LoreProject = {
        ...markGenerating,
        status: 'awaiting_approval',
        parts: markGenerating.parts.map((p, idx) =>
          idx === partIndex ? { ...p, status: 'error', error: msg } : p
        ),
      };
      setActiveProject(failed);
      await persistProject(failed);
      throw err;
    }
  };

  const handleStartOrContinueGeneration = async () => {
    if (!activeProject.seedPrompt.trim()) {
      flash('err', 'Önce bir başlangıç cümlesi (Evren Tohumu) yazmalısınız.');
      return;
    }
    abortRunRef.current = false;
    setIsRunning(true);
    try {
      let current = activeProject;
      if (!current.continuityAnchor.trim()) {
        current = await generateOutlineStep(current);
      }

      if (abortRunRef.current) {
        flash('info', 'Üretim duraklatıldı. Kaldığınız yerden devam edebilirsiniz.');
        return;
      }

      const nextPendingIdx = current.parts.findIndex((p) => p.status === 'pending' || p.status === 'error');
      if (nextPendingIdx < 0) {
        flash('ok', 'Tüm kısımlar üretildi! Şimdi SillyTavern World Info JSON olarak derleyebilirsiniz.');
        return;
      }

      if (current.mode === 'step') {
        await generateSinglePart(current, nextPendingIdx, { autoApprove: false });
        flash('ok', `Kısım ${nextPendingIdx + 1} üretildi. İnceleyip düzenleyebilir, ardından onaylayarak sonraki kısıma geçebilirsiniz.`);
      } else {
        for (let i = nextPendingIdx; i < current.parts.length; i++) {
          if (abortRunRef.current) {
            flash('info', `Kısım ${i} sonrasında duraklatıldı. İstediğiniz zaman devam edebilirsiniz.`);
            break;
          }
          if (current.parts[i].status === 'approved') continue;
          current = await generateSinglePart(current, i, { autoApprove: true });
        }
        if (!abortRunRef.current) {
          flash('ok', `${current.parts.length} kısmın tamamı limitsiz olarak üretildi!`);
        }
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunning(false);
      setRunStatusText('');
    }
  };

  const handleApproveAndNext = async (partIndex: number) => {
    const approvedProject: LoreProject = {
      ...activeProject,
      parts: activeProject.parts.map((p, idx) =>
        idx === partIndex
          ? {
              ...p,
              status: 'approved',
              wordCount: countWords(p.content),
              charCount: p.content.length,
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
      updatedAt: new Date().toISOString(),
    };
    const nextIdx = approvedProject.parts.findIndex((p, idx) => idx > partIndex && p.status !== 'approved');
    if (nextIdx < 0) {
      approvedProject.status = 'completed';
      setActiveProject(approvedProject);
      await persistProject(approvedProject);
      flash('ok', 'Tüm kısımlar onaylandı! Şimdi SillyTavern Lorebook olarak derleyebilirsiniz.');
      return;
    }

    setActiveProject(approvedProject);
    await persistProject(approvedProject);
    abortRunRef.current = false;
    setIsRunning(true);
    try {
      await generateSinglePart(approvedProject, nextIdx, { autoApprove: false });
      flash('ok', `Kısım ${nextIdx + 1} hazır. Onayınız bekleniyor.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunning(false);
      setRunStatusText('');
    }
  };

  const handleSinglePartAction = async (partIndex: number, expandMode: boolean) => {
    if (!activeProject.seedPrompt.trim()) {
      flash('err', 'Önce başlangıç cümlesini girin.');
      return;
    }
    setIsRunning(true);
    try {
      let current = activeProject;
      if (!current.continuityAnchor.trim()) {
        current = await generateOutlineStep(current);
      }
      await generateSinglePart(current, partIndex, {
        expandMode,
        customInstruction: partCustomHint,
        autoApprove: false,
      });
      setPartCustomHint('');
      flash('ok', expandMode ? `Kısım ${partIndex + 1} genişletildi.` : `Kısım ${partIndex + 1} yeniden üretildi.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : String(err));
    } finally {
      setIsRunning(false);
      setRunStatusText('');
    }
  };

  const handleCompileToSillyTavern = async () => {
    const filled = activeProject.parts.filter((p) => p.content.trim().length > 0);
    if (!filled.length) {
      flash('err', 'Derlemek için en az bir dolu lore bölümü bulunmalıdır.');
      return;
    }
    setIsCompiling(true);
    setRunStatusText(`SillyTavern World Info JSON derleniyor (${filled.length} bölüm)...`);
    try {
      const data = await callLoreEndpoint<{
        book: LorebookRecord;
        stFilePath?: string | null;
      }>(
        'compile',
        {
          bookName: activeProject.title,
          worldTitle: activeProject.title,
          description: `${filled.length} kısımlı Master Omnibus Lore Bible`,
          seedPrompt: activeProject.seedPrompt,
          projectId: activeProject.id,
          guideId: activeProject.guideId,
          guideText: activeGuide.systemPrompt,
          parts: filled.map((p) => ({ index: p.index, title: p.title, content: p.content })),
          engine: activeProject.engine,
          modelName: activeProject.modelName,
          deterministicOnly: deterministicCompile,
          writeToST: true,
        },
        activeProject.engine
      );

      // Mirror compiled book to Sidecar if Gemini was used while Sidecar is alive
      if (activeProject.engine === 'gemini' && sidecarAliveRef.current && data.book) {
        try {
          await fetch(`${sidecarBase}/v1/lore/library`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...data.book, syncToST: true }),
          });
        } catch {
          // ignore
        }
      }

      const nextProj: LoreProject = {
        ...activeProject,
        status: 'compiled',
        compiledBookId: data.book.id,
        updatedAt: new Date().toISOString(),
      };
      setActiveProject(nextProj);
      await persistProject(nextProj);
      await loadLoreState();

      openBookInInspector(data.book);
      flash(
        'ok',
        `"${data.book.bookName}" ${data.book.entryCount} SillyTavern World Info girdisine derlendi! Denetleyip tek tıkla aktif edebilirsiniz.`
      );
    } catch (err) {
      flash('err', err instanceof Error ? err.message : String(err));
    } finally {
      setIsCompiling(false);
      setRunStatusText('');
    }
  };

  const openBookInInspector = (book: LorebookRecord) => {
    setSelectedBookId(book.id);
    setInspectorBookName(book.bookName);
    setInspectorBookDesc(book.description || '');
    const normalized = (book.entries || []).map((e, idx) => normalizeSillyTavernEntry(e, idx));
    setInspectorEntries(normalized);
    setSelectedEntryUid(normalized[0]?.uid ?? 0);
    setSubTab('inspector');
  };

  const handleSaveInspectorBook = async () => {
    const cleanName = sanitizeBookFilename(inspectorBookName || 'Yeni_Lorebook');
    const reindexed = inspectorEntries.map((e, idx) => normalizeSillyTavernEntry({ ...e, uid: idx, displayIndex: idx }, idx));
    const stats = computeLorebookStats(reindexed);
    const payload = {
      id: selectedBookId || `book_${Date.now()}`,
      bookName: cleanName,
      description: inspectorBookDesc,
      entries: reindexed,
      syncToST: true,
    };

    try {
      let savedBook: LorebookRecord | null = null;
      if (sidecarAliveRef.current) {
        const res = await fetch(`${sidecarBase}/v1/lore/library`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d?.error || 'Sidecar kayıt hatası');
        savedBook = d.book;
        if (Array.isArray(d.library)) setLibrary(d.library);
      }
      const srvRes = await fetch('/api/lore/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (srvRes.ok && !savedBook) {
        const d = await srvRes.json();
        savedBook = d.book;
        if (Array.isArray(d.library)) setLibrary(d.library);
      }
      setInspectorEntries(reindexed);
      if (savedBook) setSelectedBookId(savedBook.id);
      flash('ok', `"${cleanName}" (${stats.entryCount} girdi) kütüphaneye kaydedildi.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : String(err));
    }
  };

  const handleActivateInSillyTavern = async (
    book: { id?: string; bookName: string; description?: string; entries: SillyTavernWorldInfoEntry[] },
    mode: 'exclusive' | 'add' | 'remove'
  ) => {
    const key = `${book.bookName}_${mode}`;
    setActivatingBookKey(key);
    try {
      const res = await fetch(`${sidecarBase}/v1/lore/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: book.id,
          bookName: book.bookName,
          description: book.description || '',
          entries: book.entries,
          mode,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Sidecar HTTP ${res.status}`);
      }
      if (Array.isArray(data.library)) setLibrary(data.library);
      if (data.stWorldsInfo) setStWorldsInfo(data.stWorldsInfo);
      if (mode === 'remove') {
        flash('info', `"${book.bookName}" SillyTavern Global World Info listesinden çıkarıldı.`);
      } else {
        flash(
          'ok',
          `"${book.bookName}" SillyTavern'e gömüldü ve Global World Info olarak aktif edildi! (SillyTavern açıksa sayfayı yenilemeniz yeterlidir.)`
        );
      }
    } catch (err) {
      flash(
        'err',
        `SillyTavern aktivasyonu için yerel Sidecar (:3847) açık olmalıdır: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setActivatingBookKey(null);
    }
  };

  const handleDownloadStJson = (bookName: string, entries: SillyTavernWorldInfoEntry[]) => {
    const payload = buildSillyTavernWorldInfoFile(entries);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeBookFilename(bookName)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportStJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const entries = parseSillyTavernWorldInfoFile(parsed);
      if (!entries.length) {
        flash('err', 'Geçerli SillyTavern World Info girdisi bulunamadı.');
        return;
      }
      const bookName = sanitizeBookFilename(file.name.replace(/\.json$/i, ''));
      const payload = {
        bookName,
        description: `JSON dosyasından içe aktarıldı (${file.name})`,
        sourceOrigin: 'imported',
        entries,
        syncToST: true,
      };
      if (sidecarAliveRef.current) {
        await fetch(`${sidecarBase}/v1/lore/library`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      await fetch('/api/lore/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      await loadLoreState();
      flash('ok', `"${bookName}" (${entries.length} girdi) Lore Kütüphanesine eklendi.`);
    } catch (err) {
      flash('err', `JSON içe aktarma hatası: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteBook = async (book: LorebookRecord) => {
    try {
      if (sidecarAliveRef.current) {
        await fetch(`${sidecarBase}/v1/lore/library/${encodeURIComponent(book.id)}?removeFromST=1`, { method: 'DELETE' });
      }
      await fetch(`/api/lore/library/${encodeURIComponent(book.id)}`, { method: 'DELETE' });
      await loadLoreState();
      flash('info', `"${book.bookName}" kütüphaneden silindi.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : String(err));
    }
  };

  const handleDuplicateBook = async (book: LorebookRecord) => {
    const copyName = `${book.bookName}_Kopya`;
    const payload = {
      bookName: copyName,
      description: book.description,
      seedPrompt: book.seedPrompt,
      sourceOrigin: book.sourceOrigin,
      entries: book.entries,
      syncToST: true,
    };
    if (sidecarAliveRef.current) {
      await fetch(`${sidecarBase}/v1/lore/library`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
    await fetch('/api/lore/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    await loadLoreState();
    flash('ok', `"${copyName}" kopyası oluşturuldu.`);
  };

  const handleSaveGuide = async (asNew = false) => {
    if (!guidePromptDraft.trim()) {
      flash('err', 'Rehber metni boş olamaz.');
      return;
    }
    const payload = {
      id: asNew ? `guide_${Date.now()}` : editingGuideId,
      name: asNew ? `${guideNameDraft.trim() || 'Özel Rehber'} (Kopya)` : (guideNameDraft.trim() || 'Özel Lore Rehberi'),
      description: guideDescDraft.trim(),
      systemPrompt: guidePromptDraft,
    };
    try {
      let savedGuides: LoreGuideTemplate[] | null = null;
      let savedGuide: LoreGuideTemplate | null = null;
      if (sidecarAliveRef.current) {
        const scRes = await fetch(`${sidecarBase}/v1/lore/guides`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (scRes.ok) {
          const d = await scRes.json();
          savedGuides = d.guides;
          savedGuide = d.guide;
        }
      }
      const sr = await fetch('/api/lore/guides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (sr.ok) {
        const d = await sr.json();
        if (!savedGuides) savedGuides = d.guides;
        if (!savedGuide) savedGuide = d.guide;
      }
      if (savedGuides) setGuides(savedGuides);
      if (savedGuide) {
        setEditingGuideId(savedGuide.id);
        setGuideNameDraft(savedGuide.name);
      }
      flash('ok', `Lore rehberi kaydedildi (${parsedEditingGuide.sections.length} bölüm algılandı).`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : String(err));
    }
  };

  const handleResetDefaultGuide = async () => {
    const payload = { resetDefault: true };
    if (sidecarAliveRef.current) {
      await fetch(`${sidecarBase}/v1/lore/guides`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    }
    await fetch('/api/lore/guides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const def = createDefaultGuideTemplate();
    setEditingGuideId(def.id);
    setGuideNameDraft(def.name);
    setGuideDescDraft(def.description);
    setGuidePromptDraft(def.systemPrompt);
    await loadLoreState();
    flash('info', 'Varsayılan Master Omnibus 10 Kısım / 50 Madde rehberi geri yüklendi.');
  };

  const handleImportGuideFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setGuidePromptDraft(text);
    if (!guideNameDraft || editingGuideId === 'default_omnibus_v1') {
      setGuideNameDraft(file.name.replace(/\.(txt|md)$/i, ''));
    }
    flash('ok', `"${file.name}" rehber editörüne yüklendi — kaydetmeyi unutmayın.`);
  };

  const handleExportGuideTxt = () => {
    const blob = new Blob([guidePromptDraft], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeBookFilename(guideNameDraft || 'lore_rehberi')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Character Card Studio handlers
  const activeCardBook = useMemo(
    () => library.find((b) => b.id === cardBookId) || library.find((b) => b.id === selectedBookId) || library[0] || null,
    [library, cardBookId, selectedBookId]
  );

  const loadExistingCardToEditor = (existing: LinkedStCharacterCard, forceMode?: CharacterCardMode) => {
    const matchBook = library.find(
      (b) => sanitizeBookFilename(b.bookName).toLowerCase() === sanitizeBookFilename(existing.linkedWorld || '').toLowerCase()
    );
    if (matchBook) setCardBookId(matchBook.id);
    const resolvedMode = normalizeCardMode(forceMode || existing.cardMode || 'focal');
    setCardMode(resolvedMode);
    setCardPortraitPreview(null);
    setCardDraft({
      name: existing.name,
      cardMode: resolvedMode,
      description: existing.description || '',
      personality: existing.personality || '',
      scenario: existing.scenario || '',
      first_mes: existing.first_mes || '',
      alternate_greetings: existing.alternate_greetings || [],
      mes_example: existing.mes_example || '',
      system_prompt: existing.system_prompt || '',
      post_history_instructions: existing.post_history_instructions || '',
      creator_notes: existing.creator_notes || '',
      tags: existing.tags || ['WebtoonRPG', 'LoreForge'],
      gender_tag: existing.genderTag || existing.gender_tag || '1girl',
      visual_base_tags: existing.visualBaseTags || existing.visual_base_tags || '',
      visual_body_details: existing.visualBodyDetails || existing.visual_body_details || '',
      initial_outfit_label: existing.initialOutfitLabel || existing.initial_outfit_label || 'Başlangıç Takımı',
      initial_wear_pieces: existing.initialWearPieces || existing.initial_wear_pieces || [],
      clothed_ref_asset_file: existing.clothedRefAssetFile || existing.clothed_ref_asset_file || '',
      visual_portrait_prompt: existing.visualPortraitPrompt || existing.visual_portrait_prompt || '',
    });
    setCardLastSaved({
      name: existing.name,
      avatarFilename: existing.avatarFilename,
      linkedWorld: existing.linkedWorld,
      cardMode: resolvedMode,
    });
    setSubTab('card');
  };

  const openBookInCardStudio = (book: LorebookRecord) => {
    setCardBookId(book.id);
    setCardLastSaved(null);
    setCardPortraitPreview(null);
    const existing = stCharacters.find(
      (c) => sanitizeBookFilename(c.linkedWorld || '').toLowerCase() === sanitizeBookFilename(book.bookName).toLowerCase()
    );
    if (existing) {
      loadExistingCardToEditor(existing);
      return;
    }
    setCardDraft(null);
    setSubTab('card');
  };

  const handleGenerateCharacterCard = async (deterministic: boolean) => {
    const book = activeCardBook;
    if (!book) {
      flash('err', 'Önce bir Lorebook seçin veya derleyin.');
      return;
    }
    setCardPortraitPreview(null);
    setCardLastSaved(null);
    if (deterministic) {
      const fast = buildDeterministicCharacterCard({
        bookName: book.bookName,
        entries: book.entries,
        seedPrompt: book.seedPrompt,
        cardMode,
        characterConcept: cardConcept,
      });
      setCardDraft(fast);
      flash('ok', 'Hızlı kart taslağı hazır — dilediğiniz alanı düzenleyip Krea 2 görselini çizebilirsiniz.');
      return;
    }
    setCardBusy(true);
    try {
      const useSidecar = cardEngine === 'lmstudio' && sidecarAliveRef.current;
      const url = useSidecar ? `${sidecarBase}/v1/lore/character-card/generate` : '/api/lore/character-card/generate';
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: book.id,
          bookName: book.bookName,
          entries: book.entries,
          seedPrompt: book.seedPrompt,
          cardMode,
          characterConcept: cardConcept,
          engine: cardEngine,
          modelName: cardEngine === 'lmstudio' ? cardLmModel : '',
          deterministic: false,
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || `HTTP ${r.status}`);
      setCardDraft(data.draft);
      flash(data.warning ? 'info' : 'ok', data.warning || 'LLM rol kartı taslağı oluşturuldu! Krea 2 ile giyinik görsel çizip kaydedebilirsiniz.');
    } catch (err) {
      flash('err', `Taslak oluşturulamadı: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCardBusy(false);
    }
  };

  const handleGenerateCardPortrait = async () => {
    const book = activeCardBook;
    if (!book || !cardDraft) return;
    if (!sidecarAliveRef.current) {
      flash('err', 'Krea 2 ile kart görseli üretmek için yerel Sidecar (:3847) ve ComfyUI açık olmalıdır.');
      return;
    }
    setCardPortraitBusy(true);
    flash('info', 'Krea 2 görseli çiziyor (tamamlanana kadar kart kaydedilmez, lütfen bekleyin)...');
    try {
      const r = await fetch(`${sidecarBase}/v1/lore/character-card/portrait`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookName: book.bookName,
          card: { ...cardDraft, cardMode },
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || `HTTP ${r.status}`);
      setCardPortraitPreview({
        pngBase64: data.pngBase64,
        assetFilename: data.assetFilename || '',
        isClothedRef: Boolean(data.isClothedRef),
        durationMs: Number(data.durationMs || 0),
      });
      if (data.assetFilename) {
        setCardDraft((prev) => (prev ? { ...prev, clothed_ref_asset_file: data.assetFilename } : prev));
      }
      flash('ok', `Krea 2 görseli hazır! (${Math.round((data.durationMs || 0) / 1000)} sn) Şimdi SillyTavern’a kaydedebilirsiniz.`);
    } catch (err) {
      flash('err', `Krea 2 görsel hatası: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCardPortraitBusy(false);
    }
  };

  const handleSaveCharacterCardToST = async () => {
    const book = activeCardBook;
    if (!book || !cardDraft) return;
    if (!sidecarAliveRef.current) {
      handleDownloadCardPng();
      flash('info', 'Yerel Sidecar çevrimdışı olduğu için kart .PNG olarak indirildi; SillyTavern’de Karakter İçe Aktar ile yükleyebilirsiniz.');
      return;
    }
    const hasPreview = Boolean(cardPortraitPreview?.pngBase64);
    const shouldGeneratePortrait = !hasPreview && cardGenPortrait;
    setCardBusy(true);
    if (shouldGeneratePortrait) {
      flash('info', 'Krea 2 görseli çiziyor ve tamamlandığında kartı kaydedecek — lütfen bekleyin...');
    }
    try {
      const payloadCard: CharacterCardDraft = {
        ...cardDraft,
        cardMode,
        clothed_ref_asset_file: cardPortraitPreview?.assetFilename || cardDraft.clothed_ref_asset_file || '',
      };
      const r = await fetch(`${sidecarBase}/v1/lore/character-card/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: book.id,
          bookName: book.bookName,
          entries: book.entries,
          card: payloadCard,
          pregeneratedAssetFilename: cardPortraitPreview?.assetFilename || '',
          customPngBase64: cardPortraitPreview?.pngBase64 || '',
          generatePortrait: shouldGeneratePortrait,
          alsoActivateGlobal: cardAlsoGlobal,
          globalMode: 'exclusive',
          activateAsPlayer: true,
        }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || `HTTP ${r.status}`);
      setCardLastSaved(data.saved);
      await loadLoreState();
      if (cardMode === 'player') {
        flash('ok', `Oyuncu kartı kaydedildi ve SillyTavern aktif {{user}} yapıldı: ${data.saved.name}`);
      } else {
        flash(
          'ok',
          data.portraitGenerated
            ? `Krea 2 giyinik görseliyle kart kaydedildi (${data.saved.name}) — hikâyenin 1. turunda tekrar çizilmeyecek!`
            : `SillyTavern karakter kartı kaydedildi ve "${book.bookName}" Lorebook'una bağlandı: ${data.saved.name}`
        );
      }
    } catch (err) {
      flash('err', `ST kayıt hatası: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCardBusy(false);
    }
  };

  const handleActivatePlayerPersona = async (avatarFilename: string, linkedWorld?: string) => {
    if (!sidecarAliveRef.current) return;
    setCardBusy(true);
    try {
      const r = await fetch(`${sidecarBase}/v1/lore/player-persona/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarFilename, linkedWorld: linkedWorld || '' }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || `HTTP ${r.status}`);
      await loadLoreState();
      flash('ok', `SillyTavern aktif oyuncu ({{user}}) ayarlandı: ${data.activated?.name || avatarFilename}`);
    } catch (err) {
      flash('err', `Oyuncu aktivasyon hatası: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCardBusy(false);
    }
  };

  const handleDownloadCardPng = () => {
    if (!cardDraft || !activeCardBook) return;
    const v2 = buildSillyTavernCharacterCardV2(cardDraft, activeCardBook.bookName);
    const pngBytes = buildCharacterCardPngBytes(v2, `${cardDraft.name}:${activeCardBook.bookName}`);
    const blob = new Blob([pngBytes.buffer as ArrayBuffer], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeCardFilename(cardDraft.name)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCardJson = () => {
    if (!cardDraft || !activeCardBook) return;
    const v2 = buildSillyTavernCharacterCardV2(cardDraft, activeCardBook.bookName);
    const blob = new Blob([JSON.stringify(v2, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeCardFilename(cardDraft.name)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Inspector computed values
  const filteredEntries = useMemo(() => {
    const q = entrySearch.trim().toLocaleLowerCase('tr-TR');
    return inspectorEntries.filter((e) => {
      if (entryFilter === 'constant' && !e.constant) return false;
      if (entryFilter === 'triggered' && (e.constant || e.disable)) return false;
      if (entryFilter === 'disabled' && !e.disable) return false;
      if (q) {
        const hay = `${e.comment} ${e.key.join(' ')} ${e.keysecondary.join(' ')} ${e.group} ${e.content}`.toLocaleLowerCase('tr-TR');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inspectorEntries, entryFilter, entrySearch]);

  const activeEntry = useMemo(
    () => inspectorEntries.find((e) => e.uid === selectedEntryUid) || filteredEntries[0] || null,
    [inspectorEntries, selectedEntryUid, filteredEntries]
  );

  const inspectorStats = useMemo(() => computeLorebookStats(inspectorEntries), [inspectorEntries]);

  const triggerSimResult = useMemo(() => {
    if (!simSampleText.trim() || !inspectorEntries.length) return null;
    return simulateWorldInfoTriggers(inspectorEntries, simSampleText, {
      recursive: simRecursive,
      maxRecursionSteps: 3,
    });
  }, [inspectorEntries, simSampleText, simRecursive]);

  const updateActiveEntry = (patch: Partial<SillyTavernWorldInfoEntry>) => {
    if (!activeEntry) return;
    setInspectorEntries((prev) =>
      prev.map((e) => (e.uid === activeEntry.uid ? { ...e, ...patch } : e))
    );
  };

  const handleAddBlankEntry = () => {
    const nextUid = inspectorEntries.length;
    const blank = normalizeSillyTavernEntry(
      {
        uid: nextUid,
        comment: `Yeni Girdi #${nextUid + 1}`,
        content: '',
        key: ['anahtar'],
        constant: false,
        position: 1,
        order: 300,
        sticky: 3,
      },
      nextUid
    );
    setInspectorEntries((prev) => [...prev, blank]);
    setSelectedEntryUid(nextUid);
  };

  const handleDeleteEntry = (uid: number) => {
    setInspectorEntries((prev) => {
      const next = prev
        .filter((e) => e.uid !== uid)
        .map((e, idx) => ({ ...e, uid: idx, displayIndex: idx }));
      setSelectedEntryUid(next[0]?.uid ?? 0);
      return next;
    });
  };

  const selectedPart = activeProject.parts[selectedPartIdx] || activeProject.parts[0];

  return (
    <div className="space-y-6">
      {/* Top Studio Header & Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">Lore Stüdyo &amp; SillyTavern World Info</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Çıktı limitsiz çok parçalı Master Omnibus üretimi</span>
            <span aria-hidden="true">·</span>
            <span>{library.length} kayıtlı Lorebook</span>
            <span aria-hidden="true">·</span>
            <span className={stWorldsInfo.found ? 'text-emerald-400' : 'text-amber-400'}>
              {stWorldsInfo.found
                ? `SillyTavern bağlı (${stWorldsInfo.globalSelect.length} aktif global kitap)`
                : 'Yerel Sidecar bağlantısı bekleniyor (JSON indirme aktif)'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#111620] p-1 border border-slate-800">
          {(
            [
              { id: 'forge', label: 'Üretim Atölyesi' },
              { id: 'inspector', label: `ST Denetleyici (${inspectorEntries.length})` },
              { id: 'library', label: `Lore Kütüphanesi (${library.length})` },
              { id: 'card', label: `ST Karakter Kartı (${stCharacters.length})` },
              { id: 'guide', label: 'Sistem Rehberi' },
            ] as Array<{ id: LoreSubTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                subTab === item.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Notice Banner */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${
            notice.kind === 'ok'
              ? 'border-emerald-800 bg-emerald-950/40 text-emerald-200'
              : notice.kind === 'err'
                ? 'border-red-800 bg-red-950/40 text-red-200'
                : 'border-sky-800 bg-sky-950/40 text-sky-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="cursor-pointer text-xs opacity-70 hover:opacity-100"
          >
            Kapat
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 1: LORE FORGE (UNLIMITED MULTI-PART GENERATION)            */}
      {/* ================================================================= */}
      {subTab === 'forge' && (
        <div className="space-y-6">
          {/* Setup & Engine Control Surface */}
          <div className="rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-medium text-slate-400">Kayıtlı Taslak:</label>
                <select
                  value={projects.some((p) => p.id === activeProject.id) ? activeProject.id : ''}
                  onChange={(e) => {
                    const found = projects.find((p) => p.id === e.target.value);
                    if (found) {
                      setActiveProject(found);
                      setSelectedPartIdx(0);
                    }
                  }}
                  className="rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200"
                >
                  <option value="">Mevcut Çalışma: {activeProject.title}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.parts.filter((x) => x.content).length}/{p.parts.length} bölüm)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleNewProject}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Yeni Evren
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                <span>{filledPartsCount}/{activeProject.parts.length} bölüm dolu</span>
                <span aria-hidden="true">·</span>
                <span>{approvedCount} onaylı</span>
                <span aria-hidden="true">·</span>
                <span>{totalProjectWords.toLocaleString('tr-TR')} kelime</span>
                <span aria-hidden="true">·</span>
                <span>~{Math.ceil(totalProjectWords * 1.65).toLocaleString('tr-TR')} tok</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-1.5">
                <label className="block text-xs font-medium text-slate-400">Lorebook / Evren Adı</label>
                <input
                  type="text"
                  value={activeProject.title}
                  onChange={(e) => setActiveProject((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Örn: Eldoria_Golgeleri"
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="lg:col-span-3 space-y-1.5">
                <label className="block text-xs font-medium text-slate-400">Dil Modeli Motoru</label>
                <select
                  value={activeProject.engine}
                  onChange={(e) =>
                    setActiveProject((prev) => ({ ...prev, engine: e.target.value as LoreEngineProvider }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                >
                  <option value="lmstudio">Yerel LM Studio (Varsayılan · Sansürsüz)</option>
                  <option value="gemini">
                    Gemini API (gemini-4-hydrogen){geminiAvailable ? '' : ' — API Anahtarı Gerekli'}
                  </option>
                </select>
              </div>

              <div className="lg:col-span-3 space-y-1.5">
                <label className="block text-xs font-medium text-slate-400">
                  {activeProject.engine === 'lmstudio' ? 'LM Studio Modeli' : 'Gemini Modeli'}
                </label>
                {activeProject.engine === 'lmstudio' ? (
                  <select
                    value={activeProject.modelName}
                    onChange={(e) => setActiveProject((prev) => ({ ...prev, modelName: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">Otomatik (Yüklü Aktif Model)</option>
                    {lmModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id} {m.state === 'loaded' ? '(Yüklü)' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    readOnly
                    value="gemini-4-hydrogen (Sunucu Proxy)"
                    className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-3 py-2 text-sm text-slate-400"
                  />
                )}
              </div>

              <div className="lg:col-span-2 space-y-1.5">
                <label className="block text-xs font-medium text-slate-400">Üretim Kipi</label>
                <div className="grid grid-cols-2 rounded-lg border border-slate-700 bg-[#0b0e14] p-0.5">
                  <button
                    type="button"
                    onClick={() => setActiveProject((prev) => ({ ...prev, mode: 'step' }))}
                    className={`cursor-pointer rounded-md py-1.5 text-xs font-medium transition-colors ${
                      activeProject.mode === 'step' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Adım Adım
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveProject((prev) => ({ ...prev, mode: 'auto' }))}
                    className={`cursor-pointer rounded-md py-1.5 text-xs font-medium transition-colors ${
                      activeProject.mode === 'auto' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Otomatik
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-8 space-y-1.5">
                <label className="block text-xs font-medium text-slate-400">
                  Evren Tohumu (Yalnızca Evren · Kahraman veya Açılış Olayı Yazmadan)
                </label>
                <textarea
                  rows={3}
                  value={activeProject.seedPrompt}
                  onChange={(e) => setActiveProject((prev) => ({ ...prev, seedPrompt: e.target.value }))}
                  placeholder="Yalnızca evreni, coğrafyayı, güç/büyü yasalarını ve fraksiyonları tanımlayın (karakteri sonra ST Karakter Kartı sekmesinde ekleyeceksiniz). Örn: Büyünün kan ve borçla ödendiği, demir loncalarının kıyı şehirlerini yönettiği, kadim engizisyonun yasak kalıntıları avladığı karanlık feodal evren..."
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="lg:col-span-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-400">Aktif Sistem Rehberi</label>
                  <button
                    type="button"
                    onClick={() => setSubTab('guide')}
                    className="cursor-pointer text-xs text-sky-400 hover:underline"
                  >
                    Rehberi Düzenle
                  </button>
                </div>
                <select
                  value={activeProject.guideId}
                  onChange={(e) => handleSwitchGuideForProject(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                >
                  {guides.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500">
                  Bu rehberden {activeProject.parts.length} ayrı limitsiz üretim bölümü algılandı.
                </p>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
              <div className="flex flex-wrap items-center gap-2.5">
                {!isRunning ? (
                  <button
                    type="button"
                    onClick={handleStartOrContinueGeneration}
                    disabled={isCompiling}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {filledPartsCount === 0
                      ? activeProject.mode === 'auto'
                        ? `Tüm ${activeProject.parts.length} Bölümü Otomatik Üret`
                        : 'Planı ve 1. Bölümü Üret'
                      : activeProject.mode === 'auto'
                        ? 'Kalan Bölümleri Otomatik Tamamla'
                        : 'Sonraki Bölümü Üret'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      abortRunRef.current = true;
                      setRunStatusText('Mevcut bölüm bittiğinde duraklatılacak...');
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Duraklat
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowAnchorBox((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Süreklilik Çıpası {activeProject.continuityAnchor ? '(Hazır)' : '(Boş)'}
                </button>

                <button
                  type="button"
                  onClick={() => persistProject(activeProject).then(() => flash('ok', 'Taslak kaydedildi.'))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  <Save className="h-3.5 w-3.5" />
                  Taslağı Kaydet
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={deterministicCompile}
                    onChange={(e) => setDeterministicCompile(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  Hızlı yerel derleme (LLM beklemeden)
                </label>
                <button
                  type="button"
                  onClick={handleCompileToSillyTavern}
                  disabled={isRunning || isCompiling || filledPartsCount === 0}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                >
                  <Zap className="h-3.5 w-3.5" />
                  {isCompiling ? 'Derleniyor...' : 'SillyTavern Lorebook’a Derle'}
                </button>
              </div>
            </div>

            {runStatusText && (
              <div className="flex items-center gap-2 rounded-lg border border-sky-800/60 bg-sky-950/30 px-3 py-2 text-xs text-sky-200">
                <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>{runStatusText}</span>
              </div>
            )}

            {/* Collapsible Continuity Anchor Editor */}
            {showAnchorBox && (
              <div className="space-y-2 border-t border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Süreklilik Çıpası (Tüm kısımlara aktarılan kilitli devletler, kurumlar, coğrafya ve evren yasaları)
                  </span>
                  <button
                    type="button"
                    disabled={isRunning || !activeProject.seedPrompt.trim()}
                    onClick={async () => {
                      setIsRunning(true);
                      try {
                        await generateOutlineStep(activeProject);
                        flash('ok', 'Süreklilik çıpası yeniden üretildi.');
                      } catch (err) {
                        flash('err', err instanceof Error ? err.message : String(err));
                      } finally {
                        setIsRunning(false);
                        setRunStatusText('');
                      }
                    }}
                    className="cursor-pointer text-xs text-sky-400 hover:underline disabled:opacity-50"
                  >
                    Çıpayı Yeniden Üret
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={activeProject.continuityAnchor}
                  onChange={(e) =>
                    setActiveProject((prev) => ({
                      ...prev,
                      continuityAnchor: e.target.value,
                      outline: e.target.value,
                    }))
                  }
                  placeholder="Üretim başladığında otomatik oluşur; dilerseniz el ile kanon isimleri ve kuralları buraya yazabilirsiniz."
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] p-3 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* 2-Column Multi-Part Chapter Workspace */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Chapter Rail */}
            <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#111620] overflow-hidden">
              <div className="border-b border-slate-800 px-4 py-3 text-xs font-semibold text-slate-300">
                Bölüm Haritası ({activeProject.parts.length} Kısım)
              </div>
              <div className="divide-y divide-slate-800/70 max-h-[620px] overflow-y-auto">
                {activeProject.parts.map((part, idx) => {
                  const isSel = idx === selectedPartIdx;
                  const statusLabel =
                    part.status === 'approved'
                      ? 'Onaylı'
                      : part.status === 'awaiting_approval'
                        ? 'Onay Bekliyor'
                        : part.status === 'generating'
                          ? 'Yazılıyor...'
                          : part.status === 'error'
                            ? 'Hata'
                            : 'Bekliyor';
                  const statusColor =
                    part.status === 'approved'
                      ? 'text-emerald-400'
                      : part.status === 'awaiting_approval'
                        ? 'text-amber-400'
                        : part.status === 'generating'
                          ? 'text-sky-400'
                          : part.status === 'error'
                            ? 'text-red-400'
                            : 'text-slate-500';
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => setSelectedPartIdx(idx)}
                      className={`w-full cursor-pointer px-4 py-3 text-left transition-colors ${
                        isSel ? 'bg-sky-950/35' : 'hover:bg-[#161c28]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-xs font-medium leading-snug ${isSel ? 'text-white' : 'text-slate-300'}`}>
                          {part.title}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] font-mono tabular-nums">
                        <span className={statusColor}>{statusLabel}</span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-400">{countWords(part.content).toLocaleString('tr-TR')} kelime</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Active Chapter Editor */}
            <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#111620] p-5 flex flex-col gap-4">
              {selectedPart ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white">{selectedPart.title}</h2>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                        <span>Bölüm {selectedPart.index + 1}/{activeProject.parts.length}</span>
                        <span aria-hidden="true">·</span>
                        <span>{countWords(selectedPart.content).toLocaleString('tr-TR')} kelime</span>
                        <span aria-hidden="true">·</span>
                        <span>~{estimateTokens(selectedPart.content).toLocaleString('tr-TR')} token</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => handleSinglePartAction(selectedPart.index, false)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-40"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {selectedPart.content ? 'Yeniden Yaz' : 'Bu Bölümü Üret'}
                      </button>

                      {selectedPart.content && (
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() => handleSinglePartAction(selectedPart.index, true)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500 disabled:opacity-40"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Daha Detaylı Genişlet
                        </button>
                      )}

                      {selectedPart.content && selectedPart.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() => handleApproveAndNext(selectedPart.index)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Onayla &amp; Sonrakine Geç
                        </button>
                      )}
                    </div>
                  </div>

                  {selectedPart.error && (
                    <div className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                      Hata: {selectedPart.error}
                    </div>
                  )}

                  <details className="text-xs text-slate-400">
                    <summary className="cursor-pointer font-medium text-sky-400">
                      Bu bölüm için rehber talimatlarını görüntüle
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-800 bg-[#0b0e14] p-3 font-sans text-xs text-slate-300 leading-relaxed">
                      {selectedPart.instructions}
                    </pre>
                  </details>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={partCustomHint}
                      onChange={(e) => setPartCustomHint(e.target.value)}
                      placeholder="İsteğe bağlı ek yönlendirme (örn: Elf prensesinin gizli yarasını ve kaçakçı loncasını özellikle detaylandır)"
                      className="flex-1 rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <textarea
                    rows={18}
                    value={selectedPart.content}
                    onChange={(e) => {
                      const val = e.target.value;
                      setActiveProject((prev) => ({
                        ...prev,
                        parts: prev.parts.map((p, i) =>
                          i === selectedPart.index
                            ? { ...p, content: val, wordCount: countWords(val), charCount: val.length }
                            : p
                        ),
                      }));
                    }}
                    placeholder="Bölüm üretildiğinde tam, sınırsız metin burada görünecek ve dilediğiniz gibi düzenleyebileceksiniz..."
                    className="w-full flex-1 rounded-lg border border-slate-700 bg-[#0b0e14] p-4 text-sm leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </>
              ) : (
                <div className="py-12 text-center text-sm text-slate-400">Bir bölüm seçin.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 2: SILLYTAVERN ENTRY INSPECTOR & LIVE TRIGGER SIMULATOR    */}
      {/* ================================================================= */}
      {subTab === 'inspector' && (
        <div className="space-y-5">
          {/* Top Book Control Bar */}
          <div className="rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex-1 min-w-[240px] grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Lorebook Dosya Adı (worlds/*.json)</label>
                  <input
                    type="text"
                    value={inspectorBookName}
                    onChange={(e) => setInspectorBookName(e.target.value)}
                    placeholder="Eldoria_Lorebook"
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Açıklama</label>
                  <input
                    type="text"
                    value={inspectorBookDesc}
                    onChange={(e) => setInspectorBookDesc(e.target.value)}
                    placeholder="Kısa evren notu"
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveInspectorBook}
                  disabled={inspectorEntries.length === 0}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" />
                  Kütüphaneye Kaydet
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadStJson(inspectorBookName || 'Lorebook', inspectorEntries)}
                  disabled={inspectorEntries.length === 0}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  ST JSON İndir
                </button>
                <button
                  type="button"
                  disabled={inspectorEntries.length === 0}
                  onClick={() => {
                    const matched = library.find((b) => b.id === selectedBookId) || {
                      id: selectedBookId || `tmp_${Date.now()}`,
                      bookName: inspectorBookName || 'Yeni_Lorebook',
                      description: inspectorBookDesc,
                      seedPrompt: '',
                      sourceProjectId: null,
                      sourceOrigin: 'forge' as const,
                      entries: inspectorEntries,
                      entryCount: inspectorEntries.length,
                      constantCount: inspectorStats.constantCount,
                      estimatedTokens: inspectorStats.estimatedTokens,
                      totalWords: inspectorStats.totalWords,
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    };
                    openBookInCardStudio(matched);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-40"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  ST Karakter Kartı Oluştur
                </button>
                <button
                  type="button"
                  disabled={inspectorEntries.length === 0 || Boolean(activatingBookKey)}
                  onClick={() =>
                    handleActivateInSillyTavern(
                      {
                        id: selectedBookId || undefined,
                        bookName: inspectorBookName || 'Yeni_Lorebook',
                        description: inspectorBookDesc,
                        entries: inspectorEntries,
                      },
                      'exclusive'
                    )
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  Onayla &amp; SillyTavern’de Tek Tıkla Aktif Et
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3 text-xs text-slate-400 font-mono tabular-nums">
              <div className="flex flex-wrap items-center gap-2">
                <span>{inspectorStats.entryCount} girdi</span>
                <span aria-hidden="true">·</span>
                <span>{inspectorStats.constantCount} sabit (constant)</span>
                <span aria-hidden="true">·</span>
                <span>{inspectorStats.totalWords.toLocaleString('tr-TR')} kelime</span>
                <span aria-hidden="true">·</span>
                <span>~{inspectorStats.estimatedTokens.toLocaleString('tr-TR')} toplam token</span>
              </div>
              <button
                type="button"
                onClick={handleAddBlankEntry}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-[#161c28] px-2.5 py-1 text-xs font-sans font-medium text-slate-200 hover:border-sky-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Yeni Girdi Ekle
              </button>
            </div>
          </div>

          {inspectorEntries.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111620] p-10 text-center space-y-3">
              <p className="text-sm text-slate-300">Henüz denetlenecek bir Lorebook seçilmedi veya derlenmedi.</p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSubTab('forge')}
                  className="cursor-pointer rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Üretim Atölyesine Git
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('library')}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-[#161c28] px-4 py-2 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  Kütüphaneden Seç
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 2-Column Entry Inspector */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Left Entry List */}
                <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#111620] flex flex-col overflow-hidden">
                  <div className="p-3 border-b border-slate-800 space-y-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
                      <input
                        type="text"
                        value={entrySearch}
                        onChange={(e) => setEntrySearch(e.target.value)}
                        placeholder="Başlık, anahtar kelime veya içerik ara..."
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] pl-8 pr-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#0b0e14] p-0.5 border border-slate-800">
                      {(
                        [
                          { id: 'all', label: 'Tümü' },
                          { id: 'constant', label: 'Sabit' },
                          { id: 'triggered', label: 'Anahtar' },
                          { id: 'disabled', label: 'Kapalı' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setEntryFilter(f.id)}
                          className={`cursor-pointer rounded py-1 text-[11px] font-medium ${
                            entryFilter === f.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="divide-y divide-slate-800/70 max-h-[600px] overflow-y-auto">
                    {filteredEntries.map((entry) => {
                      const isSel = activeEntry?.uid === entry.uid;
                      return (
                        <button
                          key={entry.uid}
                          type="button"
                          onClick={() => setSelectedEntryUid(entry.uid)}
                          className={`w-full cursor-pointer px-3.5 py-2.5 text-left transition-colors ${
                            isSel ? 'bg-sky-950/35' : 'hover:bg-[#161c28]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`truncate text-xs font-medium ${entry.disable ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                              {entry.comment}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] tabular-nums text-slate-500">
                              #{entry.uid}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-400">
                            <span className={entry.constant ? 'text-sky-400' : 'text-emerald-400'}>
                              {entry.constant ? 'Sabit' : `${entry.key.length} anahtar`}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>sıra {entry.order}</span>
                            <span aria-hidden="true">·</span>
                            <span>~{estimateTokens(entry.content)} tok</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Entry Form */}
                <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-4">
                  {activeEntry ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                        <div className="flex-1 min-w-[200px]">
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Girdi Başlığı (comment)</label>
                          <input
                            type="text"
                            value={activeEntry.comment}
                            onChange={(e) => updateActiveEntry({ comment: e.target.value })}
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-sm font-medium text-white focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-3 pt-4">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-sky-300">
                            <input
                              type="checkbox"
                              checked={activeEntry.constant}
                              onChange={(e) => updateActiveEntry({ constant: e.target.checked })}
                            />
                            Sabit (Constant)
                          </label>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-400">
                            <input
                              type="checkbox"
                              checked={activeEntry.disable}
                              onChange={(e) => updateActiveEntry({ disable: e.target.checked })}
                            />
                            Devre Dışı
                          </label>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(activeEntry.uid)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-red-900/60 bg-red-950/30 px-2.5 py-1 text-xs text-red-300 hover:bg-red-900/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Sil
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">
                            Birincil Anahtar Kelimeler (virgülle ayır — Türkçe kök önerilir)
                          </label>
                          <input
                            type="text"
                            value={activeEntry.key.join(', ')}
                            onChange={(e) =>
                              updateActiveEntry({
                                key: e.target.value.split(',').map((k) => k.trim()).filter(Boolean),
                              })
                            }
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">
                            İkincil Anahtarlar (keysecondary · opsiyonel)
                          </label>
                          <input
                            type="text"
                            value={activeEntry.keysecondary.join(', ')}
                            onChange={(e) => {
                              const arr = e.target.value.split(',').map((k) => k.trim()).filter(Boolean);
                              updateActiveEntry({ keysecondary: arr, selective: arr.length > 0 });
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Enjeksiyon Konumu</label>
                          <select
                            value={activeEntry.position}
                            onChange={(e) =>
                              updateActiveEntry({ position: Number(e.target.value) as SillyTavernWorldInfoEntry['position'] })
                            }
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2 py-1.5 text-xs text-slate-100"
                          >
                            {Object.entries(ST_POSITION_LABELS).map(([val, lbl]) => (
                              <option key={val} value={val}>{lbl}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Seçici Mantık</label>
                          <select
                            value={activeEntry.selectiveLogic}
                            onChange={(e) =>
                              updateActiveEntry({
                                selectiveLogic: Number(e.target.value) as SillyTavernWorldInfoEntry['selectiveLogic'],
                              })
                            }
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2 py-1.5 text-xs text-slate-100"
                          >
                            {Object.entries(ST_SELECTIVE_LOGIC_LABELS).map(([val, lbl]) => (
                              <option key={val} value={val}>{lbl}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Öncelik (order)</label>
                          <input
                            type="number"
                            value={activeEntry.order}
                            onChange={(e) => updateActiveEntry({ order: Number(e.target.value) || 0 })}
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Sticky (Tur)</label>
                          <input
                            type="number"
                            min={0}
                            max={99}
                            value={activeEntry.sticky}
                            onChange={(e) => updateActiveEntry({ sticky: Number(e.target.value) || 0 })}
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Depth (@Depth)</label>
                          <input
                            type="number"
                            min={0}
                            value={activeEntry.depth}
                            onChange={(e) => updateActiveEntry({ depth: Number(e.target.value) || 0 })}
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Rol (@Depth)</label>
                          <select
                            value={activeEntry.role === null || activeEntry.role === undefined ? '' : String(activeEntry.role)}
                            onChange={(e) =>
                              updateActiveEntry({
                                role: e.target.value === '' ? null : (Number(e.target.value) as 0 | 1 | 2),
                              })
                            }
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2 py-1.5 text-xs text-slate-100"
                          >
                            <option value="">Varsayılan (null)</option>
                            {Object.entries(ST_ROLE_LABELS).map(([v, l]) => (
                              <option key={v} value={v}>{l}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Cooldown</label>
                          <input
                            type="number"
                            min={0}
                            value={activeEntry.cooldown}
                            onChange={(e) => updateActiveEntry({ cooldown: Number(e.target.value) || 0 })}
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Olasılık (%)</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={activeEntry.probability}
                            onChange={(e) => updateActiveEntry({ probability: Number(e.target.value) || 100 })}
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">Grup</label>
                          <input
                            type="text"
                            value={activeEntry.group}
                            onChange={(e) => updateActiveEntry({ group: e.target.value })}
                            placeholder="opsiyonel"
                            className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={activeEntry.excludeRecursion}
                            onChange={(e) => updateActiveEntry({ excludeRecursion: e.target.checked })}
                          />
                          Özyinelemeden Hariç Tut (excludeRecursion)
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={activeEntry.preventRecursion}
                            onChange={(e) => updateActiveEntry({ preventRecursion: e.target.checked })}
                          />
                          İleri Özyinelemeyi Durdur (preventRecursion)
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={Boolean(activeEntry.matchWholeWords)}
                            onChange={(e) => updateActiveEntry({ matchWholeWords: e.target.checked })}
                          />
                          Tam Kelime Eşleşmesi (Türkçe için kapalı önerilir)
                        </label>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-medium text-slate-400">Girdi İçeriği (content)</label>
                          <span className="font-mono text-[11px] tabular-nums text-slate-500">
                            {countWords(activeEntry.content)} kelime · ~{estimateTokens(activeEntry.content)} token
                          </span>
                        </div>
                        <textarea
                          rows={12}
                          value={activeEntry.content}
                          onChange={(e) => updateActiveEntry({ content: e.target.value })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] p-3 text-sm leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                    </>
                  ) : null}
                </div>
              </div>

              {/* Live SillyTavern Trigger Simulator */}
              <div className="rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">Canlı SillyTavern Tetikleme Simülatörü</h3>
                    <p className="text-xs text-slate-400">
                      Örnek bir rol yapma cümlesi yazın; hangi girdilerin doğrudan, hangilerinin özyineleme (recursion) ile devreye girdiğini ve toplam token yükünü görün.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={simRecursive}
                      onChange={(e) => setSimRecursive(e.target.checked)}
                    />
                    Özyinelemeli tarama (Recursive Scan) açık
                  </label>
                </div>

                <input
                  type="text"
                  value={simSampleText}
                  onChange={(e) => setSimSampleText(e.target.value)}
                  placeholder="Örn: Berk kılıcını çekip ormanın içindeki elf prensesine doğru adım attı..."
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />

                {triggerSimResult && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
                      <span>Tetiklenen: {triggerSimResult.totalEntries} girdi</span>
                      <span aria-hidden="true">·</span>
                      <span>Sabit yük: ~{triggerSimResult.constantTokens} tok</span>
                      <span aria-hidden="true">·</span>
                      <span>Anahtar yükü: ~{triggerSimResult.triggeredTokens} tok</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-sky-400 font-semibold">Toplam enjeksiyon: ~{triggerSimResult.totalTokens} tok</span>
                    </div>

                    <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#0b0e14]">
                      {triggerSimResult.hits.map((h) => (
                        <div key={h.uid} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-500">#{h.uid}</span>
                            <span className="font-medium text-slate-100">{h.comment}</span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                            <span
                              className={
                                h.reason === 'constant'
                                  ? 'text-sky-400'
                                  : h.reason === 'recursive'
                                    ? 'text-amber-400'
                                    : 'text-emerald-400'
                              }
                            >
                              {h.reason === 'constant'
                                ? 'Sabit'
                                : h.reason === 'recursive'
                                  ? `Özyineleme #${h.recursionStep}`
                                  : 'Doğrudan'}
                            </span>
                            <span className="text-slate-500">[{h.matchedKeys.slice(0, 4).join(', ')}]</span>
                            <span className="text-slate-400">~{h.estimatedTokens} tok</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 3: LORE LIBRARY & 1-CLICK SILLYTAVERN ACTIVATION           */}
      {/* ================================================================= */}
      {subTab === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#111620] p-4">
            <div className="text-xs text-slate-300 space-y-1">
              <div className="font-semibold text-white">SillyTavern Global World Info Durumu</div>
              {stWorldsInfo.found ? (
                <div className="text-slate-400">
                  Aktif kitaplar:{' '}
                  <span className="font-mono text-emerald-400">
                    {stWorldsInfo.globalSelect.length > 0 ? stWorldsInfo.globalSelect.join(', ') : '(Henüz seçili kitap yok)'}
                  </span>
                  {stWorldsInfo.wiSettings && (
                    <span className="ml-2 font-mono text-slate-500">
                      · derinlik={stWorldsInfo.wiSettings.depth} · bütçe=%{stWorldsInfo.wiSettings.budget} · recursive=
                      {stWorldsInfo.wiSettings.recursive ? 'açık' : 'kapalı'}
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-amber-300">
                  Yerel Sidecar (:3847) bağlı değil. Kütüphanedeki tüm kitapları standart SillyTavern JSON olarak indirebilir; Sidecar’ı başlattığınızda tek tıkla SillyTavern’e gömüp aktif edebilirsiniz.
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={jsonImportRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportStJsonFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => jsonImportRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500"
              >
                <Upload className="h-3.5 w-3.5" />
                ST JSON İçe Aktar
              </button>
              <button
                type="button"
                onClick={() => loadLoreState().then(() => flash('info', 'Kütüphane ve SillyTavern worlds/ klasörü yenilendi.'))}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Yenile
              </button>
            </div>
          </div>

          {library.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#111620] p-12 text-center space-y-3">
              <BookOpen className="mx-auto h-8 w-8 text-slate-600" />
              <p className="text-sm font-medium text-slate-200">Lore Kütüphaneniz henüz boş.</p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Üretim Atölyesi’nden tek cümleyle Master Omnibus Lore Bible oluşturup derleyebilir veya mevcut SillyTavern World Info (.json) dosyalarınızı içe aktarabilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('forge')}
                className="cursor-pointer rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
              >
                İlk Evreni Oluştur
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#111620]">
              {library.map((book) => {
                const isActive = Boolean(book.isActiveInST);
                const linkedCard = stCharacters.find(
                  (c) => sanitizeBookFilename(c.linkedWorld || '').toLowerCase() === sanitizeBookFilename(book.bookName).toLowerCase()
                );
                return (
                  <div key={book.id} className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">{book.bookName}</span>
                        {isActive && (
                          <span className="text-xs font-semibold text-emerald-400">· SillyTavern’de Aktif</span>
                        )}
                        {linkedCard && (
                          <span className="text-xs font-semibold text-teal-400">· ST Kartı: {linkedCard.name}</span>
                        )}
                      </div>
                      {book.description && <p className="text-xs text-slate-400 truncate">{book.description}</p>}
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                        <span>{book.entryCount} girdi</span>
                        <span aria-hidden="true">·</span>
                        <span>{book.constantCount} sabit</span>
                        <span aria-hidden="true">·</span>
                        <span>{book.totalWords.toLocaleString('tr-TR')} kelime</span>
                        <span aria-hidden="true">·</span>
                        <span>~{book.estimatedTokens.toLocaleString('tr-TR')} tok</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {book.sourceOrigin === 'forge'
                            ? 'Lore Forge'
                            : book.sourceOrigin === 'sillytavern'
                              ? 'ST worlds/'
                              : 'İçe Aktarıldı'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={Boolean(activatingBookKey)}
                        onClick={() => handleActivateInSillyTavern(book, 'exclusive')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Tek Aktif Yap
                      </button>
                      <button
                        type="button"
                        onClick={() => openBookInCardStudio(book)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {linkedCard ? 'ST Kartını Düzenle' : 'ST Kartı Oluştur'}
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(activatingBookKey)}
                        onClick={() => handleActivateInSillyTavern(book, isActive ? 'remove' : 'add')}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          isActive
                            ? 'border-amber-700 bg-amber-950/30 text-amber-300 hover:bg-amber-900/40'
                            : 'border-slate-700 bg-[#161c28] text-slate-200 hover:border-sky-500'
                        }`}
                      >
                        {isActive ? 'Aktiften Kaldır' : 'Aktiflere Ekle'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openBookInInspector(book)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        Denetle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateBook(book)}
                        title="Kopyala"
                        className="cursor-pointer rounded-lg border border-slate-700 bg-[#161c28] p-1.5 text-slate-300 hover:border-sky-500"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadStJson(book.bookName, book.entries)}
                        title="SillyTavern JSON İndir"
                        className="cursor-pointer rounded-lg border border-slate-700 bg-[#161c28] p-1.5 text-slate-300 hover:border-sky-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {book.sourceOrigin !== 'sillytavern' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteBook(book)}
                          title="Sil"
                          className="cursor-pointer rounded-lg border border-red-900/50 bg-red-950/30 p-1.5 text-red-300 hover:bg-red-900/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 4: SILLYTAVERN CHARACTER CARD V2 STUDIO                    */}
      {/* ================================================================= */}
      {subTab === 'card' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  SillyTavern Karakter &amp; Rol Kartı Oluşturucu (.png V2 · Otomatik Lorebook Bağlantılı)
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Lorebook yalnızca evreni kurar; burada seçtiğiniz evrenin içine karakterinizi ve rolünü tanımlayıp <code className="text-teal-300">extensions.world</code> ile doğrudan bu Lorebook’a bağlı <code className="text-teal-300">.png</code> kartı oluşturabilirsiniz.
                </p>
              </div>
            </div>

            {!activeCardBook ? (
              <div className="rounded-lg border border-slate-800 bg-[#0b0e14] p-6 text-center text-xs text-slate-400">
                Önce Üretim Atölyesinde bir Lorebook derleyin veya Kütüphaneye JSON içe aktarın.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Kaynak Lorebook (Evren)</label>
                    <select
                      value={activeCardBook.id}
                      onChange={(e) => {
                        setCardBookId(e.target.value);
                        setCardDraft(null);
                        setCardLastSaved(null);
                        setCardPortraitPreview(null);
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                    >
                      {library.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.bookName} ({b.entryCount} girdi)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Kart Tipi</label>
                    <select
                      value={cardMode}
                      onChange={(e) => {
                        const nextMode = normalizeCardMode(e.target.value);
                        setCardMode(nextMode);
                        setCardPortraitPreview(null);
                        setCardDraft((prev) => (prev ? { ...prev, cardMode: nextMode } : prev));
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                    >
                      <option value="focal">Evrende Karakter &amp; Rol Oluştur (AI Karakter · Önerilen)</option>
                      <option value="player">Oyuncu Kartı / Ana Karakterim (ST Persona — &#123;&#123;user&#125;&#125;)</option>
                      <option value="narrator">Evren Anlatıcısı / Hardcore RPG GM</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Taslak Üretim Motoru</label>
                    <select
                      value={cardEngine}
                      onChange={(e) => setCardEngine(e.target.value === 'gemini' ? 'gemini' : 'lmstudio')}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                    >
                      <option value="lmstudio">LM Studio (Yerel)</option>
                      <option value="gemini" disabled={!geminiAvailable}>
                        Gemini {geminiAvailable ? '(Hazır)' : '(API Anahtarı Yok)'}
                      </option>
                    </select>
                  </div>
                </div>

                {cardEngine === 'lmstudio' && lmModels.length > 0 && (
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">LM Studio Modeli (Taslak için)</label>
                    <select
                      value={cardLmModel}
                      onChange={(e) => setCardLmModel(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white md:max-w-md"
                    >
                      <option value="">Aktif / Varsayılan LM Studio Modeli</option>
                      {lmModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id} {m.state === 'loaded' ? '(Yüklü)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Karakter / Oyuncu Konsepti &amp; Bu Evrendeki Rolü (İsteğe Bağlı)
                  </label>
                  <textarea
                    rows={2}
                    value={cardConcept}
                    onChange={(e) => setCardConcept(e.target.value)}
                    placeholder="Örn: Başkentteki Demir Loncası'na borçlu, yasak mühür kırabilen yarı-elf sürgün bir simyacı... (Boş bırakırsanız LLM seçili evrene organik bir rol ve başlangıç karakteri türetir)"
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={cardBusy || cardPortraitBusy}
                    onClick={() => handleGenerateCharacterCard(false)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {cardBusy ? 'Üretiliyor...' : 'LLM ile Kart Taslağı Üret'}
                  </button>
                  <button
                    type="button"
                    disabled={cardBusy || cardPortraitBusy}
                    onClick={() => handleGenerateCharacterCard(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-40"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Anında Hızlı Çıkar (LLM’siz)
                  </button>
                </div>

                {cardLastSaved && (
                  <div className="rounded-lg border border-emerald-800 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200">
                    {cardLastSaved.cardMode === 'player' ? (
                      <>
                        <strong>Oyuncu Persona kaydedildi ve ST ana karakteri (&#123;&#123;user&#125;&#125;) yapıldı: {cardLastSaved.name}</strong> ({cardLastSaved.avatarFilename}) · Bağlı Lorebook:{' '}
                        <code className="text-emerald-300">{cardLastSaved.linkedWorld}</code>. Dilediğiniz evren/karakterle yeni sohbet açtığınızda doğrudan oyuncu görseliniz ve kimliğiniz kullanılır.
                      </>
                    ) : (
                      <>
                        <strong>SillyTavern’a eklendi: {cardLastSaved.name}</strong> ({cardLastSaved.avatarFilename}) · Bağlı Lorebook:{' '}
                        <code className="text-emerald-300">{cardLastSaved.linkedWorld}</code>. SillyTavern’de sayfayı yenileyip bu karaktere tıklayarak doğrudan yeni sohbet başlatabilirsiniz.
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {cardDraft && activeCardBook && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Kart Kapağı &amp; Kayıt</h3>
                {cardPortraitPreview?.pngBase64 ? (
                  <div className="space-y-1.5">
                    <img
                      src={`data:image/png;base64,${cardPortraitPreview.pngBase64}`}
                      alt={cardDraft.name}
                      className="w-full aspect-[9/16] object-cover rounded-lg border border-emerald-500/70"
                    />
                    <div className="rounded border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1 text-center text-[11px] font-medium text-emerald-300">
                      Krea 2 Görseli Hazır{cardPortraitPreview.isClothedRef ? ' · Tur 1 Paylaşımlı Referans' : ''} ({Math.round(cardPortraitPreview.durationMs / 1000)} sn)
                    </div>
                  </div>
                ) : cardLastSaved && sidecarReachable ? (
                  <img
                    src={`${sidecarBase}/v1/lore/character-card/png/${encodeURIComponent(cardLastSaved.avatarFilename)}?${cardLastSaved.cardMode === 'player' ? 'scope=persona&' : ''}t=${Date.now()}`}
                    alt={cardDraft.name}
                    className="w-full aspect-[9/16] object-cover rounded-lg border border-slate-700"
                  />
                ) : (
                  <div className="w-full aspect-[2/3] rounded-lg border border-dashed border-slate-700 bg-[#0b0e14] flex flex-col items-center justify-center p-5 text-center space-y-2">
                    <span className="text-base font-semibold text-amber-300">{cardDraft.name || 'Karakter Kartı'}</span>
                    <span className="text-xs text-slate-400">
                      Bağlı Lorebook: <code className="text-teal-300">{activeCardBook.bookName}</code>
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {cardPortraitBusy
                        ? 'Krea 2 tam boy giyinik referansı çiziyor... Tamamlanana kadar bekleniyor.'
                        : 'Önizleme çizdirebilir veya kaydederken Krea 2 görselinin tamamlanmasını bekleyebilirsiniz.'}
                    </span>
                  </div>
                )}

                {sidecarReachable && (
                  <>
                    <button
                      type="button"
                      disabled={cardBusy || cardPortraitBusy}
                      onClick={handleGenerateCardPortrait}
                      className="w-full inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {cardPortraitBusy
                        ? 'Krea 2 Çiziyor (Bekleniyor)...'
                        : cardMode === 'narrator'
                          ? 'Krea 2 ile Kapak Çiz & Önizle'
                          : 'Krea 2 ile Giyinik Görsel Çiz & Önizle'}
                    </button>

                    <div className="space-y-2.5 text-xs">
                      <label className="flex items-start gap-2 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={cardGenPortrait}
                          onChange={(e) => setCardGenPortrait(e.target.checked)}
                          className="mt-0.5"
                        />
                        <span>
                          <strong className="text-white">Önizleme Yoksa Kaydederken Krea 2 Üret &amp; Bekle</strong>
                          <span className="block text-[11px] text-slate-400">
                            Görsel bitene kadar boş kart kaydedilmez; oluşan giyinik görsel ilk turda doğrudan sahneye bağlanır.
                          </span>
                        </span>
                      </label>
                      {cardMode !== 'player' && (
                        <label className="flex items-start gap-2 cursor-pointer text-slate-300">
                          <input
                            type="checkbox"
                            checked={cardAlsoGlobal}
                            onChange={(e) => setCardAlsoGlobal(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            <strong className="text-white">Ayrıca Global World Info Aktif Et</strong>
                            <span className="block text-[11px] text-slate-400">
                              Kapalı olsa bile kart kendi sohbetinde Lorebook’u <code className="text-slate-300">extensions.world</code> ile otomatik açar.
                            </span>
                          </span>
                        </label>
                      )}
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={cardBusy || cardPortraitBusy}
                    onClick={handleSaveCharacterCardToST}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-40"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {cardBusy
                      ? 'Kaydediliyor (Krea 2 bekleniyor)...'
                      : !sidecarReachable
                        ? 'SillyTavern .PNG Kartını İndir'
                        : cardMode === 'player'
                          ? 'Oyuncu Kartını Kaydet & ST Ana Karakteri ({{user}}) Yap'
                          : 'SillyTavern’a Kaydet & Bağla (.png)'}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadCardPng}
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs text-slate-200 hover:border-sky-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      .PNG İndir
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCardJson}
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs text-slate-200 hover:border-sky-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      .JSON İndir
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Karakter / Oyuncu Adı</label>
                    <input
                      type="text"
                      value={cardDraft.name}
                      onChange={(e) => setCardDraft({ ...cardDraft, name: e.target.value })}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Etiketler (virgülle)</label>
                    <input
                      type="text"
                      value={cardDraft.tags.join(', ')}
                      onChange={(e) =>
                        setCardDraft({
                          ...cardDraft,
                          tags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                {cardMode !== 'narrator' && (
                  <div className="rounded-lg border border-sky-900/60 bg-sky-950/20 p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-sky-300">
                      Krea 2 Görsel Kimlik &amp; Başlangıç Giyinik Gardırop (İngilizce · Tur 1 İle Paylaşımlı)
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Cinsiyet Etiketi</label>
                        <select
                          value={cardDraft.gender_tag || '1girl'}
                          onChange={(e) => setCardDraft({ ...cardDraft, gender_tag: e.target.value })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="1girl">1girl (Kadın)</option>
                          <option value="1boy">1boy (Erkek)</option>
                          <option value="1other">1other (Diğer)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Başlangıç Kıyafet Seti Adı (Türkçe)</label>
                        <input
                          type="text"
                          value={cardDraft.initial_outfit_label || 'Başlangıç Takımı'}
                          onChange={(e) => setCardDraft({ ...cardDraft, initial_outfit_label: e.target.value })}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Fiziksel Görünüm Etiketleri (İngilizce — saç, göz, yüz, vücut)</label>
                      <input
                        type="text"
                        value={cardDraft.visual_base_tags || ''}
                        onChange={(e) => setCardDraft({ ...cardDraft, visual_base_tags: e.target.value })}
                        placeholder="e.g. young woman, silver shoulder-length hair, amber eyes, athletic slender build"
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Vücut Detayları / Yara / Çil (İngilizce)</label>
                      <input
                        type="text"
                        value={cardDraft.visual_body_details || ''}
                        onChange={(e) => setCardDraft({ ...cardDraft, visual_body_details: e.target.value })}
                        placeholder="e.g. subtle collarbone scar, pale skin"
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Başlangıç Giyilen Parçalar (İngilizce, virgülle — Krea 2 bu kıyafetle çizer)</label>
                      <input
                        type="text"
                        value={(cardDraft.initial_wear_pieces || []).join(', ')}
                        onChange={(e) =>
                          setCardDraft({
                            ...cardDraft,
                            initial_wear_pieces: e.target.value.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean),
                          })
                        }
                        placeholder="e.g. dark weathered leather trench coat, fitted linen shirt, strapped trousers, worn boots"
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Kişilik (personality)</label>
                  <textarea
                    rows={2}
                    value={cardDraft.personality}
                    onChange={(e) => setCardDraft({ ...cardDraft, personality: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Görünüm, Biyografi &amp; Rol Rehberi (description)</label>
                  <textarea
                    rows={5}
                    value={cardDraft.description}
                    onChange={(e) => setCardDraft({ ...cardDraft, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Başlangıç Senaryosu (scenario)</label>
                  <textarea
                    rows={3}
                    value={cardDraft.scenario}
                    onChange={(e) => setCardDraft({ ...cardDraft, scenario: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white leading-relaxed"
                  />
                </div>

                {cardMode !== 'player' && (
                  <>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">İlk Açılış Mesajı (first_mes)</label>
                      <textarea
                        rows={5}
                        value={cardDraft.first_mes}
                        onChange={(e) => setCardDraft({ ...cardDraft, first_mes: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white leading-relaxed"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Alternatif Giriş #1</label>
                        <textarea
                          rows={4}
                          value={cardDraft.alternate_greetings[0] || ''}
                          onChange={(e) => {
                            const next = [...cardDraft.alternate_greetings];
                            next[0] = e.target.value;
                            setCardDraft({ ...cardDraft, alternate_greetings: next.filter((x, i) => i === 0 || Boolean(x)) });
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Alternatif Giriş #2</label>
                        <textarea
                          rows={4}
                          value={cardDraft.alternate_greetings[1] || ''}
                          onChange={(e) => {
                            const next = [cardDraft.alternate_greetings[0] || '', e.target.value];
                            setCardDraft({ ...cardDraft, alternate_greetings: next.filter(Boolean) });
                          }}
                          className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Krea 2 Görsel Promptu (İngilizce)</label>
                  <textarea
                    rows={2}
                    value={cardDraft.visual_portrait_prompt}
                    onChange={(e) => setCardDraft({ ...cardDraft, visual_portrait_prompt: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-slate-200"
                  />
                </div>
              </div>
            </div>
          )}

          {playerPersonas.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  SillyTavern Oyuncu (Persona) Kartları (&#123;&#123;user&#125;&#125; · {playerPersonas.length})
                </h3>
                {activePlayerAvatar && (
                  <span className="rounded border border-emerald-700/60 bg-emerald-950/40 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                    Aktif: {activePlayerAvatar}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {playerPersonas.map((p) => (
                  <div
                    key={p.avatarFilename}
                    className={`flex items-center gap-3 rounded-lg border p-3 bg-[#0b0e14] ${
                      p.isActive ? 'border-emerald-500/70' : 'border-slate-800'
                    }`}
                  >
                    {sidecarReachable && (
                      <img
                        src={`${sidecarBase}/v1/lore/character-card/png/${encodeURIComponent(p.avatarFilename)}?scope=persona&t=${Date.now()}`}
                        alt={p.name}
                        className="h-20 w-14 rounded object-cover border border-slate-700 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-white">{p.name}</span>
                        {p.isActive && (
                          <span className="rounded bg-emerald-950 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 border border-emerald-700/50">
                            Aktif
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">Lore: {p.linkedWorld || '-'}</div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {!p.isActive && sidecarReachable && (
                          <button
                            type="button"
                            disabled={cardBusy}
                            onClick={() => handleActivatePlayerPersona(p.avatarFilename, p.linkedWorld)}
                            className="cursor-pointer rounded bg-sky-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-sky-500"
                          >
                            Aktif Oyuncu Yap
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => loadExistingCardToEditor(p, 'player')}
                          className="cursor-pointer rounded border border-slate-700 bg-[#161c28] px-2 py-1 text-[11px] text-slate-200 hover:border-sky-500"
                        >
                          Düzenle
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stCharacters.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                SillyTavern’daki Lorebook Bağlı Karakter Kartları ({stCharacters.length})
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {stCharacters.map((c) => (
                  <div key={c.avatarFilename} className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#0b0e14] p-3">
                    {sidecarReachable && (
                      <img
                        src={`${sidecarBase}/v1/lore/character-card/png/${encodeURIComponent(c.avatarFilename)}?t=${Date.now()}`}
                        alt={c.name}
                        className="h-20 w-14 rounded object-cover border border-slate-700 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-white">{c.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {c.cardMode === 'narrator' ? 'GM' : 'Karakter'}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-400">Lore: {c.linkedWorld || '-'}</div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => loadExistingCardToEditor(c)}
                          className="cursor-pointer rounded border border-slate-700 bg-[#161c28] px-2 py-1 text-[11px] text-slate-200 hover:border-sky-500"
                        >
                          Düzenle
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 4: EDITABLE SYSTEM GUIDE EDITOR                            */}
      {/* ================================================================= */}
      {subTab === 'guide' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-medium text-slate-400">Rehber Şablonu:</label>
                <select
                  value={editingGuideId}
                  onChange={(e) => {
                    const g = guides.find((x) => x.id === e.target.value);
                    if (!g) return;
                    setEditingGuideId(g.id);
                    setGuideNameDraft(g.name);
                    setGuideDescDraft(g.description || '');
                    setGuidePromptDraft(g.systemPrompt);
                  }}
                  className="rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-white"
                >
                  {guides.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={guideImportRef}
                  type="file"
                  accept=".txt,.md,text/plain,text/markdown"
                  onChange={handleImportGuideFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => guideImportRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  <Upload className="h-3.5 w-3.5" />
                  .txt / .md İçe Aktar
                </button>
                <button
                  type="button"
                  onClick={handleExportGuideTxt}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Dışa Aktar
                </button>
                <button
                  type="button"
                  onClick={handleResetDefaultGuide}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-1.5 text-xs font-medium text-amber-300 hover:border-amber-500"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Varsayılana Sıfırla
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Rehber Adı</label>
                <input
                  type="text"
                  value={guideNameDraft}
                  onChange={(e) => setGuideNameDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Kısa Açıklama</label>
                <input
                  type="text"
                  value={guideDescDraft}
                  onChange={(e) => setGuideDescDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-sm text-white focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-400">
                  Tam Sistem Promptu (Kısım başlıklarını <code className="text-sky-400">### KISIM 1: ...</code> formatında yazarsanız sistem her kısmı ayrı limitsiz adımda üretir)
                </label>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {countWords(guidePromptDraft).toLocaleString('tr-TR')} kelime · {guidePromptDraft.length.toLocaleString('tr-TR')} kar
                </span>
              </div>
              <textarea
                rows={22}
                value={guidePromptDraft}
                onChange={(e) => setGuidePromptDraft(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveGuide(false)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  <Save className="h-3.5 w-3.5" />
                  Değişiklikleri Kaydet
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveGuide(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#161c28] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Yeni Şablon Olarak Kaydet
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleSwitchGuideForProject(editingGuideId);
                  setSubTab('forge');
                  flash('ok', 'Seçili rehber Üretim Atölyesi’ne uygulandı.');
                }}
                className="cursor-pointer rounded-lg border border-emerald-700 bg-emerald-950/30 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-900/40"
              >
                Bu Rehberi Atölyede Kullan
              </button>
            </div>
          </div>

          {/* Right Live Parsed Sections Preview */}
          <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#111620] p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Algılanan Üretim Kısımları</h3>
              <p className="mt-1 text-xs text-slate-400">
                Sistem, rehberinizden <span className="font-mono text-sky-400">{parsedEditingGuide.sections.length}</span> ayrı limitsiz üretim adımı algıladı.
              </p>
            </div>
            <div className="divide-y divide-slate-800/80 border-t border-slate-800 max-h-[600px] overflow-y-auto">
              {parsedEditingGuide.sections.map((sec) => (
                <div key={sec.id} className="py-2.5 space-y-1">
                  <div className="text-xs font-medium text-slate-100">{sec.title}</div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    {sec.suggestedConstant ? 'Önerilen: Sabit (@Depth)' : `Önerilen: Anahtar · sticky=${sec.defaultSticky ?? 3}`} · sıra={sec.defaultOrder ?? 300}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
