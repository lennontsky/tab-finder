const STORAGE_KEY = 'trilha_estudos_musicais_v1';
const VALID_VIEWS = new Set(['home', 'tracker', 'search', 'library']);
const PLAN_SLUG_REGEX = /^[a-z0-9][a-z0-9_-]{0,63}$/;

const INSTRUMENT_FILTERS = [
  { id: 'all', label: 'Todos', badgeLabel: '' },
  { id: 'bass', label: '🎸 Baixo', badgeLabel: 'Tem Baixo' },
  { id: 'guitar', label: '⚡ Guitarra', badgeLabel: 'Tem Guitarra' },
  { id: 'acoustic', label: '🪵 Violão', badgeLabel: 'Tem Violão' },
  { id: 'ukulele', label: '🪕 Ukulele', badgeLabel: 'Tem Ukulele' },
  { id: 'drums', label: '🥁 Bateria', badgeLabel: 'Tem Bateria' },
  { id: 'keys', label: '🎹 Teclado', badgeLabel: 'Tem Teclado' },
  { id: 'vocals', label: '🎤 Vocal', badgeLabel: 'Tem Vocal' },
];

const LIBRARY_TYPE_FILTERS = [
  { id: 'all', label: 'Todos os tipos' },
  { id: 'tab', label: '🎸 Guitar Pro (.gp)' },
  { id: 'chord', label: '📝 Cifras (.txt)' },
];

const LIBRARY_INSTRUMENT_OPTIONS = [
  { id: 'bass', label: '🎸 Baixo' },
  { id: 'ukulele', label: '🪕 Ukulele' },
  { id: 'guitar', label: '⚡ Guitarra' },
  { id: 'acoustic', label: '🪵 Violão' },
  { id: 'drums', label: '🥁 Bateria' },
  { id: 'keys', label: '🎹 Teclado' },
  { id: 'vocals', label: '🎤 Vocal' },
];

const ACCENT_THEMES = {
  emerald: {
    activeCard: 'bg-emerald-500/10 border-emerald-500/50 shadow-lg shadow-emerald-950/40',
    inactiveCard: 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    levelAccent: 'text-emerald-400',
    speedActive: 'bg-emerald-500 text-zinc-950 border-emerald-400 font-bold',
    barColor: 'bg-emerald-500',
  },
  amber: {
    activeCard: 'bg-yellow-400/10 border-yellow-400/50 shadow-lg shadow-red-950/30',
    inactiveCard: 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700',
    badge: 'bg-red-500/15 text-yellow-300 border-yellow-400/30',
    levelAccent: 'text-yellow-400',
    speedActive: 'bg-yellow-400 text-zinc-950 border-yellow-300 font-bold',
    barColor: 'bg-gradient-to-r from-yellow-400 to-red-500',
  },
  orange: {
    activeCard: 'bg-orange-500/10 border-orange-400/50 shadow-lg shadow-orange-950/40',
    inactiveCard: 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700',
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    levelAccent: 'text-orange-400',
    speedActive: 'bg-orange-400 text-zinc-950 border-orange-300 font-bold',
    barColor: 'bg-gradient-to-r from-orange-400 to-rose-400',
  },
  sky: {
    activeCard: 'bg-sky-500/10 border-sky-400/50 shadow-lg shadow-sky-950/40',
    inactiveCard: 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    levelAccent: 'text-sky-400',
    speedActive: 'bg-sky-400 text-zinc-950 border-sky-300 font-bold',
    barColor: 'bg-sky-500',
  },
  purple: {
    activeCard: 'bg-purple-500/10 border-purple-400/50 shadow-lg shadow-purple-950/40',
    inactiveCard: 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    levelAccent: 'text-purple-400',
    speedActive: 'bg-purple-400 text-zinc-950 border-purple-300 font-bold',
    barColor: 'bg-purple-500',
  },
  rose: {
    activeCard: 'bg-rose-500/10 border-rose-400/50 shadow-lg shadow-rose-950/40',
    inactiveCard: 'bg-zinc-900/60 border-zinc-800/80 hover:border-zinc-700',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    levelAccent: 'text-rose-400',
    speedActive: 'bg-rose-400 text-zinc-950 border-rose-300 font-bold',
    barColor: 'bg-rose-500',
  },
};

const state = {
  activeView: 'home',
  plans: [],
  planErrors: [],
  tracker: {
    activePlaylist: 'beatles',
    progress: {},
    customSongs: [],
    linkedTabs: {},
    favoriteFiles: [],
    favoriteSongs: [],
    fileInstruments: {},
  },
  trackerOnlyFavorites: false,
  expandedNotes: {},
  library: {
    tabsDir: '',
    files: [],
    filterType: 'all',
    filterInstrument: 'all',
    onlyFavorites: false,
  },
  search: {
    query: '',
    results: [],
    providers: [],
    loading: false,
    pendingLinkSongId: null,
    selectedInstrument: 'all',
    downloadedByResultId: new Map(),
  },
  linkModalSongId: null,
};

let persistTimer = null;

// ============================================================================
// UTILITIES
// ============================================================================

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function sanitizeBaseForMatch(baseName) {
  return String(baseName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .toLowerCase();
}

function stripExt(filename) {
  return String(filename || '').replace(/\.(gp[345x]?)$/i, '');
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium border shadow-lg transition-all duration-300 ${
    type === 'error'
      ? 'bg-red-950/95 text-red-200 border-red-800'
      : 'bg-zinc-900/95 text-zinc-100 border-emerald-500/40'
  }`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ============================================================================
// DYNAMIC PLANS & TRACKER DATA
// ============================================================================

function getPlanById(planId) {
  return state.plans.find((p) => p.id === planId) || null;
}

function getPlanTheme(plan) {
  if (!plan) return ACCENT_THEMES.emerald;
  return ACCENT_THEMES[plan.accent] || ACCENT_THEMES.emerald;
}

function ensureValidActivePlaylist() {
  if (state.plans.length === 0) return;
  if (!getPlanById(state.tracker.activePlaylist)) {
    state.tracker.activePlaylist = state.plans[0].id;
  }
}

function getAllSongs() {
  const planSongs = state.plans.flatMap((plan) =>
    plan.songs.map((song) => ({
      ...song,
      tab: plan.id,
    }))
  );
  return [...planSongs, ...state.tracker.customSongs];
}

function findSongById(songId) {
  return getAllSongs().find((s) => s.id === songId) || null;
}

function getSongProgress(songId) {
  return state.tracker.progress[songId] || { status: 'todo', speed: null, notes: '' };
}

function getSongArtist(song) {
  if (song.artist) return song.artist;
  const plan = getPlanById(song.tab);
  if (plan?.searchArtist) return plan.searchArtist;
  if (String(song.metaLabel || '').toLowerCase().includes('artista')) {
    return song.meta;
  }
  return '';
}

function getSongSearchQuery(song) {
  const cleanTitle = song.title.replace(/\s*\(Acústico\)/i, '').trim();
  const artist = getSongArtist(song);
  return artist ? `${artist} ${cleanTitle}` : cleanTitle;
}

function writeLocalStorageMirror() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeTab: state.tracker.activePlaylist,
        progress: state.tracker.progress,
        customSongs: state.tracker.customSongs,
        linkedTabs: state.tracker.linkedTabs,
        favoriteFiles: state.tracker.favoriteFiles,
        favoriteSongs: state.tracker.favoriteSongs,
        fileInstruments: state.tracker.fileInstruments,
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

async function flushTrackerToServer() {
  try {
    const res = await fetch('/api/tracker', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state.tracker),
    });
    if (!res.ok) {
      throw new Error('Falha ao salvar progresso no servidor');
    }
  } catch (err) {
    console.error(err);
    showToast('Erro ao salvar progresso no arquivo local.', 'error');
  }
}

function persistTracker(immediate = true) {
  writeLocalStorageMirror();
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }

  if (immediate) {
    void flushTrackerToServer();
  } else {
    persistTimer = setTimeout(() => {
      persistTimer = null;
      void flushTrackerToServer();
    }, 450);
  }
}

function isTrackerEmpty(trackerData) {
  if (!trackerData) return true;
  const hasProgress = Object.keys(trackerData.progress || {}).length > 0;
  const hasCustom = (trackerData.customSongs || []).length > 0;
  const hasLinks = Object.keys(trackerData.linkedTabs || {}).length > 0;
  const hasFavorites = (trackerData.favoriteFiles || []).length > 0;
  const hasFavoriteSongs = (trackerData.favoriteSongs || []).length > 0;
  const hasInstruments = Object.keys(trackerData.fileInstruments || {}).length > 0;
  return (
    !hasProgress &&
    !hasCustom &&
    !hasLinks &&
    !hasFavorites &&
    !hasFavoriteSongs &&
    !hasInstruments
  );
}

async function loadPlans(showFeedback = false) {
  try {
    const res = await fetch('/api/plans');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao carregar planos');

    state.plans = Array.isArray(data.plans) ? data.plans : [];
    state.planErrors = Array.isArray(data.errors) ? data.errors : [];
    ensureValidActivePlaylist();
    populatePlanSelects();

    if (showFeedback) {
      if (state.planErrors.length > 0) {
        showToast(
          `${state.plans.length} plano(s) carregados (${state.planErrors.length} arquivo(s) com erro).`,
          'error'
        );
      } else {
        showToast(`${state.plans.length} plano(s) carregados de ./plans/.`);
      }
    }
  } catch (err) {
    showToast(err.message || 'Erro ao carregar planos', 'error');
  }
}

async function loadInitialData() {
  const [plansRes, trackerRes, libraryRes] = await Promise.allSettled([
    fetch('/api/plans'),
    fetch('/api/tracker'),
    fetch('/api/library'),
  ]);

  if (plansRes.status === 'fulfilled' && plansRes.value.ok) {
    const plansData = await plansRes.value.json();
    state.plans = Array.isArray(plansData.plans) ? plansData.plans : [];
    state.planErrors = Array.isArray(plansData.errors) ? plansData.errors : [];
  }

  if (trackerRes.status === 'fulfilled' && trackerRes.value.ok) {
    const serverTracker = await trackerRes.value.json();
    state.tracker = {
      activePlaylist:
        typeof serverTracker.activePlaylist === 'string' &&
        PLAN_SLUG_REGEX.test(serverTracker.activePlaylist)
          ? serverTracker.activePlaylist
          : 'beatles',
      progress: serverTracker.progress || {},
      customSongs: Array.isArray(serverTracker.customSongs) ? serverTracker.customSongs : [],
      linkedTabs: serverTracker.linkedTabs || {},
      favoriteFiles: Array.isArray(serverTracker.favoriteFiles)
        ? serverTracker.favoriteFiles
        : [],
      favoriteSongs: Array.isArray(serverTracker.favoriteSongs)
        ? serverTracker.favoriteSongs
        : [],
      fileInstruments:
        serverTracker.fileInstruments && typeof serverTracker.fileInstruments === 'object'
          ? serverTracker.fileInstruments
          : {},
    };
  }

  // Migrate legacy localStorage data if server store is still empty
  if (isTrackerEmpty(state.tracker)) {
    try {
      const rawLocal = localStorage.getItem(STORAGE_KEY);
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal);
        if (parsed && typeof parsed === 'object') {
          const candidateSlug = parsed.activeTab || parsed.activePlaylist;
          state.tracker = {
            activePlaylist:
              typeof candidateSlug === 'string' && PLAN_SLUG_REGEX.test(candidateSlug)
                ? candidateSlug
                : 'beatles',
            progress: parsed.progress || {},
            customSongs: Array.isArray(parsed.customSongs) ? parsed.customSongs : [],
            linkedTabs: parsed.linkedTabs || {},
            favoriteFiles: Array.isArray(parsed.favoriteFiles) ? parsed.favoriteFiles : [],
            favoriteSongs: Array.isArray(parsed.favoriteSongs) ? parsed.favoriteSongs : [],
            fileInstruments:
              parsed.fileInstruments && typeof parsed.fileInstruments === 'object'
                ? parsed.fileInstruments
                : {},
          };
          if (!isTrackerEmpty(state.tracker)) {
            await flushTrackerToServer();
          }
        }
      }
    } catch {
      // Ignore malformed legacy localStorage
    }
  }

  if (libraryRes.status === 'fulfilled' && libraryRes.value.ok) {
    const libData = await libraryRes.value.json();
    state.library.tabsDir = libData.tabsDir || '';
    state.library.files = Array.isArray(libData.files) ? libData.files : [];
  }

  ensureValidActivePlaylist();
  populatePlanSelects();
  writeLocalStorageMirror();
}

async function refreshLibrary() {
  try {
    const res = await fetch('/api/library');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao carregar biblioteca');
    state.library.tabsDir = data.tabsDir || '';
    state.library.files = Array.isArray(data.files) ? data.files : [];
    renderAll();
  } catch (err) {
    showToast(err.message || 'Erro ao atualizar biblioteca', 'error');
  }
}

function populatePlanSelects() {
  const newSongTabSelect = document.getElementById('new-song-tab');
  if (newSongTabSelect) {
    const prev = newSongTabSelect.value;
    newSongTabSelect.innerHTML = state.plans
      .map(
        (plan) =>
          `<option value="${escapeHtml(plan.id)}">${escapeHtml(plan.name)} (${escapeHtml(plan.instrument)})</option>`
      )
      .join('');
    if (getPlanById(prev)) {
      newSongTabSelect.value = prev;
    } else if (getPlanById(state.tracker.activePlaylist)) {
      newSongTabSelect.value = state.tracker.activePlaylist;
    }
  }

  populateLevelSelectsForPlan(state.tracker.activePlaylist);
}

function getAvailableLevelsForPlan(planId) {
  const plan = getPlanById(planId);
  const levelSet = new Set();
  if (plan) {
    Object.keys(plan.levels || {}).forEach((k) => {
      const n = Number(k);
      if (Number.isInteger(n) && n >= 1) levelSet.add(n);
    });
    plan.songs.forEach((s) => levelSet.add(s.level));
  }
  state.tracker.customSongs
    .filter((s) => s.tab === planId)
    .forEach((s) => levelSet.add(s.level));

  if (levelSet.size === 0) {
    return [1, 2, 3, 4];
  }
  return Array.from(levelSet).sort((a, b) => a - b);
}

function populateLevelSelectsForPlan(planId) {
  const levels = getAvailableLevelsForPlan(planId);

  const filterSelect = document.getElementById('level-filter');
  if (filterSelect) {
    const prev = filterSelect.value;
    filterSelect.innerHTML =
      '<option value="all">Todos os níveis</option>' +
      levels.map((lvl) => `<option value="${lvl}">Nível ${lvl}</option>`).join('');
    if (prev === 'all' || levels.includes(Number(prev))) {
      filterSelect.value = prev;
    } else {
      filterSelect.value = 'all';
    }
  }

  const newSongPlanId = document.getElementById('new-song-tab')?.value || planId;
  const newSongLevels = getAvailableLevelsForPlan(newSongPlanId);
  const newLevelSelect = document.getElementById('new-song-level');
  if (newLevelSelect) {
    const prevNew = newLevelSelect.value;
    newLevelSelect.innerHTML = newSongLevels
      .map((lvl) => `<option value="${lvl}">Nível ${lvl}</option>`)
      .join('');
    if (newSongLevels.includes(Number(prevNew))) {
      newLevelSelect.value = prevNew;
    }
  }
}

// ============================================================================
// AUTO-MATCHING BETWEEN SONGS, SEARCH RESULTS & ./tabs/
// ============================================================================

function findLibraryFileExact(filename) {
  return state.library.files.find((f) => f.name === filename) || null;
}

function resolveSongTabFile(song) {
  const linkedName = state.tracker.linkedTabs[song.id];
  if (linkedName && findLibraryFileExact(linkedName)) {
    return { filename: linkedName, mode: 'linked' };
  }

  if (state.library.files.length === 0) return null;

  const titleVariants = [song.title];
  const withoutParens = song.title.replace(/\([^)]*\)/g, '').trim();
  if (withoutParens && withoutParens !== song.title) {
    titleVariants.push(withoutParens);
  }

  const artistNorm = normalizeText(getSongArtist(song));
  const artistWords = artistNorm.split(' ').filter((w) => w.length >= 3);

  for (const variant of titleVariants) {
    const titleTokens = normalizeText(variant).split(' ').filter((t) => t.length >= 2);
    if (titleTokens.length === 0) continue;

    let bestMatch = null;
    let bestScore = -1;

    for (const file of state.library.files) {
      const fileNorm = normalizeText(stripExt(file.name));
      const matchesAll = titleTokens.every((tok) => fileNorm.includes(tok));
      if (!matchesAll) continue;

      let score = titleTokens.length * 10;
      if (artistWords.some((aw) => fileNorm.includes(aw))) {
        score += 20;
      }
      if (score > bestScore) {
        bestScore = score;
        bestMatch = file.name;
      }
    }

    if (bestMatch) {
      return { filename: bestMatch, mode: 'auto' };
    }
  }

  return null;
}

function findLinkedSongsForFilename(filename) {
  const matches = [];
  const allSongs = getAllSongs();
  for (const song of allSongs) {
    const resolved = resolveSongTabFile(song);
    if (resolved && resolved.filename === filename) {
      matches.push({ song, mode: resolved.mode });
    }
  }
  return matches;
}

function findExistingFileForSearchResult(item) {
  const recorded = state.search.downloadedByResultId.get(item.id);
  if (recorded && findLibraryFileExact(recorded)) {
    return recorded;
  }

  const expectedBase = sanitizeBaseForMatch(`${item.artist}-${item.title}`);
  if (!expectedBase) return null;

  const match = state.library.files.find(
    (f) => sanitizeBaseForMatch(stripExt(f.name)) === expectedBase
  );
  return match ? match.name : null;
}

// ============================================================================
// FAVORITES, FILE TYPE & INSTRUMENT INFERENCE
// ============================================================================

function isFavoriteFile(filename) {
  return state.tracker.favoriteFiles.includes(filename);
}

function isFavoriteSong(songId) {
  if (!songId) return false;
  if (state.tracker.favoriteSongs.includes(songId)) return true;
  const song = findSongById(songId);
  const tabMatch = song ? resolveSongTabFile(song) : null;
  return Boolean(tabMatch && isFavoriteFile(tabMatch.filename));
}

function syncFavoriteFileForLinkedSong(songId, filename) {
  if (!songId || !filename) return false;
  if (
    state.tracker.favoriteSongs.includes(songId) &&
    !state.tracker.favoriteFiles.includes(filename)
  ) {
    state.tracker.favoriteFiles = [filename, ...state.tracker.favoriteFiles];
    return true;
  }
  return false;
}

function toggleFavoriteSong(songId) {
  if (!songId) return;
  const song = findSongById(songId);
  const tabMatch = song ? resolveSongTabFile(song) : null;
  const currentlyFavorite = isFavoriteSong(songId);

  if (currentlyFavorite) {
    state.tracker.favoriteSongs = state.tracker.favoriteSongs.filter((id) => id !== songId);
    if (tabMatch) {
      state.tracker.favoriteFiles = state.tracker.favoriteFiles.filter(
        (f) => f !== tabMatch.filename
      );
    }
    showToast('Música removida das favoritas.');
  } else {
    state.tracker.favoriteSongs = [
      songId,
      ...state.tracker.favoriteSongs.filter((id) => id !== songId),
    ];
    if (tabMatch) {
      state.tracker.favoriteFiles = [
        tabMatch.filename,
        ...state.tracker.favoriteFiles.filter((f) => f !== tabMatch.filename),
      ];
    }
    showToast('Música adicionada às favoritas ⭐');
  }

  persistTracker(true);
  renderAll();
}

function toggleFavoriteFile(filename) {
  if (!filename) return;
  const exists = isFavoriteFile(filename);
  if (exists) {
    state.tracker.favoriteFiles = state.tracker.favoriteFiles.filter((f) => f !== filename);
    const linkedSongIds = new Set(
      findLinkedSongsForFilename(filename).map((m) => m.song.id)
    );
    if (linkedSongIds.size > 0) {
      state.tracker.favoriteSongs = state.tracker.favoriteSongs.filter(
        (id) => !linkedSongIds.has(id)
      );
    }
    showToast('Removido das favoritas.');
  } else {
    state.tracker.favoriteFiles = [filename, ...state.tracker.favoriteFiles.filter((f) => f !== filename)];
    showToast('Adicionado às favoritas ⭐');
  }
  persistTracker(true);
  renderAll();
}

function getValidInstrumentOption(id) {
  return LIBRARY_INSTRUMENT_OPTIONS.find((opt) => opt.id === id) || null;
}

function setFileInstrument(filename, instrumentValue) {
  if (!filename) return;
  const trimmed = String(instrumentValue || '').trim();
  if (!trimmed) {
    delete state.tracker.fileInstruments[filename];
  } else if (getValidInstrumentOption(trimmed)) {
    state.tracker.fileInstruments[filename] = trimmed;
  } else {
    return;
  }
  persistTracker(true);
  renderAll();
}

function getLibraryFileKind(file) {
  if (file?.kind === 'chord' || file?.kind === 'tab') return file.kind;
  return String(file?.ext || '').toLowerCase() === '.txt' ? 'chord' : 'tab';
}

function inferFileInstruments(file) {
  const categories = [];
  const addCategory = (cat) => {
    if (cat && cat !== 'all' && !categories.includes(cat)) {
      categories.push(cat);
    }
  };

  const saved = state.tracker.fileInstruments?.[file.name];
  if (saved) addCategory(saved);

  for (const match of findLinkedSongsForFilename(file.name)) {
    const plan = getPlanById(match.song.tab);
    const cat = mapPlanInstrumentToCategory(plan?.instrument);
    addCategory(cat);
  }

  if (categories.length === 0) {
    const norm = normalizeText(stripExt(file.name));
    if (/\b(bass|baixo)\b/.test(norm)) addCategory('bass');
    if (/\b(ukulele|ukelele|uke)\b/.test(norm)) addCategory('ukulele');
    if (/\b(acoustic|violao|fingerstyle)\b/.test(norm)) addCategory('acoustic');
    if (/\b(guitar|guitarra)\b/.test(norm) && !/\bbass\b/.test(norm)) addCategory('guitar');
    if (/\b(drum|drums|bateria)\b/.test(norm)) addCategory('drums');
    if (/\b(piano|keys|keyboard|teclado)\b/.test(norm)) addCategory('keys');
    if (/\b(vocal|vocals|voz)\b/.test(norm)) addCategory('vocals');
  }

  return categories;
}

function getPrimaryInstrumentMeta(file) {
  const inferred = inferFileInstruments(file);
  if (inferred.length === 0) return null;
  return getValidInstrumentOption(inferred[0]);
}

// ============================================================================
// SERVER ACTIONS (OPEN TUXGUITAR, DOWNLOAD, DELETE, OPEN FOLDER)
// ============================================================================

async function openTabInTuxGuitar(filename, triggerBtn = null) {
  const originalText = triggerBtn ? triggerBtn.textContent : '';
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = 'Abrindo...';
  }

  try {
    const res = await fetch('/api/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao abrir arquivo');

    const via =
      data.openedWith === 'tuxguitar' ? 'TuxGuitar' : 'aplicativo padrão do sistema';
    showToast(`Abrindo ${filename} via ${via}.`);
  } catch (err) {
    showToast(err.message || 'Erro ao abrir no TuxGuitar', 'error');
  } finally {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = originalText;
    }
  }
}

async function openTabsFolder() {
  try {
    const res = await fetch('/api/library/open-folder', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao abrir pasta');
    showToast('Pasta ./tabs aberta no gerenciador de arquivos.');
  } catch (err) {
    showToast(err.message || 'Erro ao abrir pasta ./tabs', 'error');
  }
}

async function deleteLibraryFile(filename) {
  const confirmed = window.confirm(
    `Excluir "${filename}" da pasta ./tabs/? Esta ação remove o arquivo do disco.`
  );
  if (!confirmed) return;

  try {
    const res = await fetch(`/api/library/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao excluir arquivo');

    for (const [songId, linkedFile] of Object.entries(state.tracker.linkedTabs)) {
      if (linkedFile === filename) {
        delete state.tracker.linkedTabs[songId];
      }
    }
    state.tracker.favoriteFiles = state.tracker.favoriteFiles.filter((f) => f !== filename);
    delete state.tracker.fileInstruments[filename];
    for (const [resultId, dlFile] of state.search.downloadedByResultId.entries()) {
      if (dlFile === filename) {
        state.search.downloadedByResultId.delete(resultId);
      }
    }

    writeLocalStorageMirror();
    showToast(`Arquivo ${filename} removido.`);
    await refreshLibrary();
  } catch (err) {
    showToast(err.message || 'Erro ao excluir tablatura', 'error');
  }
}

async function downloadSearchResult(item, triggerBtn = null) {
  const originalText = triggerBtn ? triggerBtn.textContent : '';
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = 'Baixando...';
  }

  try {
    const res = await fetch('/api/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pageUrl: item.pageUrl,
        downloadUrl: item.downloadUrl,
        title: item.title,
        artist: item.artist,
        source: item.source,
        fileFormat: item.fileFormat,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Falha no download');

    const savedName = data.file.name;
    state.search.downloadedByResultId.set(item.id, savedName);

    let inferredCat = null;
    let trackerChanged = false;

    if (state.search.pendingLinkSongId) {
      const targetSong = findSongById(state.search.pendingLinkSongId);
      state.tracker.linkedTabs[state.search.pendingLinkSongId] = savedName;
      syncFavoriteFileForLinkedSong(state.search.pendingLinkSongId, savedName);
      trackerChanged = true;
      const plan = targetSong ? getPlanById(targetSong.tab) : null;
      const planCat = mapPlanInstrumentToCategory(plan?.instrument);
      if (planCat !== 'all') inferredCat = planCat;
    } else if (state.search.selectedInstrument !== 'all') {
      inferredCat = state.search.selectedInstrument;
    } else if (Array.isArray(item.instrumentCategories) && item.instrumentCategories.length === 1) {
      inferredCat = item.instrumentCategories[0];
    }

    if (inferredCat && getValidInstrumentOption(inferredCat) && !state.tracker.fileInstruments[savedName]) {
      state.tracker.fileInstruments[savedName] = inferredCat;
      trackerChanged = true;
    }

    if (trackerChanged) {
      persistTracker(true);
    }

    let toastMsg = `Salvo em ./tabs/${savedName}`;
    if (state.search.pendingLinkSongId) {
      const targetSong = findSongById(state.search.pendingLinkSongId);
      if (targetSong) {
        toastMsg = `Baixado e vinculado a "${targetSong.title}"!`;
      }
    }

    showToast(toastMsg);
    await refreshLibrary();
  } catch (err) {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = originalText;
    }
    showToast(err.message || 'Erro ao baixar tablatura', 'error');
  }
}

// ============================================================================
// NAVIGATION & SEARCH
// ============================================================================

function switchView(view) {
  if (!VALID_VIEWS.has(view)) return;
  state.activeView = view;
  renderViewVisibility();
  renderAll();
}

function mapPlanInstrumentToCategory(planInstrument) {
  const norm = normalizeText(planInstrument || '');
  if (norm.includes('baixo') || norm.includes('bass')) return 'bass';
  if (norm.includes('ukulele') || norm.includes('uke')) return 'ukulele';
  if (norm.includes('violao')) return 'acoustic';
  if (norm.includes('guitar')) return 'guitar';
  if (norm.includes('bateria') || norm.includes('drum')) return 'drums';
  if (norm.includes('teclado') || norm.includes('piano') || norm.includes('key')) return 'keys';
  if (norm.includes('vocal') || norm.includes('voz')) return 'vocals';
  return 'all';
}

function startSearchForSong(songId) {
  const song = findSongById(songId);
  if (!song) return;

  const plan = getPlanById(song.tab);
  const targetInstrument = mapPlanInstrumentToCategory(plan?.instrument);
  const artist = getSongArtist(song);
  const query = getSongSearchQuery(song);

  state.search.pendingLinkSongId = songId;
  state.search.selectedInstrument = targetInstrument;
  state.search.query = query;
  document.getElementById('tab-search-input').value = query;
  switchView('search');
  void performTabSearch(query, {
    artist,
    song: song.title,
    instrument: targetInstrument !== 'all' ? targetInstrument : undefined,
  });
}

async function performTabSearch(query, hints = {}) {
  const q = query.trim();
  if (q.length < 2) {
    showToast('Digite pelo menos 2 caracteres para buscar.', 'error');
    return;
  }

  state.search.query = q;
  state.search.loading = true;
  renderSearchSection();

  try {
    const params = new URLSearchParams({ q });
    if (hints.artist) params.set('artist', hints.artist);
    if (hints.song) params.set('song', hints.song);
    const activeInstrument =
      hints.instrument ||
      (state.search.selectedInstrument !== 'all' ? state.search.selectedInstrument : undefined);
    if (activeInstrument) params.set('instrument', activeInstrument);

    const res = await fetch(`/api/search?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao buscar tablaturas');

    state.search.results = Array.isArray(data.results) ? data.results : [];
    state.search.providers = Array.isArray(data.providers) ? data.providers : [];
  } catch (err) {
    state.search.results = [];
    state.search.providers = [];
    showToast(err.message || 'Erro ao realizar busca', 'error');
  } finally {
    state.search.loading = false;
    renderSearchSection();
  }
}

async function uploadLocalTabFile(file, linkSongId = null) {
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const dataUrl = String(e.target?.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const contentBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      if (!contentBase64) {
        throw new Error('Não foi possível ler o arquivo selecionado.');
      }

      const res = await fetch('/api/library/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentBase64,
          linkSongId: linkSongId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao importar arquivo .gp');
      }

      if (data.linkedSongId) {
        state.tracker.linkedTabs[data.linkedSongId] = data.file.name;
        if (syncFavoriteFileForLinkedSong(data.linkedSongId, data.file.name)) {
          persistTracker(true);
        } else {
          writeLocalStorageMirror();
        }
        const linkedSong = findSongById(data.linkedSongId);
        showToast(
          linkedSong
            ? `Arquivo ${data.file.name} importado e vinculado a "${linkedSong.title}"!`
            : `Arquivo ${data.file.name} importado para ./tabs/`
        );
      } else {
        showToast(`Arquivo ${data.file.name} importado para ./tabs/`);
      }

      await refreshLibrary();
    } catch (err) {
      showToast(err.message || 'Erro ao importar arquivo .gp', 'error');
    }
  };
  reader.readAsDataURL(file);
}

// ============================================================================
// RENDERING
// ============================================================================

function renderViewVisibility() {
  for (const view of VALID_VIEWS) {
    const section = document.getElementById(`view-${view}`);
    if (!section) continue;
    if (state.activeView === view) {
      section.classList.remove('hidden');
      section.classList.add('flex');
    } else {
      section.classList.add('hidden');
      section.classList.remove('flex');
    }
  }

  document.querySelectorAll('.nav-tab-btn[data-nav-view]').forEach((btn) => {
    const isActive = btn.getAttribute('data-nav-view') === state.activeView;
    btn.className = `nav-tab-btn inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition cursor-pointer ${
      isActive
        ? 'bg-zinc-100 text-zinc-950 border-zinc-100 shadow-sm'
        : 'bg-zinc-900/70 text-zinc-300 border-zinc-800 hover:bg-zinc-800 hover:text-white'
    }`;
  });

  document.getElementById('nav-library-count').textContent = String(state.library.files.length);
}

function computeStats() {
  const allSongs = getAllSongs();
  const totalAll = allSongs.length;
  let masteredAll = 0;
  let practicingAll = 0;
  const byPlaylist = {};

  for (const plan of state.plans) {
    const songs = allSongs.filter((s) => s.tab === plan.id);
    const total = songs.length;
    const mastered = songs.filter((s) => getSongProgress(s.id).status === 'mastered').length;
    const practicing = songs.filter((s) => getSongProgress(s.id).status === 'practicing').length;
    masteredAll += mastered;
    practicingAll += practicing;
    byPlaylist[plan.id] = {
      total,
      mastered,
      practicing,
      pct: total ? Math.round((mastered / total) * 100) : 0,
    };
  }

  return {
    totalAll,
    masteredAll,
    practicingAll,
    globalPct: totalAll ? Math.round((masteredAll / totalAll) * 100) : 0,
    globalPracticingPct: totalAll ? Math.round((practicingAll / totalAll) * 100) : 0,
    byPlaylist,
  };
}

function renderProgressBars(stats) {
  document.getElementById('home-global-stats').textContent =
    `${stats.masteredAll}/${stats.totalAll} dominadas • ${stats.practicingAll} praticando`;
  document.getElementById('home-global-percent').textContent = `${stats.globalPct}%`;
  document.getElementById('home-bar-mastered').style.width = `${stats.globalPct}%`;
  document.getElementById('home-bar-practicing').style.width = `${stats.globalPracticingPct}%`;

  document.getElementById('global-stats-text').textContent =
    `${stats.masteredAll}/${stats.totalAll} dominadas • ${stats.practicingAll} praticando`;
  document.getElementById('global-percent-text').textContent = `${stats.globalPct}%`;
  document.getElementById('global-bar-mastered').style.width = `${stats.globalPct}%`;
  document.getElementById('global-bar-practicing').style.width = `${stats.globalPracticingPct}%`;
}

function renderTrackerPlaylists(stats) {
  const errorsBanner = document.getElementById('plan-errors-banner');
  if (state.planErrors.length > 0) {
    errorsBanner.classList.remove('hidden');
    errorsBanner.innerHTML = `<strong>Atenção ao ler ./plans/:</strong> ${state.planErrors
      .map((e) => `${escapeHtml(e.file)} (${escapeHtml(e.error)})`)
      .join(' · ')}`;
  } else {
    errorsBanner.classList.add('hidden');
    errorsBanner.textContent = '';
  }

  const grid = document.getElementById('tracker-playlists-grid');
  if (state.plans.length === 0) {
    grid.innerHTML = `
      <div class="md:col-span-3 rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-center text-sm text-zinc-400">
        Nenhum plano encontrado em <code class="text-zinc-300">./plans/</code>. Clique em <strong>+ Importar Plano JSON</strong> para criar o primeiro!
      </div>
    `;
    return;
  }

  grid.innerHTML = state.plans
    .map((plan) => {
      const theme = getPlanTheme(plan);
      const p = stats.byPlaylist[plan.id] || { total: 0, mastered: 0, practicing: 0, pct: 0 };
      const isActive = state.tracker.activePlaylist === plan.id;

      return `
        <button
          type="button"
          data-playlist="${escapeHtml(plan.id)}"
          class="text-left p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col gap-2.5 ${
            isActive ? theme.activeCard : theme.inactiveCard
          }"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${theme.badge}">${escapeHtml(plan.instrument)}</span>
            <span class="text-sm font-bold ${theme.levelAccent}">${p.pct}%</span>
          </div>
          <div>
            <h2 class="text-base sm:text-lg font-bold text-white">${escapeHtml(plan.name)}</h2>
            <p class="text-xs text-zinc-400 mt-0.5">${p.mastered} de ${p.total} dominadas • ${p.practicing} praticando</p>
          </div>
          <div class="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <div class="h-full ${theme.barColor} transition-all duration-500" style="width: ${p.pct}%"></div>
          </div>
        </button>
      `;
    })
    .join('');
}

function renderHomeView(stats) {
  const playlistsSummary = document.getElementById('home-playlists-summary');
  if (state.plans.length === 0) {
    playlistsSummary.innerHTML = `
      <div class="md:col-span-3 rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-400">
        Nenhum plano carregado em <code class="text-zinc-300">./plans/</code>.
      </div>
    `;
  } else {
    playlistsSummary.innerHTML = state.plans
      .map((plan) => {
        const theme = getPlanTheme(plan);
        const p = stats.byPlaylist[plan.id] || { total: 0, mastered: 0, practicing: 0, pct: 0 };
        return `
          <button
            type="button"
            data-action="open-playlist"
            data-playlist="${escapeHtml(plan.id)}"
            class="text-left p-3.5 rounded-xl border border-zinc-800 bg-zinc-950/70 hover:border-zinc-700 hover:bg-zinc-900 transition cursor-pointer flex flex-col gap-2"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${theme.badge}">${escapeHtml(plan.instrument)}</span>
              <span class="text-xs font-bold ${theme.levelAccent}">${p.pct}%</span>
            </div>
            <div>
              <div class="text-sm font-bold text-white">${escapeHtml(plan.name)}</div>
              <div class="text-xs text-zinc-400">${p.mastered}/${p.total} dominadas · ${p.practicing} praticando</div>
            </div>
            <div class="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div class="h-full ${theme.barColor}" style="width: ${p.pct}%"></div>
            </div>
          </button>
        `;
      })
      .join('');
  }

  // Home Favorites Quick Access (Unified: Library Files + Tracker Songs)
  const homeFavListEl = document.getElementById('home-favorites-list');
  const homeFavCountEl = document.getElementById('home-favorites-count');
  if (homeFavListEl && homeFavCountEl) {
    const representedSongIds = new Set();
    const favoriteFileObjects = state.tracker.favoriteFiles
      .map((name) => findLibraryFileExact(name))
      .filter(Boolean);

    const fileCards = favoriteFileObjects.map((file) => {
      const linkedSongs = findLinkedSongsForFilename(file.name);
      for (const m of linkedSongs) {
        representedSongIds.add(m.song.id);
      }
      const instrumentMeta = getPrimaryInstrumentMeta(file);
      const subLabel =
        linkedSongs.length > 0
          ? linkedSongs.map((m) => m.song.title).join(', ')
          : formatBytes(file.size);
      return `
        <div class="rounded-xl border border-amber-500/25 bg-zinc-950/75 p-3 flex flex-col justify-between gap-2.5">
          <div class="min-w-0">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-zinc-800 text-zinc-200 border border-zinc-700">${escapeHtml(file.ext)}</span>
                ${instrumentMeta ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${escapeHtml(instrumentMeta.label)}</span>` : ''}
              </div>
              <button
                type="button"
                data-action="toggle-favorite"
                data-filename="${escapeHtml(file.name)}"
                class="shrink-0 text-base leading-none text-amber-400 hover:text-amber-300 transition cursor-pointer"
                title="Remover das favoritas"
              >★</button>
            </div>
            <p class="text-xs sm:text-sm font-semibold text-white truncate mt-1.5" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</p>
            <p class="text-[11px] text-zinc-400 truncate mt-0.5">${escapeHtml(subLabel)}</p>
          </div>
          <button
            type="button"
            data-action="open-tux"
            data-filename="${escapeHtml(file.name)}"
            class="w-full px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 transition cursor-pointer"
          >
            🎸 Abrir no TuxGuitar
          </button>
        </div>
      `;
    });

    const songOnlyCards = [];
    for (const songId of state.tracker.favoriteSongs) {
      if (representedSongIds.has(songId)) continue;
      const song = findSongById(songId);
      if (!song) continue;
      const tabMatch = resolveSongTabFile(song);
      if (tabMatch && isFavoriteFile(tabMatch.filename)) continue;

      representedSongIds.add(songId);
      const plan = getPlanById(song.tab);
      const theme = getPlanTheme(plan);
      const planLabel = plan ? plan.name : song.tab;

      songOnlyCards.push(`
        <div class="rounded-xl border border-amber-500/25 bg-zinc-950/75 p-3 flex flex-col justify-between gap-2.5">
          <div class="min-w-0">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                ${plan ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border ${theme.badge}">${escapeHtml(plan.instrument)}</span>` : ''}
                <span class="px-1.5 py-0.5 rounded text-[10px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-700 truncate max-w-[140px]">${escapeHtml(planLabel)}</span>
              </div>
              <button
                type="button"
                data-action="toggle-favorite-song"
                data-song-id="${escapeHtml(song.id)}"
                class="shrink-0 text-base leading-none text-amber-400 hover:text-amber-300 transition cursor-pointer"
                title="Remover música das favoritas"
              >★</button>
            </div>
            <p class="text-xs sm:text-sm font-semibold text-white truncate mt-1.5" title="${escapeHtml(song.title)}">${escapeHtml(song.title)}</p>
            <p class="text-[11px] text-zinc-400 truncate mt-0.5">${escapeHtml(song.meta)}</p>
          </div>
          <div class="flex items-center gap-1.5">
            ${
              tabMatch
                ? `<button type="button" data-action="open-tux" data-filename="${escapeHtml(tabMatch.filename)}" class="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 transition cursor-pointer">🎸 Abrir Tab</button>`
                : `<button type="button" data-action="search-song" data-song-id="${escapeHtml(song.id)}" class="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/35 hover:bg-sky-500/25 transition cursor-pointer">Buscar .gp</button>`
            }
            <button
              type="button"
              data-action="open-song-in-tracker"
              data-song-id="${escapeHtml(song.id)}"
              class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
            >
              Trilha
            </button>
          </div>
        </div>
      `);
    }

    const combinedCards = [...fileCards, ...songOnlyCards];
    homeFavCountEl.textContent = String(combinedCards.length);

    if (combinedCards.length === 0) {
      homeFavListEl.innerHTML = `
        <div class="md:col-span-2 lg:col-span-3 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-3.5 text-xs text-zinc-400">
          Nenhuma música favoritada ainda. Clique em <strong class="text-amber-300">☆</strong> nos cards da <strong>Trilha de Estudos</strong> ou nos arquivos da <strong>Minha Biblioteca</strong> para criar seu acesso rápido aqui!
        </div>
      `;
    } else {
      homeFavListEl.innerHTML = combinedCards.slice(0, 6).join('');
    }
  }

  // Studying Now
  const studyingListEl = document.getElementById('home-studying-list');
  const allSongs = getAllSongs();
  const practicingSongs = allSongs.filter((s) => getSongProgress(s.id).status === 'practicing');

  if (practicingSongs.length > 0) {
    studyingListEl.innerHTML = practicingSongs
      .slice(0, 6)
      .map((song) => {
        const prog = getSongProgress(song.id);
        const plan = getPlanById(song.tab);
        const theme = getPlanTheme(plan);
        const planLabel = plan ? plan.name : song.tab;
        const tabMatch = resolveSongTabFile(song);
        return `
          <div class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 flex flex-col gap-2.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-bold text-white">${escapeHtml(song.title)}</span>
                  <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${theme.badge}">${escapeHtml(planLabel)}</span>
                  ${Number.isFinite(Number(prog.speed)) && Number(prog.speed) > 0 ? `<span class="text-[11px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-semibold">${escapeHtml(String(Number(prog.speed)))}%</span>` : ''}
                </div>
                ${prog.notes ? `<p class="text-xs text-zinc-400 mt-1 line-clamp-2">${escapeHtml(prog.notes)}</p>` : `<p class="text-xs text-zinc-500 mt-1">${escapeHtml(song.training)}</p>`}
              </div>
              <button
                type="button"
                data-action="set-status"
                data-song-id="${escapeHtml(song.id)}"
                data-status="mastered"
                class="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition cursor-pointer"
                title="Marcar como dominada"
              >
                ✓ Dominada
              </button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${
                tabMatch
                  ? `<button type="button" data-action="open-tux" data-filename="${escapeHtml(tabMatch.filename)}" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition cursor-pointer">🎸 Abrir no TuxGuitar</button>
                     <span class="text-[11px] text-zinc-400 truncate max-w-[200px]" title="${escapeHtml(tabMatch.filename)}">${escapeHtml(tabMatch.filename)}</span>`
                  : `<button type="button" data-action="search-song" data-song-id="${escapeHtml(song.id)}" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/35 hover:bg-sky-500/25 transition cursor-pointer">Buscar &amp; Baixar .gp</button>
                     <button type="button" data-action="open-link-modal" data-song-id="${escapeHtml(song.id)}" class="px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition cursor-pointer">Vincular local</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');
  } else {
    const suggestions = allSongs
      .filter((s) => s.level === 1 && getSongProgress(s.id).status === 'todo')
      .slice(0, 3);
    studyingListEl.innerHTML = `
      <div class="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-3.5 text-xs text-zinc-400">
        Nenhuma música marcada como <strong class="text-zinc-200">Praticando</strong> ainda. Comece por uma sugestão de Nível 1 abaixo:
      </div>
      ${suggestions
        .map((song) => {
          const plan = getPlanById(song.tab);
          const theme = getPlanTheme(plan);
          const planLabel = plan ? plan.name : song.tab;
          const tabMatch = resolveSongTabFile(song);
          return `
            <div class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold text-white">${escapeHtml(song.title)}</span>
                  <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${theme.badge}">${escapeHtml(planLabel)}</span>
                </div>
                <p class="text-xs text-zinc-500 mt-0.5 truncate">${escapeHtml(song.training)}</p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                ${
                  tabMatch
                    ? `<button type="button" data-action="open-tux" data-filename="${escapeHtml(tabMatch.filename)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition cursor-pointer">Abrir no Tux</button>`
                    : ''
                }
                <button
                  type="button"
                  data-action="set-status"
                  data-song-id="${escapeHtml(song.id)}"
                  data-status="practicing"
                  class="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/35 hover:bg-sky-500/25 transition cursor-pointer"
                >
                  Praticar
                </button>
              </div>
            </div>
          `;
        })
        .join('')}
    `;
  }

  // Recent Tabs
  const recentTabsEl = document.getElementById('home-recent-tabs-list');
  const recentFiles = state.library.files.slice(0, 6);
  if (recentFiles.length === 0) {
    recentTabsEl.innerHTML = `
      <div class="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/50 p-6 text-center text-xs text-zinc-400">
        Nenhuma tablatura baixada em <code class="text-zinc-300">./tabs/</code> ainda. Use a busca acima para baixar sua primeira tab!
      </div>
    `;
    return;
  }

  recentTabsEl.innerHTML = recentFiles
    .map((file) => {
      const linkedSongs = findLinkedSongsForFilename(file.name);
      const isFav = isFavoriteFile(file.name);
      const linkedLabel =
        linkedSongs.length > 0
          ? `Vinculada a: ${linkedSongs.map((m) => m.song.title).join(', ')}`
          : `${formatBytes(file.size)} · ${formatDate(file.modifiedAt)}`;
      return `
        <div class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-zinc-800 text-zinc-200 border border-zinc-700">${escapeHtml(file.ext)}</span>
              <span class="text-sm font-semibold text-white truncate" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
            </div>
            <p class="text-xs text-zinc-400 mt-0.5 truncate">${escapeHtml(linkedLabel)}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-action="toggle-favorite"
              data-filename="${escapeHtml(file.name)}"
              class="px-2 py-1.5 rounded-lg text-sm border transition cursor-pointer ${
                isFav
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
                  : 'bg-zinc-900 text-zinc-500 border-zinc-800 hover:text-amber-300 hover:border-amber-500/35'
              }"
              title="${isFav ? 'Remover das favoritas' : 'Favoritar na biblioteca'}"
            >${isFav ? '★' : '☆'}</button>
            <button
              type="button"
              data-action="open-tux"
              data-filename="${escapeHtml(file.name)}"
              class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 transition cursor-pointer"
            >
              Abrir no TuxGuitar
            </button>
          </div>
        </div>
      `;
    })
    .join('');
}

function getExternalLinks(song) {
  const plan = getPlanById(song.tab);
  const queryBase = getSongSearchQuery(song);
  const encoded = encodeURIComponent(queryBase);

  const providers =
    plan?.externalLinks && plan.externalLinks.length > 0
      ? plan.externalLinks
      : ['songsterr', 'ultimate-guitar'];

  const linkMap = {
    songsterr: {
      label: 'Songsterr',
      url: `https://www.songsterr.com/?pattern=${encoded}`,
    },
    'ultimate-guitar': {
      label: 'Ultimate Guitar',
      url: `https://www.ultimate-guitar.com/search.php?search_type=title&value=${encoded}`,
    },
    cifraclub: {
      label: 'Cifra Club',
      url: `https://www.cifraclub.com.br/?q=${encoded}`,
    },
  };

  return providers.map((key) => linkMap[key]).filter(Boolean);
}

function renderSongCard(song, theme) {
  const prog = getSongProgress(song.id);
  const isExpanded = !!state.expandedNotes[song.id];
  const hasNotes = prog.notes && prog.notes.trim().length > 0;
  const links = getExternalLinks(song);
  const tabMatch = resolveSongTabFile(song);
  const isFavSong = isFavoriteSong(song.id);

  const statusStyles = {
    todo: 'bg-zinc-800/90 text-zinc-300 border-zinc-700',
    practicing: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    mastered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  };

  const cardBorder =
    prog.status === 'mastered'
      ? 'border-emerald-500/30 bg-zinc-900/90'
      : prog.status === 'practicing'
      ? 'border-sky-500/30 bg-zinc-900/80'
      : isFavSong
      ? 'border-amber-500/35 bg-zinc-900/70'
      : 'border-zinc-800/80 bg-zinc-900/50';

  const speeds = [60, 75, 85, 100];

  return `
    <article class="rounded-2xl border ${cardBorder} p-4 flex flex-col gap-3 transition-all hover:border-zinc-700">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h4 class="text-base font-bold text-white leading-snug">${escapeHtml(song.title)}</h4>
            ${song.isCustom ? '<span class="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">Custom</span>' : ''}
            ${
              tabMatch
                ? `<span class="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">.gp pronto</span>`
                : ''
            }
          </div>
          <p class="text-xs text-zinc-400 mt-0.5">
            <span class="text-zinc-500">${escapeHtml(song.metaLabel)}:</span> ${escapeHtml(song.meta)}
          </p>
        </div>

        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-action="toggle-favorite-song"
            data-song-id="${escapeHtml(song.id)}"
            class="w-8 h-8 rounded-lg border flex items-center justify-center text-base transition cursor-pointer ${
              isFavSong
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
                : 'bg-zinc-950/70 text-zinc-500 border-zinc-800 hover:text-amber-300 hover:border-amber-500/35'
            }"
            title="${isFavSong ? 'Remover das favoritas' : 'Favoritar música'}"
          >${isFavSong ? '★' : '☆'}</button>
          ${
            song.isCustom
              ? `<button type="button" data-action="delete-custom-song" data-song-id="${escapeHtml(song.id)}" class="text-zinc-500 hover:text-red-400 p-1.5 rounded-lg hover:bg-zinc-800 transition cursor-pointer" title="Remover música personalizada">
                   <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                 </button>`
              : ''
          }
        </div>
      </div>

      <p class="text-xs sm:text-sm text-zinc-300 leading-relaxed bg-zinc-950/60 border border-zinc-800/60 rounded-xl px-3 py-2">
        ${escapeHtml(song.training)}
      </p>

      <!-- TuxGuitar & Tab Integration Bar -->
      <div class="rounded-xl border border-zinc-800/80 bg-zinc-950/75 p-2.5 flex flex-wrap items-center justify-between gap-2">
        ${
          tabMatch
            ? `
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  data-action="open-tux"
                  data-filename="${escapeHtml(tabMatch.filename)}"
                  class="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition cursor-pointer"
                >
                  🎸 Abrir no TuxGuitar
                </button>
                <span class="text-[11px] text-zinc-400 truncate" title="${escapeHtml(tabMatch.filename)}">
                  ${tabMatch.mode === 'auto' ? 'Detectada: ' : ''}${escapeHtml(tabMatch.filename)}
                </span>
              </div>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  data-action="open-link-modal"
                  data-song-id="${escapeHtml(song.id)}"
                  class="px-2 py-1 rounded-lg text-[11px] text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
                  title="Trocar ou desvincular tab"
                >
                  Trocar
                </button>
                <button
                  type="button"
                  data-action="search-song"
                  data-song-id="${escapeHtml(song.id)}"
                  class="px-2 py-1 rounded-lg text-[11px] text-sky-400 hover:text-sky-300 hover:bg-zinc-800 transition cursor-pointer"
                  title="Buscar outra versão online"
                >
                  Buscar outra
                </button>
              </div>
            `
            : `
              <div class="flex flex-wrap items-center gap-2 w-full justify-between">
                <button
                  type="button"
                  data-action="search-song"
                  data-song-id="${escapeHtml(song.id)}"
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/35 hover:bg-sky-500/25 transition cursor-pointer"
                >
                  Buscar &amp; Baixar .gp
                </button>
                <button
                  type="button"
                  data-action="open-link-modal"
                  data-song-id="${escapeHtml(song.id)}"
                  class="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-zinc-300 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition cursor-pointer"
                >
                  Vincular arquivo local
                </button>
              </div>
            `
        }
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        ${[
          { key: 'todo', label: 'A estudar' },
          { key: 'practicing', label: 'Praticando' },
          { key: 'mastered', label: 'Dominada' },
        ]
          .map(
            (st) => `
              <button
                type="button"
                data-action="set-status"
                data-song-id="${escapeHtml(song.id)}"
                data-status="${st.key}"
                class="px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  prog.status === st.key
                    ? statusStyles[st.key]
                    : 'bg-zinc-950/60 text-zinc-500 border-zinc-800/80 hover:text-zinc-300 hover:border-zinc-700'
                }"
              >
                ${st.key === 'mastered' && prog.status === 'mastered' ? '✓ ' : ''}${st.label}
              </button>
            `
          )
          .join('')}
      </div>

      <div class="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-zinc-800/60">
        <div class="flex items-center gap-1.5">
          <span class="text-[11px] font-medium text-zinc-500">Velocidade:</span>
          <div class="flex items-center gap-1">
            ${speeds
              .map(
                (sp) => `
                  <button
                    type="button"
                    data-action="set-speed"
                    data-song-id="${escapeHtml(song.id)}"
                    data-speed="${sp}"
                    class="px-2 py-0.5 rounded-md text-[11px] border transition cursor-pointer ${
                      prog.speed === sp
                        ? theme.speedActive
                        : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-600 hover:text-zinc-200'
                    }"
                  >${sp}%</button>
                `
              )
              .join('')}
          </div>
        </div>

        <button
          type="button"
          data-action="toggle-notes"
          data-song-id="${escapeHtml(song.id)}"
          class="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg border transition cursor-pointer ${
            hasNotes
              ? 'bg-zinc-800 text-zinc-200 border-zinc-700'
              : 'text-zinc-400 border-transparent hover:text-zinc-200 hover:bg-zinc-800/70'
          }"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>
          Notas${hasNotes ? ' •' : ''}
        </button>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        ${links
          .map((lnk) => {
            const safeUrl = sanitizeHttpUrl(lnk.url);
            if (!safeUrl) return '';
            return `
              <a
                href="${escapeHtml(safeUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-white bg-zinc-950 border border-zinc-800 hover:border-zinc-600 px-2.5 py-1 rounded-lg transition"
              >
                ${escapeHtml(lnk.label)}
                <svg class="w-3 h-3 opacity-70" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"/></svg>
              </a>
            `;
          })
          .join('')}
      </div>

      ${
        isExpanded
          ? `
            <div class="pt-2 border-t border-zinc-800/60">
              <textarea
                rows="2"
                data-notes-song-id="${escapeHtml(song.id)}"
                placeholder="Ex: treinar compasso 12 em loop a 75% no TuxGuitar..."
                class="song-notes-input w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-600 resize-y"
              >${escapeHtml(prog.notes || '')}</textarea>
            </div>
          `
          : ''
      }
    </article>
  `;
}

function renderTrackerSongs() {
  const container = document.getElementById('songs-container');
  const activePlan = getPlanById(state.tracker.activePlaylist);
  if (!activePlan) {
    container.textContent = '';
    return;
  }

  const search = document.getElementById('tracker-search-input').value.trim().toLowerCase();
  const levelFilter = document.getElementById('level-filter').value;
  const statusFilter = document.getElementById('status-filter').value;
  const tabFileFilter = document.getElementById('tab-file-filter').value;
  const theme = getPlanTheme(activePlan);

  const tabSongs = getAllSongs().filter((s) => s.tab === activePlan.id);

  const trackerFavBtn = document.getElementById('tracker-only-favorites-btn');
  if (trackerFavBtn) {
    const favSongCount = tabSongs.filter((s) => isFavoriteSong(s.id)).length;
    const activeFav = !!state.trackerOnlyFavorites;
    trackerFavBtn.className = `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
      activeFav
        ? 'bg-amber-500 text-zinc-950 border-amber-400 shadow-sm'
        : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-amber-500/50 hover:text-amber-200'
    }`;
    trackerFavBtn.innerHTML = `<span>⭐</span><span>Só Favoritas (${favSongCount})</span>`;
  }

  const filtered = tabSongs.filter((song) => {
    const prog = getSongProgress(song.id);
    if (levelFilter !== 'all' && String(song.level) !== levelFilter) return false;
    if (statusFilter !== 'all' && prog.status !== statusFilter) return false;
    if (state.trackerOnlyFavorites && !isFavoriteSong(song.id)) return false;

    if (tabFileFilter !== 'all') {
      const hasTab = !!resolveSongTabFile(song);
      if (tabFileFilter === 'has-tab' && !hasTab) return false;
      if (tabFileFilter === 'no-tab' && hasTab) return false;
    }

    if (search) {
      const hay = `${song.title} ${song.meta} ${song.training} ${prog.notes || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="bg-zinc-900/50 border border-zinc-800/80 rounded-2xl p-10 text-center">
        <p class="text-zinc-300 font-semibold">Nenhuma música encontrada com esses filtros.</p>
        <p class="text-xs text-zinc-500 mt-1">Tente limpar a busca ou mudar o nível/status selecionado.</p>
      </div>
    `;
    return;
  }

  const presentLevels = Array.from(new Set(filtered.map((s) => s.level))).sort((a, b) => a - b);
  let html = '';
  for (const lvl of presentLevels) {
    const levelSongs = filtered.filter((s) => s.level === lvl);
    const levelTitle = activePlan.levels?.[String(lvl)] || `Nível ${lvl}`;
    const masteredCount = levelSongs.filter(
      (s) => getSongProgress(s.id).status === 'mastered'
    ).length;

    html += `
      <div class="flex flex-col gap-3">
        <div class="flex items-center justify-between border-b border-zinc-800/80 pb-2">
          <h3 class="text-sm sm:text-base font-bold ${theme.levelAccent}">${escapeHtml(levelTitle)}</h3>
          <span class="text-xs text-zinc-500 font-medium">${masteredCount}/${levelSongs.length} dominadas</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          ${levelSongs.map((song) => renderSongCard(song, theme)).join('')}
        </div>
      </div>
    `;
  }

  container.innerHTML = html;
}

function renderTips() {
  const container = document.getElementById('tips-container');
  const activePlan = getPlanById(state.tracker.activePlaylist);
  if (!activePlan) {
    container.textContent = '';
    return;
  }

  const tip = activePlan.tip || {
    title: 'Dica de Treino — TuxGuitar',
    body: 'Pressione F9 para abrir o Modo de Reprodução, reduza para 75% e marque Loop nos compassos difíceis antes de subir para 100%.',
  };

  const theme = getPlanTheme(activePlan);
  container.innerHTML = `
    <div class="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 flex flex-col sm:flex-row gap-3 items-start">
      <span class="text-xl">💡</span>
      <div class="text-xs sm:text-sm text-zinc-300 leading-relaxed">
        <p class="font-bold ${theme.levelAccent} mb-1">${escapeHtml(tip.title)}</p>
        <p>${escapeHtml(tip.body)}</p>
      </div>
    </div>
  `;
}

function renderInstrumentChips(baseResults) {
  const chipsContainer = document.getElementById('instrument-filter-chips');
  if (!chipsContainer) return;

  const hasResults = baseResults.length > 0;

  chipsContainer.innerHTML = INSTRUMENT_FILTERS.map((inst) => {
    const isActive = state.search.selectedInstrument === inst.id;
    let count = 0;
    if (hasResults) {
      if (inst.id === 'all') {
        count = baseResults.length;
      } else {
        count = baseResults.filter(
          (r) => Array.isArray(r.instrumentCategories) && r.instrumentCategories.includes(inst.id)
        ).length;
      }
    }

    const countLabel = hasResults ? ` (${count})` : '';
    const activeCls = isActive
      ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-bold'
      : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600 hover:text-white';

    return `
      <button
        type="button"
        data-instrument-filter="${escapeHtml(inst.id)}"
        class="px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${activeCls}"
      >
        ${escapeHtml(inst.label)}${countLabel}
      </button>
    `;
  }).join('');
}

function renderSearchSection() {
  const banner = document.getElementById('linking-banner');
  const bannerText = document.getElementById('linking-banner-text');
  const pendingSong = state.search.pendingLinkSongId
    ? findSongById(state.search.pendingLinkSongId)
    : null;

  if (pendingSong) {
    banner.classList.remove('hidden');
    banner.classList.add('flex');
    bannerText.textContent = ` Ao baixar um arquivo abaixo, ele será vinculado automaticamente a "${pendingSong.title}".`;
  } else {
    banner.classList.add('hidden');
    banner.classList.remove('flex');
  }

  const searchBtn = document.getElementById('tab-search-btn');
  searchBtn.disabled = state.search.loading;
  searchBtn.textContent = state.search.loading ? 'Buscando...' : 'Buscar Tabs';

  const providersBar = document.getElementById('providers-bar');
  providersBar.textContent = '';
  if (state.search.providers.length === 0) {
    providersBar.classList.add('hidden');
    providersBar.classList.remove('flex');
  } else {
    providersBar.classList.remove('hidden');
    providersBar.classList.add('flex');
    const providersFragment = document.createDocumentFragment();
    for (const p of state.search.providers) {
      const cls =
        p.status === 'ok'
          ? 'border-sky-500/35 bg-zinc-900/70 text-zinc-200'
          : p.status === 'blocked_by_policy'
          ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
          : 'border-red-500/35 bg-red-500/10 text-red-300';
      const text =
        p.status === 'ok'
          ? `${p.source}: ${p.count} resultado(s)`
          : p.status === 'blocked_by_policy'
          ? `${p.source}: bloqueio de política (HTTP 403)`
          : `${p.source}: erro (${p.message || 'indisponível'})`;

      const pill = document.createElement('div');
      pill.className = `inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${cls}`;

      const labelSpan = document.createElement('span');
      labelSpan.textContent = text;
      pill.appendChild(labelSpan);

      const safeManualUrl = sanitizeHttpUrl(p.manualSearchUrl);
      if (safeManualUrl) {
        const manualLink = document.createElement('a');
        manualLink.href = safeManualUrl;
        manualLink.target = '_blank';
        manualLink.rel = 'noopener noreferrer';
        manualLink.className =
          'px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-700 hover:border-zinc-500 text-xs text-zinc-200';
        manualLink.textContent = 'Buscar no site ↗';
        pill.appendChild(manualLink);
      }

      providersFragment.appendChild(pill);
    }
    providersBar.appendChild(providersFragment);
  }

  const resultsContainer = document.getElementById('results-container');
  const resultsCount = document.getElementById('results-count');
  const noDownloadableHint = document.getElementById('no-downloadable-hint');
  const onlyDownloadable = document.getElementById('only-downloadable-toggle').checked;
  const includeUnknown = document.getElementById('include-unknown-instruments-toggle').checked;

  const baseResults = onlyDownloadable
    ? state.search.results.filter((r) => r.downloadable !== false && r.source !== 'songsterr')
    : state.search.results;

  renderInstrumentChips(baseResults);

  if (state.search.loading) {
    noDownloadableHint.classList.add('hidden');
    noDownloadableHint.classList.remove('flex');
    resultsCount.textContent = 'Consultando portais...';
    resultsContainer.className =
      'bg-zinc-900/50 border border-dashed border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400';
    resultsContainer.textContent = 'Buscando tablaturas nos portais configurados...';
    return;
  }

  if (!state.search.query && state.search.results.length === 0) {
    noDownloadableHint.classList.add('hidden');
    noDownloadableHint.classList.remove('flex');
    resultsCount.textContent = 'Faça uma busca para começar';
    resultsContainer.className =
      'bg-zinc-900/50 border border-dashed border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400';
    resultsContainer.innerHTML =
      'Digite o nome do artista ou música acima (ex.: <strong class="text-zinc-200">Beatles Come Together</strong>) para buscar e baixar arquivos <code class="text-zinc-300">.gp*</code>.';
    return;
  }

  const hasAnyDownloadable = state.search.results.some((r) => r.downloadable !== false && r.source !== 'songsterr');
  if (!hasAnyDownloadable) {
    noDownloadableHint.classList.remove('hidden');
    noDownloadableHint.classList.add('flex');
  } else {
    noDownloadableHint.classList.add('hidden');
    noDownloadableHint.classList.remove('flex');
  }

  const selectedInstrument = state.search.selectedInstrument;
  const filtered = baseResults.filter((r) => {
    if (selectedInstrument === 'all') return true;
    const cats = Array.isArray(r.instrumentCategories) ? r.instrumentCategories : [];
    if (cats.includes(selectedInstrument)) return true;
    if (includeUnknown && !r.instrumentsKnown) return true;
    return false;
  });

  const isFiltered = onlyDownloadable || selectedInstrument !== 'all';
  resultsCount.textContent =
    `${filtered.length} tablatura(s) exibida(s)` +
    (isFiltered ? ` de ${state.search.results.length}` : '');

  if (filtered.length === 0) {
    resultsContainer.className =
      'bg-zinc-900/50 border border-dashed border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400';
    resultsContainer.textContent = isFiltered
      ? 'Nenhuma tablatura corresponde aos filtros selecionados. Tente selecionar "Todos" ou desmarcar os filtros acima.'
      : 'Nenhuma tablatura encontrada para esta busca.';
    return;
  }

  const sourceBadgeMap = {
    guitarprotabs: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    gtptabs: 'bg-teal-500/15 text-teal-300 border-teal-500/35',
    gprotab: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    songsterr: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  };
  const activeFilterMeta = INSTRUMENT_FILTERS.find((f) => f.id === selectedInstrument);

  resultsContainer.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5';
  resultsContainer.textContent = '';

  const resultsFragment = document.createDocumentFragment();
  for (const item of filtered) {
    const existingFile = findExistingFileForSearchResult(item);
    const sourceCls = sourceBadgeMap[item.source] || 'bg-zinc-800 text-zinc-300 border-zinc-700';
    const isDownloadable = item.downloadable !== false && item.source !== 'songsterr';
    const cats = Array.isArray(item.instrumentCategories) ? item.instrumentCategories : [];
    const matchesSelectedInstrument =
      selectedInstrument !== 'all' && cats.includes(selectedInstrument);
    const highlightCard =
      selectedInstrument === 'all' ? item.hasBass : matchesSelectedInstrument;

    const card = document.createElement('article');
    card.className = `rounded-2xl border ${highlightCard ? 'border-emerald-500/35' : 'border-zinc-800'} bg-zinc-900/70 p-4 flex flex-col justify-between gap-3.5 hover:border-zinc-700 transition`;

    const body = document.createElement('div');
    body.className = 'flex flex-col gap-1.5';

    const badgeRow = document.createElement('div');
    badgeRow.className = 'flex flex-wrap items-center gap-1.5';

    const sourceBadge = document.createElement('span');
    sourceBadge.className = `text-[11px] font-bold uppercase px-2 py-0.5 rounded-md border ${sourceCls}`;
    sourceBadge.textContent = String(item.source ?? '');
    badgeRow.appendChild(sourceBadge);

    if (item.fileFormat) {
      const formatBadge = document.createElement('span');
      formatBadge.className =
        'text-[11px] font-semibold uppercase px-2 py-0.5 rounded-md border border-zinc-700 bg-zinc-800/80 text-zinc-300';
      formatBadge.textContent = String(item.fileFormat);
      badgeRow.appendChild(formatBadge);
    }

    if (selectedInstrument !== 'all' && matchesSelectedInstrument && activeFilterMeta?.badgeLabel) {
      const instBadge = document.createElement('span');
      instBadge.className =
        'text-[11px] font-bold uppercase px-2 py-0.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
      instBadge.textContent = activeFilterMeta.badgeLabel;
      badgeRow.appendChild(instBadge);
    } else if (item.hasBass) {
      const bassBadge = document.createElement('span');
      bassBadge.className =
        'text-[11px] font-bold uppercase px-2 py-0.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
      bassBadge.textContent = 'Tem Baixo';
      badgeRow.appendChild(bassBadge);
    }

    if (!item.instrumentsKnown) {
      const unknownBadge = document.createElement('span');
      unknownBadge.className =
        'text-[11px] font-medium px-2 py-0.5 rounded-md border border-zinc-700 bg-zinc-800/60 text-zinc-400';
      unknownBadge.textContent = 'Faixas no arquivo';
      badgeRow.appendChild(unknownBadge);
    }

    if (existingFile) {
      const libBadge = document.createElement('span');
      libBadge.className =
        'text-[11px] font-semibold px-2 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-200';
      libBadge.textContent = 'Na biblioteca ✓';
      badgeRow.appendChild(libBadge);
    }

    const titleEl = document.createElement('h3');
    titleEl.className = 'text-sm sm:text-base font-bold text-white leading-snug break-words';
    titleEl.textContent = String(item.title ?? '');

    const artistEl = document.createElement('p');
    artistEl.className = 'text-xs text-zinc-400';
    artistEl.textContent = String(item.artist ?? '');

    body.appendChild(badgeRow);
    body.appendChild(titleEl);
    body.appendChild(artistEl);

    if (Array.isArray(item.instruments) && item.instruments.length > 0) {
      const tracksEl = document.createElement('p');
      tracksEl.className = 'text-[11px] text-zinc-500';
      tracksEl.textContent = `Faixas: ${item.instruments.join(', ')}`;
      body.appendChild(tracksEl);
    }

    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center gap-2';

    const safePageUrl = sanitizeHttpUrl(item.pageUrl);
    if (safePageUrl) {
      const openLink = document.createElement('a');
      openLink.href = safePageUrl;
      openLink.target = '_blank';
      openLink.rel = 'noopener noreferrer';
      openLink.className =
        'px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 text-zinc-300 border border-zinc-800 hover:border-zinc-600 hover:text-white transition';
      openLink.textContent = 'Abrir página ↗';
      actions.appendChild(openLink);
    }

    if (isDownloadable) {
      if (existingFile) {
        const openTuxBtn = document.createElement('button');
        openTuxBtn.type = 'button';
        openTuxBtn.dataset.action = 'open-tux';
        openTuxBtn.dataset.filename = existingFile;
        openTuxBtn.className =
          'px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition cursor-pointer';
        openTuxBtn.textContent = '🎸 Abrir no TuxGuitar';
        actions.appendChild(openTuxBtn);

        const redownloadBtn = document.createElement('button');
        redownloadBtn.type = 'button';
        redownloadBtn.dataset.action = 'download-result';
        redownloadBtn.dataset.resultId = String(item.id ?? '');
        redownloadBtn.className =
          'px-2.5 py-1.5 rounded-lg text-xs bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white hover:border-zinc-600 transition cursor-pointer';
        redownloadBtn.title = 'Baixar novamente para ./tabs/';
        redownloadBtn.textContent = '↻';
        actions.appendChild(redownloadBtn);
      } else {
        const downloadBtn = document.createElement('button');
        downloadBtn.type = 'button';
        downloadBtn.dataset.action = 'download-result';
        downloadBtn.dataset.resultId = String(item.id ?? '');
        downloadBtn.className =
          'px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500 text-zinc-950 hover:bg-sky-400 transition cursor-pointer';
        downloadBtn.textContent = 'Baixar .gp';
        actions.appendChild(downloadBtn);
      }
    }

    card.appendChild(body);
    card.appendChild(actions);
    resultsFragment.appendChild(card);
  }

  resultsContainer.appendChild(resultsFragment);
}

function renderLibraryItemRow(file) {
  const linked = findLinkedSongsForFilename(file.name);
  const isFav = isFavoriteFile(file.name);
  const inferred = inferFileInstruments(file);
  const savedInstrument = state.tracker.fileInstruments?.[file.name] || '';
  const selectedInstrument = savedInstrument || inferred[0] || '';
  const kind = getLibraryFileKind(file);

  const linkedBadge =
    linked.length > 0
      ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Trilha: ${escapeHtml(linked.map((m) => m.song.title).join(', '))}</span>`
      : '';

  const instrumentSelectHtml = `
    <select
      aria-label="Instrumento de ${escapeHtml(file.name)}"
      data-filename="${escapeHtml(file.name)}"
      class="library-instrument-select bg-zinc-950 border ${
        selectedInstrument ? 'border-zinc-700 text-zinc-200' : 'border-zinc-800 text-zinc-500'
      } rounded-lg px-2 py-1 text-[11px] focus:outline-none focus:border-zinc-500 cursor-pointer"
      title="Definir ou corrigir instrumento deste arquivo"
    >
      <option value="">Sem instrumento</option>
      ${LIBRARY_INSTRUMENT_OPTIONS.map(
        (opt) =>
          `<option value="${escapeHtml(opt.id)}" ${selectedInstrument === opt.id ? 'selected' : ''}>${escapeHtml(opt.label)}</option>`
      ).join('')}
    </select>
  `;

  return `
    <li class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/90 transition">
      <div class="min-w-0 flex items-start gap-3">
        <button
          type="button"
          data-action="toggle-favorite"
          data-filename="${escapeHtml(file.name)}"
          class="mt-0.5 shrink-0 w-8 h-8 rounded-lg border flex items-center justify-center text-base transition cursor-pointer ${
            isFav
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
              : 'bg-zinc-950 text-zinc-500 border-zinc-800 hover:text-amber-300 hover:border-amber-500/35'
          }"
          title="${isFav ? 'Remover das favoritas' : 'Adicionar às favoritas'}"
        >${isFav ? '★' : '☆'}</button>
        <div class="min-w-0 flex flex-col gap-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${
              kind === 'chord'
                ? 'bg-sky-500/15 text-sky-300 border border-sky-500/35'
                : 'bg-zinc-800 text-zinc-200 border border-zinc-700'
            }">${escapeHtml(file.ext)}</span>
            <span class="text-sm font-semibold text-white break-all">${escapeHtml(file.name)}</span>
            ${linkedBadge}
            ${instrumentSelectHtml}
          </div>
          <span class="text-xs text-zinc-400">${escapeHtml(formatBytes(file.size))} · ${escapeHtml(formatDate(file.modifiedAt))}</span>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0 pl-11 sm:pl-0">
        <button
          type="button"
          data-action="open-tux"
          data-filename="${escapeHtml(file.name)}"
          class="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition cursor-pointer"
        >
          🎸 Abrir no TuxGuitar
        </button>
        <button
          type="button"
          data-action="delete-library-file"
          data-filename="${escapeHtml(file.name)}"
          class="px-3 py-2 rounded-xl text-xs font-medium bg-zinc-950 text-red-300 border border-zinc-800 hover:border-red-500/40 hover:bg-red-500/10 transition cursor-pointer"
        >
          Excluir
        </button>
      </div>
    </li>
  `;
}

function renderLibraryFiltersBar(textMatchedFiles) {
  const typeContainer = document.getElementById('library-type-filters');
  const instContainer = document.getElementById('library-instrument-filters');
  const onlyFavBtn = document.getElementById('library-only-favorites-btn');

  if (onlyFavBtn) {
    const activeFav = !!state.library.onlyFavorites;
    const favCount = textMatchedFiles.filter((f) => isFavoriteFile(f.name)).length;
    onlyFavBtn.className = `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
      activeFav
        ? 'bg-amber-500 text-zinc-950 border-amber-400 shadow-sm'
        : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-amber-500/50 hover:text-amber-200'
    }`;
    onlyFavBtn.innerHTML = `<span>⭐</span><span>Só Favoritas (${favCount})</span>`;
  }

  if (typeContainer) {
    typeContainer.innerHTML = LIBRARY_TYPE_FILTERS.map((tf) => {
      const count =
        tf.id === 'all'
          ? textMatchedFiles.length
          : textMatchedFiles.filter((f) => getLibraryFileKind(f) === tf.id).length;
      const isActive = state.library.filterType === tf.id;
      const cls = isActive
        ? 'bg-sky-500 text-zinc-950 border-sky-400 font-bold'
        : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600 hover:text-white';
      return `
        <button
          type="button"
          data-library-type="${escapeHtml(tf.id)}"
          class="px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${cls}"
        >${escapeHtml(tf.label)} (${count})</button>
      `;
    }).join('');
  }

  if (instContainer) {
    const countsByInst = {};
    let noneCount = 0;
    for (const file of textMatchedFiles) {
      const cats = inferFileInstruments(file);
      if (cats.length === 0) {
        noneCount += 1;
      } else {
        for (const c of cats) {
          countsByInst[c] = (countsByInst[c] || 0) + 1;
        }
      }
    }

    const coreIds = new Set(['bass', 'ukulele', 'guitar', 'acoustic']);
    const visibleOptions = LIBRARY_INSTRUMENT_OPTIONS.filter(
      (opt) =>
        coreIds.has(opt.id) ||
        (countsByInst[opt.id] || 0) > 0 ||
        state.library.filterInstrument === opt.id
    );

    const chips = [
      { id: 'all', label: `Todos (${textMatchedFiles.length})` },
      ...visibleOptions.map((opt) => ({
        id: opt.id,
        label: `${opt.label} (${countsByInst[opt.id] || 0})`,
      })),
    ];

    if (noneCount > 0 || state.library.filterInstrument === 'none') {
      chips.push({ id: 'none', label: `Sem instrumento (${noneCount})` });
    }

    instContainer.innerHTML = chips
      .map((chip) => {
        const isActive = state.library.filterInstrument === chip.id;
        const cls = isActive
          ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-bold'
          : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-600 hover:text-white';
        return `
          <button
            type="button"
            data-library-instrument="${escapeHtml(chip.id)}"
            class="px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${cls}"
          >${escapeHtml(chip.label)}</button>
        `;
      })
      .join('');
  }
}

function renderLibraryView() {
  document.getElementById('library-path').textContent = state.library.tabsDir
    ? `Pasta local: ${state.library.tabsDir}`
    : 'Pasta local: ./tabs';

  const container = document.getElementById('library-container');
  const favoritesSection = document.getElementById('library-favorites-section');
  const favoritesList = document.getElementById('library-favorites-list');
  const favoritesCount = document.getElementById('library-favorites-count');
  const allHeader = document.getElementById('library-all-header');
  const allTitle = document.getElementById('library-all-title');
  const allCount = document.getElementById('library-all-count');

  const query = document.getElementById('library-search-input').value.trim().toLowerCase();
  const sortMode = document.getElementById('library-sort').value;

  let textMatched = [...state.library.files];
  if (query) {
    textMatched = textMatched.filter((file) => {
      const linked = findLinkedSongsForFilename(file.name)
        .map((m) => `${m.song.title} ${m.song.meta}`)
        .join(' ');
      const instLabel = getPrimaryInstrumentMeta(file)?.label || '';
      return `${file.name} ${linked} ${instLabel}`.toLowerCase().includes(query);
    });
  }

  renderLibraryFiltersBar(textMatched);

  const filtered = textMatched.filter((file) => {
    if (
      state.library.filterType !== 'all' &&
      getLibraryFileKind(file) !== state.library.filterType
    ) {
      return false;
    }

    if (state.library.filterInstrument !== 'all') {
      const cats = inferFileInstruments(file);
      if (state.library.filterInstrument === 'none') {
        if (cats.length > 0) return false;
      } else if (!cats.includes(state.library.filterInstrument)) {
        return false;
      }
    }

    return true;
  });

  if (sortMode === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    filtered.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  }

  const favoriteItems = filtered.filter((file) => isFavoriteFile(file.name));
  const otherItems = filtered.filter((file) => !isFavoriteFile(file.name));

  const showFavoritesSection = favoriteItems.length > 0;
  if (favoritesSection && favoritesList && favoritesCount) {
    if (showFavoritesSection) {
      favoritesSection.classList.remove('hidden');
      favoritesSection.classList.add('flex');
      favoritesCount.textContent = String(favoriteItems.length);
      favoritesList.innerHTML = `
        <ul class="divide-y divide-zinc-800/80">
          ${favoriteItems.map((file) => renderLibraryItemRow(file)).join('')}
        </ul>
      `;
    } else {
      favoritesSection.classList.add('hidden');
      favoritesSection.classList.remove('flex');
      favoritesList.textContent = '';
    }
  }

  if (state.library.onlyFavorites) {
    if (allHeader) {
      allHeader.classList.add('hidden');
      allHeader.classList.remove('flex');
    }
    if (favoriteItems.length === 0) {
      container.classList.remove('hidden');
      container.innerHTML = `
        <div class="p-8 text-center text-sm text-zinc-400">
          ${
            state.tracker.favoriteFiles.length === 0
              ? 'Você ainda não favoritou nenhum arquivo. Clique na estrela ☆ de qualquer item para fixá-lo em Favoritas!'
              : 'Nenhuma favorita corresponde aos filtros selecionados.'
          }
        </div>
      `;
    } else {
      container.classList.add('hidden');
      container.textContent = '';
    }
    return;
  }

  if (filtered.length === 0) {
    if (allHeader) {
      allHeader.classList.add('hidden');
      allHeader.classList.remove('flex');
    }
    container.classList.remove('hidden');
    container.innerHTML = `
      <div class="p-8 text-center text-sm text-zinc-400">
        ${
          state.library.files.length === 0
            ? 'Nenhuma tablatura baixada ainda. Busque e baixe um arquivo .gp na aba "Buscar Tabs".'
            : 'Nenhum arquivo corresponde aos filtros selecionados.'
        }
      </div>
    `;
    return;
  }

  if (otherItems.length === 0) {
    if (allHeader) {
      allHeader.classList.add('hidden');
      allHeader.classList.remove('flex');
    }
    container.classList.add('hidden');
    container.textContent = '';
    return;
  }

  if (allHeader && allTitle && allCount) {
    if (showFavoritesSection) {
      allHeader.classList.remove('hidden');
      allHeader.classList.add('flex');
      allTitle.textContent = 'Outros Arquivos';
      allCount.textContent = `${otherItems.length} arquivo(s)`;
    } else {
      allHeader.classList.add('hidden');
      allHeader.classList.remove('flex');
    }
  }

  container.classList.remove('hidden');
  container.innerHTML = `
    <ul class="divide-y divide-zinc-800/80">
      ${otherItems.map((file) => renderLibraryItemRow(file)).join('')}
    </ul>
  `;
}

function renderAll() {
  renderViewVisibility();
  const stats = computeStats();
  renderProgressBars(stats);
  renderTrackerPlaylists(stats);
  renderHomeView(stats);
  renderTrackerSongs();
  renderTips();
  renderSearchSection();
  renderLibraryView();
}

// ============================================================================
// MODALS (ADD CUSTOM SONG, LINK LOCAL TAB & IMPORT PLAN JSON)
// ============================================================================

function openAddModal() {
  if (state.plans.length === 0) {
    showToast('Importe ou crie um plano antes de adicionar uma música.', 'error');
    openPlanModal();
    return;
  }

  populatePlanSelects();
  document.getElementById('new-song-tab').value = state.tracker.activePlaylist;
  populateLevelSelectsForPlan(state.tracker.activePlaylist);
  const modal = document.getElementById('add-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.getElementById('new-song-title').focus();
}

function closeAddModal() {
  const modal = document.getElementById('add-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  document.getElementById('add-song-form').reset();
}

function extractPlanJsonFromText(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return { ok: false, empty: true, error: 'Cole o JSON do plano ou carregue um arquivo .json.' };
  }

  try {
    return { ok: true, data: JSON.parse(trimmed), cleaned: false };
  } catch {
    // Try extracting fenced markdown block (e.g. ```json ... ``` copied from Gemini)
    const fenceRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
    let match;
    while ((match = fenceRegex.exec(trimmed)) !== null) {
      const candidate = (match[1] || '').trim();
      if (!candidate) continue;
      try {
        return { ok: true, data: JSON.parse(candidate), cleaned: true };
      } catch {
        // Try next block if present
      }
    }

    // Fallback: extract from first '{' to last '}'
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const sliced = trimmed.slice(firstBrace, lastBrace + 1);
      try {
        return { ok: true, data: JSON.parse(sliced), cleaned: true };
      } catch (sliceErr) {
        return { ok: false, error: `JSON inválido: ${sliceErr.message}` };
      }
    }

    return { ok: false, error: 'Não foi possível identificar um objeto JSON válido no texto colado.' };
  }
}

function updatePlanModalPreview() {
  const previewEl = document.getElementById('plan-modal-preview');
  const errEl = document.getElementById('plan-modal-error');
  const raw = document.getElementById('plan-json-input').value;

  const extracted = extractPlanJsonFromText(raw);
  if (!extracted.ok) {
    previewEl.classList.add('hidden');
    previewEl.textContent = '';
    if (extracted.empty) {
      errEl.classList.add('hidden');
      errEl.textContent = '';
    } else {
      errEl.textContent = extracted.error;
      errEl.classList.remove('hidden');
    }
    return;
  }

  errEl.classList.add('hidden');
  errEl.textContent = '';

  const data = extracted.data;
  const planName = typeof data?.name === 'string' && data.name.trim() ? data.name.trim() : '(sem nome)';
  const instrument = typeof data?.instrument === 'string' && data.instrument.trim() ? data.instrument.trim() : '?';
  const songsCount = Array.isArray(data?.songs) ? data.songs.length : 0;
  const planId = typeof data?.id === 'string' ? data.id.trim() : '';
  const exists = planId ? !!getPlanById(planId) : false;

  previewEl.classList.remove('hidden');
  previewEl.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <strong>${escapeHtml(planName)}</strong> · ${escapeHtml(instrument)} · <strong>${songsCount}</strong> música(s)
        ${planId ? `<span class="text-emerald-300/80">(${escapeHtml(planId)}.json)</span>` : ''}
      </div>
      <div class="flex items-center gap-1.5">
        ${extracted.cleaned ? '<span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-500/30">Markdown limpo automaticamente</span>' : ''}
        ${exists ? '<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/30">Atualizará plano existente</span>' : ''}
      </div>
    </div>
  `;
}

function openPlanModal() {
  const errEl = document.getElementById('plan-modal-error');
  errEl.classList.add('hidden');
  errEl.textContent = '';
  updatePlanModalPreview();
  const modal = document.getElementById('plan-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.getElementById('plan-json-input').focus();
}

function closePlanModal() {
  const modal = document.getElementById('plan-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
  const errEl = document.getElementById('plan-modal-error');
  errEl.classList.add('hidden');
  errEl.textContent = '';
}

function openLinkModal(songId) {
  const song = findSongById(songId);
  if (!song) return;

  state.linkModalSongId = songId;
  document.getElementById('link-modal-subtitle').textContent = `${song.title} — ${song.meta}`;
  document.getElementById('link-modal-filter').value = '';

  const unlinkBtn = document.getElementById('link-modal-unlink-btn');
  if (state.tracker.linkedTabs[songId]) {
    unlinkBtn.classList.remove('hidden');
  } else {
    unlinkBtn.classList.add('hidden');
  }

  renderLinkModalList();

  const modal = document.getElementById('link-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.getElementById('link-modal-filter').focus();
}

function closeLinkModal() {
  state.linkModalSongId = null;
  const modal = document.getElementById('link-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function renderLinkModalList() {
  const listEl = document.getElementById('link-modal-list');
  const filter = document.getElementById('link-modal-filter').value.trim().toLowerCase();
  const currentLinked = state.linkModalSongId
    ? state.tracker.linkedTabs[state.linkModalSongId]
    : null;

  const files = state.library.files.filter((f) => f.name.toLowerCase().includes(filter));
  if (files.length === 0) {
    listEl.innerHTML = `
      <div class="p-4 rounded-xl border border-dashed border-zinc-800 text-center text-xs text-zinc-400">
        Nenhum arquivo encontrado em <code class="text-zinc-300">./tabs/</code>. Clique em "Buscar nova tab online" abaixo.
      </div>
    `;
    return;
  }

  listEl.innerHTML = files
    .map((file) => {
      const isSelected = currentLinked === file.name;
      return `
        <button
          type="button"
          data-action="choose-link-file"
          data-filename="${escapeHtml(file.name)}"
          class="w-full text-left p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
            isSelected
              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200'
              : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700 text-zinc-200'
          }"
        >
          <span class="text-xs font-medium truncate">${escapeHtml(file.name)}</span>
          <span class="text-[11px] shrink-0 text-zinc-400">${isSelected ? 'Vinculada ✓' : escapeHtml(formatBytes(file.size))}</span>
        </button>
      `;
    })
    .join('');
}

// ============================================================================
// EXPORT / IMPORT BACKUP
// ============================================================================

function exportBackup() {
  const payload = {
    version: 3,
    exportedAt: new Date().toISOString(),
    progress: state.tracker.progress,
    customSongs: state.tracker.customSongs,
    linkedTabs: state.tracker.linkedTabs,
    favoriteFiles: state.tracker.favoriteFiles,
    favoriteSongs: state.tracker.favoriteSongs,
    fileInstruments: state.tracker.fileInstruments,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `trilha-musical-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Backup JSON exportado com sucesso!');
}

function importBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(String(e.target?.result || ''));
      if (!data || typeof data !== 'object' || !data.progress) {
        throw new Error('Formato inválido');
      }
      state.tracker.progress = data.progress || {};
      state.tracker.customSongs = Array.isArray(data.customSongs) ? data.customSongs : [];
      state.tracker.linkedTabs = data.linkedTabs || {};
      state.tracker.favoriteFiles = Array.isArray(data.favoriteFiles) ? data.favoriteFiles : [];
      state.tracker.favoriteSongs = Array.isArray(data.favoriteSongs) ? data.favoriteSongs : [];
      state.tracker.fileInstruments =
        data.fileInstruments && typeof data.fileInstruments === 'object'
          ? data.fileInstruments
          : {};
      persistTracker(true);
      renderAll();
      showToast('Progresso importado e salvo!');
    } catch {
      showToast('Arquivo JSON inválido. Verifique o backup.', 'error');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

// ============================================================================
// EVENT LISTENERS & DELEGATION
// ============================================================================

function handleGlobalClick(event) {
  const navBtn = event.target.closest('[data-nav-view]');
  if (navBtn) {
    switchView(navBtn.getAttribute('data-nav-view'));
    return;
  }

  const playlistBtn = event.target.closest('[data-playlist]');
  if (playlistBtn) {
    const key = playlistBtn.getAttribute('data-playlist');
    const action = playlistBtn.getAttribute('data-action');
    if (key && getPlanById(key)) {
      state.tracker.activePlaylist = key;
      populateLevelSelectsForPlan(key);
      persistTracker(true);
      if (action === 'open-playlist') {
        switchView('tracker');
      } else {
        renderAll();
      }
    }
    return;
  }

  const quickChip = event.target.closest('[data-quick-query]');
  if (quickChip) {
    const q = quickChip.getAttribute('data-quick-query') || '';
    document.getElementById('tab-search-input').value = q;
    void performTabSearch(q);
    return;
  }

  const instChip = event.target.closest('[data-instrument-filter]');
  if (instChip) {
    const nextInst = instChip.getAttribute('data-instrument-filter') || 'all';
    state.search.selectedInstrument = nextInst;
    renderSearchSection();
    return;
  }

  const libTypeChip = event.target.closest('[data-library-type]');
  if (libTypeChip) {
    state.library.filterType = libTypeChip.getAttribute('data-library-type') || 'all';
    renderLibraryView();
    return;
  }

  const libInstChip = event.target.closest('[data-library-instrument]');
  if (libInstChip) {
    state.library.filterInstrument =
      libInstChip.getAttribute('data-library-instrument') || 'all';
    renderLibraryView();
    return;
  }

  const actionEl = event.target.closest('[data-action]');
  if (!actionEl) return;

  const action = actionEl.getAttribute('data-action');
  const songId = actionEl.getAttribute('data-song-id');
  const filename = actionEl.getAttribute('data-filename');

  switch (action) {
    case 'open-tux': {
      if (filename) void openTabInTuxGuitar(filename, actionEl);
      break;
    }
    case 'toggle-favorite': {
      if (filename) toggleFavoriteFile(filename);
      break;
    }
    case 'toggle-favorite-song': {
      if (songId) toggleFavoriteSong(songId);
      break;
    }
    case 'open-song-in-tracker': {
      if (!songId) break;
      const song = findSongById(songId);
      if (!song) break;
      state.tracker.activePlaylist = song.tab;
      state.trackerOnlyFavorites = false;
      const lvlEl = document.getElementById('level-filter');
      const stEl = document.getElementById('status-filter');
      const tabEl = document.getElementById('tab-file-filter');
      const searchEl = document.getElementById('tracker-search-input');
      if (lvlEl) lvlEl.value = 'all';
      if (stEl) stEl.value = 'all';
      if (tabEl) tabEl.value = 'all';
      if (searchEl) searchEl.value = song.title;
      populateLevelSelectsForPlan(song.tab);
      persistTracker(true);
      switchView('tracker');
      break;
    }
    case 'open-favorites-library': {
      state.library.onlyFavorites = true;
      state.library.filterType = 'all';
      state.library.filterInstrument = 'all';
      switchView('library');
      break;
    }
    case 'search-song': {
      if (songId) startSearchForSong(songId);
      break;
    }
    case 'open-link-modal': {
      if (songId) openLinkModal(songId);
      break;
    }
    case 'choose-link-file': {
      if (state.linkModalSongId && filename) {
        state.tracker.linkedTabs[state.linkModalSongId] = filename;
        syncFavoriteFileForLinkedSong(state.linkModalSongId, filename);
        persistTracker(true);
        closeLinkModal();
        renderAll();
        showToast(`Tab vinculada: ${filename}`);
      }
      break;
    }
    case 'set-status': {
      if (!songId) return;
      const nextStatus = actionEl.getAttribute('data-status');
      const current = getSongProgress(songId);
      const updated = { ...current, status: nextStatus };
      if (nextStatus === 'mastered' && !current.speed) {
        updated.speed = 100;
      }
      state.tracker.progress[songId] = updated;
      persistTracker(true);
      renderAll();
      break;
    }
    case 'set-speed': {
      if (!songId) return;
      const speed = Number(actionEl.getAttribute('data-speed'));
      const current = getSongProgress(songId);
      state.tracker.progress[songId] = {
        ...current,
        speed: current.speed === speed ? null : speed,
      };
      persistTracker(true);
      renderAll();
      break;
    }
    case 'toggle-notes': {
      if (!songId) return;
      state.expandedNotes[songId] = !state.expandedNotes[songId];
      renderTrackerSongs();
      break;
    }
    case 'delete-custom-song': {
      if (!songId) return;
      state.tracker.customSongs = state.tracker.customSongs.filter((s) => s.id !== songId);
      state.tracker.favoriteSongs = state.tracker.favoriteSongs.filter((id) => id !== songId);
      delete state.tracker.progress[songId];
      delete state.tracker.linkedTabs[songId];
      persistTracker(true);
      renderAll();
      showToast('Música personalizada removida.');
      break;
    }
    case 'download-result': {
      const resultId = actionEl.getAttribute('data-result-id');
      const item = state.search.results.find((r) => r.id === resultId);
      if (item) void downloadSearchResult(item, actionEl);
      break;
    }
    case 'delete-library-file': {
      if (filename) void deleteLibraryFile(filename);
      break;
    }
  }
}

function bindStaticListeners() {
  document.addEventListener('click', handleGlobalClick);

  document.getElementById('open-add-modal-btn').addEventListener('click', openAddModal);
  document.getElementById('close-add-modal-btn').addEventListener('click', closeAddModal);
  document.getElementById('cancel-add-modal-btn').addEventListener('click', closeAddModal);
  document.getElementById('add-modal').addEventListener('click', (e) => {
    if (e.target.id === 'add-modal') closeAddModal();
  });

  document.getElementById('new-song-tab').addEventListener('change', (e) => {
    populateLevelSelectsForPlan(e.target.value);
  });

  document.getElementById('add-song-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const tab = document.getElementById('new-song-tab').value;
    const level = Number(document.getElementById('new-song-level').value);
    const title = document.getElementById('new-song-title').value.trim();
    const meta = document.getElementById('new-song-meta').value.trim();
    const training = document.getElementById('new-song-training').value.trim();
    if (!tab || !title || !meta || !training) return;

    const plan = getPlanById(tab);
    const isUke = plan?.instrument?.toLowerCase().includes('ukulele');

    state.tracker.customSongs.push({
      id: `custom-${Date.now()}`,
      tab,
      level,
      title,
      metaLabel: isUke ? 'Artista' : 'Álbum',
      meta,
      training,
      isCustom: true,
    });
    state.tracker.activePlaylist = tab;
    persistTracker(true);
    closeAddModal();
    switchView('tracker');
    showToast(`"${title}" adicionada à trilha!`);
  });

  // Plan import modal & reload
  document.getElementById('open-plan-modal-btn').addEventListener('click', openPlanModal);
  document.getElementById('tracker-import-plan-btn').addEventListener('click', openPlanModal);
  document.getElementById('close-plan-modal-btn').addEventListener('click', closePlanModal);
  document.getElementById('cancel-plan-modal-btn').addEventListener('click', closePlanModal);
  document.getElementById('plan-modal').addEventListener('click', (e) => {
    if (e.target.id === 'plan-modal') closePlanModal();
  });

  document.getElementById('reload-plans-btn').addEventListener('click', async () => {
    await loadPlans(true);
    renderAll();
  });

  document.getElementById('paste-plan-clipboard-btn').addEventListener('click', async () => {
    const inputEl = document.getElementById('plan-json-input');
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error('Clipboard API indisponível');
      }
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        showToast('Área de transferência vazia. Copie o JSON primeiro (Ctrl+C).', 'error');
        return;
      }
      const extracted = extractPlanJsonFromText(clipText);
      inputEl.value = extracted.ok ? JSON.stringify(extracted.data, null, 2) : clipText;
      updatePlanModalPreview();
      showToast('Conteúdo colado da área de transferência!');
    } catch {
      inputEl.focus();
      showToast('Permissão de leitura automática negada pelo navegador — pressione Ctrl+V na caixa abaixo.', 'error');
    }
  });

  document.getElementById('clear-plan-json-btn').addEventListener('click', () => {
    document.getElementById('plan-json-input').value = '';
    updatePlanModalPreview();
    document.getElementById('plan-json-input').focus();
  });

  document.getElementById('plan-json-input').addEventListener('input', updatePlanModalPreview);
  document.getElementById('plan-json-input').addEventListener('paste', () => {
    setTimeout(updatePlanModalPreview, 0);
  });

  document.getElementById('copy-plan-schema-btn').addEventListener('click', async () => {
    try {
      const res = await fetch('/api/plans/schema');
      if (!res.ok) throw new Error('Falha ao buscar schema');
      const schemaText = await res.text();
      const promptText =
        'Crie um plano de estudos musicais em JSON puro seguindo exatamente o JSON Schema abaixo (sem texto extra fora do JSON, usando slugs minúsculos em id, accent entre emerald|amber|orange|sky|purple|rose, e níveis em ordem crescente):\n\n' +
        schemaText;
      await navigator.clipboard.writeText(promptText);
      showToast('Prompt + JSON Schema copiados! Cole direto no Gemini.');
    } catch (err) {
      showToast(err.message || 'Erro ao copiar schema', 'error');
    }
  });

  document.getElementById('plan-file-input').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      document.getElementById('plan-json-input').value = String(e.target?.result || '');
      updatePlanModalPreview();
    };
    reader.readAsText(file);
    event.target.value = '';
  });

  document.getElementById('import-plan-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('plan-modal-error');
    const saveBtn = document.getElementById('save-plan-btn');
    errEl.classList.add('hidden');
    errEl.textContent = '';

    const extracted = extractPlanJsonFromText(document.getElementById('plan-json-input').value);
    if (!extracted.ok) {
      errEl.textContent = extracted.error || 'JSON inválido.';
      errEl.classList.remove('hidden');
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Salvando...';
    try {
      const res = await fetch('/api/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(extracted.data),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao validar plano');
      }

      document.getElementById('plan-json-input').value = '';
      updatePlanModalPreview();
      closePlanModal();
      await loadPlans(false);
      state.tracker.activePlaylist = data.plan.id;
      populateLevelSelectsForPlan(data.plan.id);
      persistTracker(true);
      switchView('tracker');
      showToast(`Plano "${data.plan.name}" salvo em ./plans/${data.plan.fileName}!`);
    } catch (err) {
      errEl.textContent = err.message || 'Erro ao salvar plano.';
      errEl.classList.remove('hidden');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Salvar Plano em ./plans/';
    }
  });

  document.getElementById('export-backup-btn').addEventListener('click', exportBackup);
  document.getElementById('import-input').addEventListener('change', importBackup);

  // Home quick search & folder
  document.getElementById('home-quick-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('home-quick-search-input').value.trim();
    if (q.length < 2) {
      showToast('Digite pelo menos 2 caracteres para buscar.', 'error');
      return;
    }
    state.search.pendingLinkSongId = null;
    document.getElementById('tab-search-input').value = q;
    switchView('search');
    void performTabSearch(q);
  });

  document.getElementById('home-open-folder-btn').addEventListener('click', openTabsFolder);
  document.getElementById('library-open-folder-btn').addEventListener('click', openTabsFolder);
  document.getElementById('refresh-library-btn').addEventListener('click', refreshLibrary);

  // Tracker filters
  document.getElementById('tracker-search-input').addEventListener('input', renderTrackerSongs);
  document.getElementById('level-filter').addEventListener('change', renderTrackerSongs);
  document.getElementById('status-filter').addEventListener('change', renderTrackerSongs);
  document.getElementById('tab-file-filter').addEventListener('change', renderTrackerSongs);
  document.getElementById('tracker-only-favorites-btn').addEventListener('click', () => {
    state.trackerOnlyFavorites = !state.trackerOnlyFavorites;
    renderTrackerSongs();
  });

  // Debounced notes saving via event delegation
  document.getElementById('songs-container').addEventListener('input', (e) => {
    const textarea = e.target.closest('.song-notes-input');
    if (!textarea) return;
    const songId = textarea.getAttribute('data-notes-song-id');
    if (!songId) return;
    const current = getSongProgress(songId);
    state.tracker.progress[songId] = { ...current, notes: textarea.value };
    persistTracker(false);
  });

  // Search view
  document.getElementById('tab-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    void performTabSearch(document.getElementById('tab-search-input').value);
  });
  document.getElementById('only-downloadable-toggle').addEventListener('change', renderSearchSection);
  document
    .getElementById('include-unknown-instruments-toggle')
    .addEventListener('change', renderSearchSection);
  document.getElementById('cancel-linking-btn').addEventListener('click', () => {
    state.search.pendingLinkSongId = null;
    renderSearchSection();
  });
  document.getElementById('back-to-tracker-btn').addEventListener('click', () => {
    switchView('tracker');
  });

  // Local .gp file uploads (Search banner, Hint & Library)
  const handleSearchUpload = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      void uploadLocalTabFile(file, state.search.pendingLinkSongId);
    }
    event.target.value = '';
  };
  document.getElementById('search-upload-gp-input').addEventListener('change', handleSearchUpload);
  document.getElementById('hint-upload-gp-input').addEventListener('change', handleSearchUpload);
  document.getElementById('library-upload-gp-input').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (file) {
      void uploadLocalTabFile(file, null);
    }
    event.target.value = '';
  });

  // Library filters
  document.getElementById('library-search-input').addEventListener('input', renderLibraryView);
  document.getElementById('library-sort').addEventListener('change', renderLibraryView);
  document.getElementById('library-only-favorites-btn').addEventListener('click', () => {
    state.library.onlyFavorites = !state.library.onlyFavorites;
    renderLibraryView();
  });
  document.getElementById('view-library').addEventListener('change', (e) => {
    const select = e.target.closest('.library-instrument-select');
    if (!select) return;
    const filename = select.getAttribute('data-filename');
    if (filename) {
      setFileInstrument(filename, select.value);
    }
  });

  // Link modal
  document.getElementById('close-link-modal-btn').addEventListener('click', closeLinkModal);
  document.getElementById('cancel-link-modal-btn').addEventListener('click', closeLinkModal);
  document.getElementById('link-modal').addEventListener('click', (e) => {
    if (e.target.id === 'link-modal') closeLinkModal();
  });
  document.getElementById('link-modal-filter').addEventListener('input', renderLinkModalList);
  document.getElementById('link-modal-unlink-btn').addEventListener('click', () => {
    if (!state.linkModalSongId) return;
    delete state.tracker.linkedTabs[state.linkModalSongId];
    persistTracker(true);
    closeLinkModal();
    renderAll();
    showToast('Vínculo removido.');
  });
  document.getElementById('link-modal-search-online-btn').addEventListener('click', () => {
    const songId = state.linkModalSongId;
    closeLinkModal();
    if (songId) startSearchForSong(songId);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAddModal();
      closeLinkModal();
      closePlanModal();
    }
  });
}

async function init() {
  bindStaticListeners();
  await loadInitialData();
  renderAll();
}

void init();
