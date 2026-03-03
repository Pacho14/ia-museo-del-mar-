/* ═══════════════════════════════════════════════════
   museum.js — Museum piece data management
═══════════════════════════════════════════════════ */

const STORAGE_KEY = 'nor_museum_pieces';
const CONFIG_KEY  = 'nor_api_config';

// ─── Default demo pieces ───
const DEFAULT_PIECES = [
  {
    id: 'ballena-jorobada',
    name: 'Ballena Jorobada',
    description: 'Megaptera novaeangliae. Cetáceo misticeto conocido por sus complejos cantos y sus largas migraciones oceánicas. Ejemplar rescatado y documentado en aguas del Pacífico sur.',
    modelUrl: '',
    coverUrl: '',
    era: 'Contemporáneo',
  },
  {
    id: 'nautilo',
    name: 'Nautilo Pompilio',
    description: 'Nautilus pompilius. Cefalópodo con concha en espiral logarítmica. Fósil viviente que ha persistido casi sin cambios durante 500 millones de años. Habitante de profundidades entre 100 y 600 metros.',
    modelUrl: '',
    coverUrl: '',
    era: 'Cámbrico — presente',
  },
  {
    id: 'coral-cerebro',
    name: 'Coral Cerebro',
    description: 'Diploria labyrinthiformis. Coral pétreo cuya superficie contiene canales y crestas concéntricas que recuerdan a la corteza cerebral humana. Fundamental para los arrecifes del Caribe.',
    modelUrl: '',
    coverUrl: '',
    era: 'Jurásico — presente',
  },
];

// ─── Load from localStorage ───
function loadPieces() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_PIECES;
  } catch {
    return DEFAULT_PIECES;
  }
}

function savePieces(pieces) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pieces));
}

function loadAPIConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    return raw ? JSON.parse(raw) : { provider: 'openai', apiKey: '' };
  } catch {
    return { provider: 'openai', apiKey: '' };
  }
}

function saveAPIConfig() {
  const provider = document.getElementById('aiProvider').value;
  const apiKey   = document.getElementById('apiKeyInput').value.trim();
  if (!apiKey) { showToast('Ingresa una API Key válida'); return; }
  localStorage.setItem(CONFIG_KEY, JSON.stringify({ provider, apiKey }));
  showToast('Configuración guardada');
}

// ─── Render collection grid ───
function renderPieces() {
  const grid = document.getElementById('piecesGrid');
  if (!grid) return;
  const pieces = loadPieces();
  grid.innerHTML = '';

  if (!pieces.length) {
    grid.innerHTML = '<p class="col-span-2 text-arctic/30 text-xs tracking-widest uppercase text-center py-12">Sin piezas registradas</p>';
    return;
  }

  pieces.forEach(p => {
    const card = document.createElement('div');
    card.className = 'piece-card';
    card.onclick = () => openViewer(p);
    card.innerHTML = `
      <div class="cover">
        ${p.coverUrl
          ? `<img src="${p.coverUrl}" alt="${p.name}" loading="lazy"/>`
          : `<svg class="w-10 h-10 text-biolum/15" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="0.8">
               <path stroke-linecap="round" stroke-linejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9"/>
             </svg>`}
      </div>
      <div class="p-4 space-y-1">
        <p class="font-display text-sm tracking-wider text-arctic/80">${p.name}</p>
        <p class="text-[10px] tracking-widest text-biolum/50 uppercase">${p.era || ''}</p>
        <p class="text-[11px] text-arctic/40 leading-relaxed line-clamp-2">${p.description}</p>
      </div>
    `;
    grid.appendChild(card);
  });
}

// ─── Render admin list ───
function renderAdminPieces() {
  const list = document.getElementById('adminPiecesList');
  if (!list) return;
  const pieces = loadPieces();
  list.innerHTML = '';

  if (!pieces.length) {
    list.innerHTML = '<p class="text-arctic/30 text-xs tracking-widest uppercase">Sin piezas</p>';
    return;
  }

  pieces.forEach((p, idx) => {
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-abyss/50 border border-biolum/8';
    row.innerHTML = `
      <div class="flex-1 min-w-0">
        <p class="text-xs text-arctic/70 tracking-wide truncate">${p.name}</p>
        <p class="text-[10px] text-biolum/40 tracking-widest uppercase truncate">${p.id}</p>
      </div>
      <button onclick="deletePiece(${idx})" class="text-[10px] text-red-400/50 hover:text-red-400/90 tracking-widest uppercase transition-colors flex-shrink-0">Eliminar</button>
    `;
    list.appendChild(row);
  });
}

// ─── Add piece from admin form ───
function addPiece() {
  const id    = document.getElementById('pieceId').value.trim();
  const name  = document.getElementById('pieceName').value.trim();
  const desc  = document.getElementById('pieceDesc').value.trim();
  const model = document.getElementById('pieceModel').value.trim();
  const cover = document.getElementById('pieceCover').value.trim();
  const era   = document.getElementById('pieceEra').value.trim();

  if (!id || !name) { showToast('ID y nombre son obligatorios'); return; }

  const pieces = loadPieces();
  if (pieces.find(p => p.id === id)) { showToast('Ya existe una pieza con ese ID'); return; }

  pieces.push({ id, name, description: desc, modelUrl: model, coverUrl: cover, era });
  savePieces(pieces);
  renderAdminPieces();
  renderPieces();
  showToast(`Pieza "${name}" agregada`);

  // Clear form
  ['pieceId','pieceName','pieceDesc','pieceModel','pieceCover','pieceEra']
    .forEach(id => { document.getElementById(id).value = ''; });
}

// ─── Delete piece ───
function deletePiece(idx) {
  const pieces = loadPieces();
  const removed = pieces.splice(idx, 1);
  savePieces(pieces);
  renderAdminPieces();
  renderPieces();
  showToast(`Pieza eliminada`);
}

// ─── 3D Model viewer ───
function openViewer(piece) {
  document.getElementById('viewerTitle').textContent = piece.name;
  document.getElementById('viewerDesc').textContent  = piece.description;

  const container = document.getElementById('modelContainer');
  container.innerHTML = '';

  if (piece.modelUrl) {
    const mv = document.createElement('model-viewer');
    mv.setAttribute('src', piece.modelUrl);
    mv.setAttribute('alt', piece.name);
    mv.setAttribute('ar', '');
    mv.setAttribute('auto-rotate', '');
    mv.setAttribute('camera-controls', '');
    mv.setAttribute('environment-image', 'neutral');
    mv.setAttribute('exposure', '0.7');
    mv.style.width  = '100%';
    mv.style.height = '100%';
    container.appendChild(mv);
  } else {
    container.innerHTML = `
      <div class="flex flex-col items-center gap-4 text-arctic/30">
        <svg class="w-16 h-16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="0.8">
          <path stroke-linecap="round" stroke-linejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9"/>
        </svg>
        <p class="text-sm tracking-widest uppercase font-display">Modelo no cargado</p>
        <p class="text-xs text-arctic/20">Carga un archivo .glb desde el panel de administración</p>
      </div>
    `;
  }

  document.getElementById('modelViewer').classList.remove('hidden');
  document.getElementById('modelViewer').classList.add('flex');
}

function closeViewer() {
  const viewer = document.getElementById('modelViewer');
  viewer.classList.add('hidden');
  viewer.classList.remove('flex');
  // Destroy model-viewer to stop rendering
  const container = document.getElementById('modelContainer');
  container.innerHTML = '';
}

// ─── Build context string for NØR from pieces ───
function buildMuseumContext() {
  const pieces = loadPieces();
  if (!pieces.length) return 'El museo aún no tiene piezas registradas.';
  return pieces.map(p =>
    `PIEZA: "${p.name}" (ID: ${p.id}). Era: ${p.era || 'desconocida'}. ${p.description}`
  ).join('\n');
}
