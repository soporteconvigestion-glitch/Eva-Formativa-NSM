/**
 * STUDENT.JS — Vista Estudiante (móvil vertical / PWA)
 * - Sistema de premios virtuales: Medalla de Oro (100%), Plata (80-99%), Estrellas, Décimas
 * - Confeti animado al obtener medalla y Osito de consuelo (🧸) si no logra medalla
 * - Personalización desbloqueable: 10 Avatares y 5 Skins (incluye Arcade Pop, Neón Cyber, Bosque Mágico y Skin Inclusiva)
 * - 0 llamadas a Gemini; evaluación estricta por opt_id inmutable
 */
window.StudentModule = (function () {
  const SKIN_KEY = 'efg_skin_active';
  const AVATAR_KEY = 'efg_avatar_active';
  const FRAME_KEY = 'efg_frame_active';
  const HIDE_STRESS_KEY = 'efg_hide_stressors';

  const BASE_AVATARS = [
    { id: '🦊', name: 'Zorro Curioso' },
    { id: '🐱', name: 'Gato Estudioso' },
    { id: '🐶', name: 'Perro Leal' }
  ];

  const UNLOCKABLE_AVATARS_POOL = [
    { id: '🐼', name: 'Panda Zen' },
    { id: '🦉', name: 'Búho Sabio' },
    { id: '🐸', name: 'Rana Saltarina' },
    { id: '🦁', name: 'León Valiente' },
    { id: '🚀', name: 'Astronauta' },
    { id: '🦄', name: 'Unicornio' },
    { id: '🤖', name: 'Robot Genio' },
    { id: '⚡', name: 'Rayo Veloz' },
    { id: '🐉', name: 'Dragón Mítico' },
    { id: '🌟', name: 'Súper Estrella' },
    { id: '👑', name: 'Corona Maestra' }
  ];

  const BASE_SKINS = [
    {
      id: 'galactic',
      name: 'Noche Galáctica',
      swatch: 'linear-gradient(135deg, #0F172A, #1E3A5F)'
    },
    {
      id: 'inclusive',
      name: 'Skin Inclusiva',
      swatch: 'linear-gradient(135deg, #FAF6EE, #E7E0D3)'
    }
  ];

  const UNLOCKABLE_SKINS_POOL = [
    { id: 'arcade', name: 'Arcade Pop', swatch: 'linear-gradient(135deg, #6D28D9, #2563EB, #FACC15)' },
    { id: 'sunset', name: 'Atardecer Tropical', swatch: 'linear-gradient(135deg, #7C2D12, #BE185D, #FB923C)' },
    { id: 'ocean', name: 'Océano Profundo', swatch: 'linear-gradient(135deg, #083344, #0E7490, #22D3EE)' },
    { id: 'neon', name: 'Neón Cyber', swatch: 'linear-gradient(135deg, #070712, #22D3EE, #E879F9)' },
    { id: 'forest', name: 'Bosque Mágico', swatch: 'linear-gradient(135deg, #064E3B, #34D399, #FBBF24)' },
    { id: 'royal', name: 'Reino Dorado', swatch: 'linear-gradient(135deg, #0C0A09, #EAB308, #FEF08A)' }
  ];

  const BASE_FRAMES = [
    { id: 'default', name: 'Clásico', swatch: '#FACC15' }
  ];

  const UNLOCKABLE_FRAMES_POOL = [
    { id: 'emerald', name: 'Brillo Esmeralda', swatch: '#34D399' },
    { id: 'fire', name: 'Fuego Activo', swatch: '#FB923C' },
    { id: 'cyber', name: 'Aro Neón', swatch: 'linear-gradient(135deg,#22D3EE,#E879F9)' },
    { id: 'rainbow', name: 'Arcoíris Legendario', swatch: 'linear-gradient(135deg,#FACC15,#EC4899,#38BDF8,#4ADE80)' }
  ];

  // Escalera personalizada por estudiante (aleatoria pero consistente por correo)
  let AVATAR_CATALOG = [];
  let SKIN_CATALOG = [];
  let FRAME_CATALOG = [];
  let REWARD_LADDER = [];

  function hashString_(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededShuffle_(arr, seedStr) {
    const copy = arr.slice();
    let seed = hashString_(String(seedStr || 'default'));
    for (let i = copy.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = seed % (i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * Construye una ruta de premios aleatoria única para cada estudiante:
   * - 1er cuestionario completado -> premio inmediato garantizado (Avatar sorpresa #1)
   * - Avatares y Marcos en hitos frecuentes por puntos acumulados
   * - Skins (grandes cambios visuales/fondos) reservadas para premios mayores
   */
  function buildStudentRewardCatalog_(email) {
    const seed = String(email || 'estudiante').toLowerCase();
    const randAvatars = seededShuffle_(UNLOCKABLE_AVATARS_POOL, seed + '_av');
    const randFrames = seededShuffle_(UNLOCKABLE_FRAMES_POOL, seed + '_fr');
    const randSkins = seededShuffle_(UNLOCKABLE_SKINS_POOL, seed + '_sk');

    // Hitos: primer premio inmediato al completar 1 cuestionario; luego puntos crecientes
    const avatarMilestones = [
      { type: 'first', target: 1, reqText: 'Completa tu 1er cuestionario', check: function (st) { return st.completadas >= 1; } },
      { type: 'points', target: 40, reqText: '40 puntos acumulados', check: function (st) { return st.puntaje_total >= 40; } },
      { type: 'points', target: 100, reqText: '100 puntos acumulados', check: function (st) { return st.puntaje_total >= 100; } },
      { type: 'points', target: 180, reqText: '180 puntos acumulados', check: function (st) { return st.puntaje_total >= 180; } },
      { type: 'points', target: 280, reqText: '280 puntos acumulados', check: function (st) { return st.puntaje_total >= 280; } },
      { type: 'points', target: 400, reqText: '400 puntos acumulados', check: function (st) { return st.puntaje_total >= 400; } },
      { type: 'points', target: 540, reqText: '540 puntos acumulados', check: function (st) { return st.puntaje_total >= 540; } },
      { type: 'points', target: 700, reqText: '700 puntos acumulados', check: function (st) { return st.puntaje_total >= 700; } },
      { type: 'points', target: 880, reqText: '880 puntos acumulados', check: function (st) { return st.puntaje_total >= 880; } },
      { type: 'points', target: 1080, reqText: '1080 puntos acumulados', check: function (st) { return st.puntaje_total >= 1080; } },
      { type: 'points', target: 1300, reqText: '1300 puntos acumulados', check: function (st) { return st.puntaje_total >= 1300; } }
    ];

    const frameMilestones = [
      { type: 'points', target: 70, reqText: '70 puntos acumulados', check: function (st) { return st.puntaje_total >= 70; } },
      { type: 'points', target: 230, reqText: '230 puntos acumulados', check: function (st) { return st.puntaje_total >= 230; } },
      { type: 'points', target: 460, reqText: '460 puntos acumulados', check: function (st) { return st.puntaje_total >= 460; } },
      { type: 'points', target: 780, reqText: '780 puntos acumulados', check: function (st) { return st.puntaje_total >= 780; } }
    ];

    // Skins = premios grandes (cambios completos de tema y fondo)
    const skinMilestones = [
      { type: 'points', target: 150, reqText: 'Gran Premio: 150 puntos', check: function (st) { return st.puntaje_total >= 150; } },
      { type: 'points', target: 340, reqText: 'Gran Premio: 340 puntos', check: function (st) { return st.puntaje_total >= 340; } },
      { type: 'points', target: 580, reqText: 'Gran Premio: 580 puntos', check: function (st) { return st.puntaje_total >= 580; } },
      { type: 'points', target: 840, reqText: 'Gran Premio: 840 puntos', check: function (st) { return st.puntaje_total >= 840; } },
      { type: 'points', target: 1120, reqText: 'Gran Premio: 1120 puntos', check: function (st) { return st.puntaje_total >= 1120; } },
      { type: 'points', target: 1450, reqText: 'Premio Legendario: 1450 puntos', check: function (st) { return st.puntaje_total >= 1450; } }
    ];

    AVATAR_CATALOG = BASE_AVATARS.map(function (a) {
      return Object.assign({}, a, { reqText: 'Inicial', target: 0, type: 'base', check: function () { return true; } });
    }).concat(randAvatars.map(function (a, i) {
      const m = avatarMilestones[i] || avatarMilestones[avatarMilestones.length - 1];
      return Object.assign({}, a, m);
    }));

    FRAME_CATALOG = BASE_FRAMES.map(function (f) {
      return Object.assign({}, f, { reqText: 'Inicial', target: 0, type: 'base', check: function () { return true; } });
    }).concat(randFrames.map(function (f, i) {
      const m = frameMilestones[i] || frameMilestones[frameMilestones.length - 1];
      return Object.assign({}, f, m);
    }));

    SKIN_CATALOG = [
      Object.assign({}, BASE_SKINS[0], { reqText: 'Inicial', target: 0, type: 'base', check: function () { return true; } })
    ].concat(randSkins.map(function (s, i) {
      const m = skinMilestones[i] || skinMilestones[skinMilestones.length - 1];
      return Object.assign({}, s, m);
    })).concat([
      Object.assign({}, BASE_SKINS[1], { reqText: 'Siempre disponible', target: 0, type: 'base', check: function () { return true; } })
    ]);

    // Escalera unificada ordenada por dificultad para anunciar SIEMPRE el próximo premio
    const ladder = [];
    AVATAR_CATALOG.forEach(function (a) {
      if (a.type !== 'base') {
        ladder.push({ key: 'av_' + a.id, kind: 'Avatar', label: a.id + ' ' + a.name, type: a.type, target: a.target, reqText: a.reqText, check: a.check });
      }
    });
    FRAME_CATALOG.forEach(function (f) {
      if (f.type !== 'base') {
        ladder.push({ key: 'fr_' + f.id, kind: 'Marco', label: f.name, type: f.type, target: f.target, reqText: f.reqText, check: f.check });
      }
    });
    SKIN_CATALOG.forEach(function (s) {
      if (s.type !== 'base') {
        ladder.push({ key: 'sk_' + s.id, kind: 'Skin (Gran Premio)', label: s.name, type: s.type, target: s.target, reqText: s.reqText, check: s.check });
      }
    });

    ladder.sort(function (a, b) {
      if (a.type === 'first' && b.type !== 'first') return -1;
      if (b.type === 'first' && a.type !== 'first') return 1;
      return a.target - b.target;
    });
    REWARD_LADDER = ladder;
  }

  let state = {
    session: null,
    activeSkin: localStorage.getItem(SKIN_KEY) || 'galactic',
    previousNonInclusiveSkin: 'galactic',
    activeAvatar: localStorage.getItem(AVATAR_KEY) || '🦊',
    activeFrame: localStorage.getItem(FRAME_KEY) || 'default',
    hideStressors: localStorage.getItem(HIDE_STRESS_KEY) === '1',
    stats: {
      intentos_totales: 0,
      completadas: 0,
      evaluaciones_distintas: 0,
      puntaje_total: 0,
      medallas_oro: 0,
      medallas_plata: 0,
      estrellas_totales: 0,
      decimas_totales: 0
    },
    selectedSubject: 'TODAS',
    lobbyDisplayMode: localStorage.getItem('efg_lobby_mode') || 'map', // 'map' | 'list'
    selectedMapEvalId: null,
    evaluations: [],
    view: 'lobby', // 'lobby' | 'play' | 'summary' | 'customize' | 'focus_reset'
    game: null,
    lastSummary: null,
    focusGuardActive: false,
    blurTimer: null
  };

  function isInclusive() {
    return state.activeSkin === 'inclusive';
  }

  function mount(session) {
    state.session = session;
    buildStudentRewardCatalog_(session.correo);
    state.view = 'lobby';
    state.game = null;
    state.lastSummary = null;
    if (state.activeSkin !== 'inclusive') {
      state.previousNonInclusiveSkin = state.activeSkin;
    }
    renderShell();
    loadStudentData();
  }

  async function loadStudentData() {
    try {
      const results = await Promise.all([
        window.API.post('list_student_evaluations', {
          correoEstudiante: state.session.correo,
          curso: state.session.curso
        }, { loadingText: 'Cargando tus desafíos y premios...' }),
        window.API.post('student_get_profile', {
          correoEstudiante: state.session.correo
        }, { silent: true }).catch(function () { return null; })
      ]);

      state.evaluations = (results[0] && results[0].evaluaciones) || [];
      const prof = results[1];
      if (prof) {
        if (prof.avatar) {
          state.activeAvatar = prof.avatar;
          localStorage.setItem(AVATAR_KEY, prof.avatar);
        }
        if (prof.skin) {
          state.activeSkin = prof.skin;
          localStorage.setItem(SKIN_KEY, prof.skin);
          if (prof.skin !== 'inclusive') state.previousNonInclusiveSkin = prof.skin;
        }
        if (prof.frame) {
          state.activeFrame = prof.frame;
          localStorage.setItem(FRAME_KEY, prof.frame);
        }
        if (prof.stats) {
          state.stats = Object.assign(state.stats, prof.stats);
        }
      }
      applySkinClasses();
      updateTopBarUI();
      renderLobby();
    } catch (err) {
      window.API.toast(err.message, 'error');
      renderLobby();
    }
  }

  function toggleInclusiveSkin() {
    if (isInclusive()) {
      state.activeSkin = state.previousNonInclusiveSkin || 'galactic';
      state.hideStressors = false;
      localStorage.setItem(HIDE_STRESS_KEY, '0');
    } else {
      state.previousNonInclusiveSkin = state.activeSkin;
      state.activeSkin = 'inclusive';
      state.hideStressors = true;
      localStorage.setItem(HIDE_STRESS_KEY, '1');
    }
    localStorage.setItem(SKIN_KEY, state.activeSkin);
    applySkinClasses();
    updateTopBarUI();
    persistProfileSilent();
  }

  function toggleHideStressors() {
    state.hideStressors = !state.hideStressors;
    localStorage.setItem(HIDE_STRESS_KEY, state.hideStressors ? '1' : '0');
    applySkinClasses();
    updateTopBarUI();
  }

  function applySkinClasses() {
    const app = document.getElementById('studentApp');
    if (!app) return;
    app.classList.remove(
      'skin-galactic', 'skin-arcade', 'skin-sunset', 'skin-ocean',
      'skin-neon', 'skin-forest', 'skin-royal', 'skin-inclusive'
    );
    app.classList.add('skin-' + (state.activeSkin || 'galactic'));
    app.classList.toggle('hide-stressors', state.hideStressors);
  }

  function updateTopBarUI() {
    const avatarBtn = document.getElementById('btnOpenCustomize');
    if (avatarBtn) {
      avatarBtn.textContent = state.activeAvatar;
      avatarBtn.className = 'student-avatar-btn frame-' + (state.activeFrame || 'default');
    }
    const ptsEl = document.getElementById('topHudPts');
    if (ptsEl) ptsEl.textContent = (state.stats.puntaje_total || 0) + ' pts';
    const goldEl = document.getElementById('topHudGold');
    if (goldEl) goldEl.textContent = String(state.stats.medallas_oro || 0);
    updateBottomNavUI();
  }

  function updateBottomNavUI() {
    const nav = document.getElementById('studentBottomNav');
    if (!nav) return;
    // Ocultar barra inferior durante el cuestionario activo para cero distracciones
    nav.classList.toggle('hidden', state.view === 'play');
    nav.querySelectorAll('.student-bnav-btn').forEach(function (btn) {
      const tab = btn.getAttribute('data-bnav');
      const isAct = (tab === 'lobby' && (state.view === 'lobby' || state.view === 'summary' || state.view === 'focus_reset')) ||
        (tab === 'customize' && state.view === 'customize') ||
        (tab === 'settings' && state.view === 'settings');
      btn.classList.toggle('active', isAct);
    });
  }

  function persistProfileSilent() {
    window.API.post('student_save_profile', {
      correoEstudiante: state.session.correo,
      avatar: state.activeAvatar,
      skin: state.activeSkin,
      frame: state.activeFrame
    }, { silent: true }).catch(function () {
      // Ignorar si falla sincronización silenciosa
    });
  }

  function getUnlockedSnapshot_(st) {
    const keys = {};
    AVATAR_CATALOG.forEach(function (a) { if (a.check(st)) keys['av_' + a.id] = a.id + ' ' + a.name; });
    SKIN_CATALOG.forEach(function (s) { if (s.check(st)) keys['sk_' + s.id] = 'Skin ' + s.name; });
    FRAME_CATALOG.forEach(function (f) { if (f.check(st)) keys['fr_' + f.id] = 'Marco ' + f.name; });
    return keys;
  }

  function getNextLockedReward_(st) {
    const next = REWARD_LADDER.find(function (item) { return !item.check(st); }) || null;
    if (!next) return null;
    const missingPts = next.type === 'points' ? Math.max(0, next.target - (st.puntaje_total || 0)) : 0;
    const progressPct = next.type === 'points'
      ? Math.min(99, Math.round(((st.puntaje_total || 0) / Math.max(1, next.target)) * 100))
      : 0;
    return Object.assign({}, next, {
      missingPts: missingPts,
      progressPct: progressPct
    });
  }

  function playTone(mode) {
    if (isInclusive()) return; // Silencio total en Skin Inclusiva
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      if (mode === 'medal') {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach(function (freq, i) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.09);
          gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.09 + 0.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + i * 0.09);
          osc.stop(ctx.currentTime + i * 0.09 + 0.26);
        });
        return;
      }

      const isCorrect = mode === 'ok';
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isCorrect ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isCorrect ? 587.33 : 240, ctx.currentTime);
      if (isCorrect) {
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
      }
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.23);
    } catch (e) {
      // Ignorar si el navegador bloquea audio
    }
  }

  function launchConfetti() {
    if (isInclusive()) return; // Sin animaciones bruscas en Skin Inclusiva
    const existing = document.getElementById('confettiCanvas');
    if (existing) existing.remove();

    const canvas = document.createElement('canvas');
    canvas.id = 'confettiCanvas';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const colors = ['#FACC15', '#38BDF8', '#4ADE80', '#F472B6', '#A78BFA', '#FB923C'];
    const particles = [];
    for (let i = 0; i < 110; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 140,
        w: 6 + Math.random() * 7,
        h: 8 + Math.random() * 8,
        vx: (Math.random() - 0.5) * 4,
        vy: 3 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.2,
        color: colors[i % colors.length]
      });
    }

    let frames = 0;
    function tick() {
      frames += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(function (p) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (frames < 155) {
        requestAnimationFrame(tick);
      } else {
        canvas.remove();
      }
    }
    requestAnimationFrame(tick);
  }

  function renderShell() {
    const root = document.getElementById('appRoot');
    const s = state.session;
    const esc = window.API.escapeHtml;

    root.innerHTML = `
      <div id="studentApp" class="student-app skin-${esc(state.activeSkin)} ${state.hideStressors ? 'hide-stressors' : ''}">
        <div class="student-shell">
          <header class="student-topbar">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              <button id="btnOpenCustomize" type="button" class="student-avatar-btn frame-${esc(state.activeFrame)}" title="Mis Premios y Avatar">${esc(state.activeAvatar)}</button>
              <div class="student-user-meta">
                <span class="student-user-name">${esc(s.nombre)}</span>
                <span class="student-user-course">${esc(s.curso || 'Sin curso')}</span>
              </div>
            </div>
            <div class="student-top-actions">
              <span class="badge badge-warning" style="font-size:0.8rem;">🏆 <span id="topHudPts">${state.stats.puntaje_total || 0} pts</span></span>
              <span class="badge badge-info" style="font-size:0.8rem;">🥇 <span id="topHudGold">${state.stats.medallas_oro || 0}</span></span>
            </div>
          </header>

          <main id="studentMain"></main>
        </div>

        <nav id="studentBottomNav" class="student-bottom-nav" role="tablist" aria-label="Navegación principal">
          <button type="button" class="student-bnav-btn active" data-bnav="lobby">
            <span class="bnav-ico">🗺️</span>
            <span>Mi Camino</span>
          </button>
          <button type="button" class="student-bnav-btn" data-bnav="customize">
            <span class="bnav-ico">🎁</span>
            <span>Premios</span>
          </button>
          <button type="button" class="student-bnav-btn" data-bnav="settings">
            <span class="bnav-ico">⚙️</span>
            <span>Ajustes</span>
          </button>
        </nav>
      </div>
    `;

    document.getElementById('btnOpenCustomize').addEventListener('click', function () {
      if (state.view === 'play') {
        window.API.toast('Termina o guarda tu desafío actual para cambiar tu perfil.', 'info');
        return;
      }
      renderCustomize();
    });

    document.querySelectorAll('.student-bnav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (state.view === 'play') return;
        const tab = btn.getAttribute('data-bnav');
        if (tab === 'lobby') renderLobby();
        else if (tab === 'customize') renderCustomize();
        else if (tab === 'settings') renderSettings();
      });
    });
  }

  /* ==========================================================================
   * MODO CONCENTRACIÓN: CIERRE Y REINICIO A 0 AL SALIR DE LA APP / PESTAÑA
   * ========================================================================== */

  function onVisibilityChange_() {
    if (!state.focusGuardActive || state.view !== 'play') return;
    if (document.hidden) {
      handleFocusViolation_();
    }
  }

  function onWindowBlur_() {
    if (!state.focusGuardActive || state.view !== 'play') return;
    clearTimeout(state.blurTimer);
    state.blurTimer = setTimeout(function () {
      if (state.focusGuardActive && state.view === 'play' && !document.hasFocus()) {
        handleFocusViolation_();
      }
    }, 1200);
  }

  function onWindowFocus_() {
    clearTimeout(state.blurTimer);
  }

  function onBlockCopy_(ev) {
    if (state.view === 'play') {
      ev.preventDefault();
      window.API.toast('Copiar texto está deshabilitado durante la evaluación.', 'warning');
    }
  }

  function onBlockKeydown_(ev) {
    if (state.view !== 'play') return;
    if (ev.key === 'PrintScreen') {
      ev.preventDefault();
      window.API.toast('Las capturas de pantalla no están permitidas durante la evaluación.', 'warning');
    }
  }

  function attachFocusGuard() {
    detachFocusGuard();
    state.focusGuardActive = true;
    document.addEventListener('visibilitychange', onVisibilityChange_);
    window.addEventListener('blur', onWindowBlur_);
    window.addEventListener('focus', onWindowFocus_);
    document.addEventListener('copy', onBlockCopy_);
    document.addEventListener('cut', onBlockCopy_);
    document.addEventListener('contextmenu', onBlockCopy_);
    window.addEventListener('keydown', onBlockKeydown_);
  }

  function detachFocusGuard() {
    state.focusGuardActive = false;
    clearTimeout(state.blurTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange_);
    window.removeEventListener('blur', onWindowBlur_);
    window.removeEventListener('focus', onWindowFocus_);
    document.removeEventListener('copy', onBlockCopy_);
    document.removeEventListener('cut', onBlockCopy_);
    document.removeEventListener('contextmenu', onBlockCopy_);
    window.removeEventListener('keydown', onBlockKeydown_);
  }

  function handleFocusViolation_() {
    const g = state.game;
    detachFocusGuard();
    if (!g) return;

    const evalId = g.evalId;
    const titulo = g.titulo;
    state.game = null;
    state.view = 'focus_reset';

    // Registrar cierre y reinicio a 0 en Google Sheets de forma silenciosa
    window.API.post('submit_attempt', {
      correoEstudiante: state.session.correo,
      nombreEstudiante: state.session.nombre,
      curso: state.session.curso,
      eval_id: evalId,
      estado: 'INCOMPLETA',
      motivo_cierre: 'SALIDA_DE_PANTALLA',
      respuestas: []
    }, { silent: true }).catch(function () {});

    renderFocusResetScreen_(evalId, titulo);
  }

  function renderFocusResetScreen_(evalId, titulo) {
    updateBottomNavUI();
    const main = document.getElementById('studentMain');
    const esc = window.API.escapeHtml;
    if (!main) return;

    main.innerHTML = `
      <section class="summary-card">
        <span class="badge badge-danger">Evaluación cerrada</span>
        <div class="reward-hero">
          <span class="reward-hero-icon">🛡️</span>
          <h2 style="margin:8px 0 6px;">Intento reiniciado a 0</h2>
          <p style="margin:0;opacity:0.9;font-size:0.92rem;">
            Saliste de la aplicación o cambiaste de pestaña mientras respondías <strong>${esc(titulo)}</strong>.
            Por seguridad académica, el cuestionario se cerró y tu puntaje volvió a <strong>0</strong>.
          </p>
        </div>

        <div class="alert alert-warning" style="margin:14px 0;font-size:0.86rem;text-align:left;">
          Para completar la actividad, mantente dentro de esta pantalla sin abrir otras aplicaciones (como WhatsApp o navegadores) hasta terminar.
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <button id="btnRestartFromZero" type="button" class="btn btn-accent btn-block btn-lg">Comenzar nuevo intento desde 0</button>
          <button id="btnResetBackLobby" type="button" class="btn btn-outline btn-block">Volver a mis desafíos</button>
        </div>
      </section>
    `;

    document.getElementById('btnRestartFromZero').addEventListener('click', function () {
      startEvaluation(evalId);
    });
    document.getElementById('btnResetBackLobby').addEventListener('click', loadStudentData);
  }

  function renderLobby() {
    state.view = 'lobby';
    updateTopBarUI();
    const main = document.getElementById('studentMain');
    const esc = window.API.escapeHtml;

    const subjects = ['TODAS'];
    state.evaluations.forEach(function (ev) {
      if (ev.asignatura && subjects.indexOf(ev.asignatura) === -1) {
        subjects.push(ev.asignatura);
      }
    });

    const filtered = state.selectedSubject === 'TODAS'
      ? state.evaluations
      : state.evaluations.filter(function (ev) { return ev.asignatura === state.selectedSubject; });

    main.innerHTML = `
      <div class="student-filter-row">
        <select id="studentSubjectSelect" class="student-filter-select" aria-label="Filtrar por asignatura">
          ${subjects.map(function (asig) {
            const label = asig === 'TODAS' ? ('Todas las asignaturas (' + state.evaluations.length + ')') : asig;
            return `<option value="${esc(asig)}" ${state.selectedSubject === asig ? 'selected' : ''}>${esc(label)}</option>`;
          }).join('')}
        </select>
        <button id="btnToggleLobbyMode" type="button" class="btn btn-outline btn-sm">
          ${state.lobbyDisplayMode === 'map' ? '📋 Lista' : '🗺️ Mapa'}
        </button>
        <button id="btnRefreshStudent" type="button" class="btn btn-outline btn-sm" title="Actualizar">↻</button>
      </div>

      ${filtered.length === 0 ? `
        <div class="student-lobby-card" style="text-align:center;padding:28px 18px;">
          <h3 style="margin-bottom:6px;">Aún no hay evaluaciones publicadas</h3>
          <p style="font-size:0.9rem;opacity:0.82;margin:0;">Cuando tus docentes publiquen una guía para <strong>${esc(state.session.curso)}</strong>, aparecerá aquí automáticamente.</p>
        </div>
      ` : (state.lobbyDisplayMode === 'map'
        ? renderAdventureMapHtml_(filtered)
        : renderEvaluationsListHtml_(filtered))}
    `;

    document.getElementById('btnRefreshStudent').addEventListener('click', loadStudentData);
    document.getElementById('studentSubjectSelect').addEventListener('change', function (ev) {
      state.selectedSubject = ev.target.value;
      state.selectedMapEvalId = null;
      renderLobby();
    });
    document.getElementById('btnToggleLobbyMode').addEventListener('click', function () {
      state.lobbyDisplayMode = state.lobbyDisplayMode === 'map' ? 'list' : 'map';
      localStorage.setItem('efg_lobby_mode', state.lobbyDisplayMode);
      renderLobby();
    });
    main.querySelectorAll('.map-station').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedMapEvalId = btn.getAttribute('data-eval-id');
        renderLobby();
      });
    });
    main.querySelectorAll('.btn-play-eval').forEach(function (btn) {
      btn.addEventListener('click', function () {
        startEvaluation(btn.getAttribute('data-eval-id'));
      });
    });
  }

  function renderEvaluationsListHtml_(list) {
    const esc = window.API.escapeHtml;
    return list.map(function (ev) {
      return renderSingleEvalCardHtml_(ev, esc);
    }).join('');
  }

  function renderSingleEvalCardHtml_(ev, esc) {
    const p = ev.progreso || { intentos: 0, mejor_puntaje: 0, mejor_porcentaje: 0, medalla: 'NINGUNA', estrellas: 0, ultimo_estado: 'PENDIENTE' };
    const medalChip = p.medalla === 'ORO'
      ? '<span class="badge badge-warning">🥇 Medalla de Oro (100%)</span>'
      : (p.medalla === 'PLATA'
        ? '<span class="badge badge-info">🥈 Medalla de Plata (' + p.mejor_porcentaje + '%)</span>'
        : (p.intentos > 0 ? '<span class="badge badge-neutral">' + p.mejor_porcentaje + '% logro</span>' : '<span class="badge badge-info">Nueva</span>'));

    return `
      <article class="student-lobby-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span class="badge badge-neutral">${esc(ev.asignatura)}</span>
          ${medalChip}
        </div>
        <h3>${esc(ev.titulo)}</h3>
        ${ev.ofrece_decimas ? `
          <div style="margin-bottom:10px;">
            <span class="decimas-tag">🏆 Premio: +${ev.valor_decimas} décimas al lograr 100%</span>
          </div>
        ` : ''}
        <div class="student-meta-row">
          <span>${ev.total_preguntas} ítems</span>
          <span>+${ev.puntos_acierto} / -${ev.penalizacion_error} pts</span>
          <span>Intentos: <strong>${p.intentos}</strong></span>
          <span>Mejor: <strong>${p.mejor_puntaje}/${ev.puntaje_maximo_posible} pts</strong></span>
        </div>
        <button type="button" class="btn btn-accent btn-block btn-play-eval" data-eval-id="${esc(ev.eval_id)}">
          ${p.intentos > 0 ? 'Volver a intentar' : 'Comenzar desafío'}
        </button>
      </article>
    `;
  }

  function renderAdventureMapHtml_(list) {
    const esc = window.API.escapeHtml;
    const positions = ['pos-center', 'pos-left', 'pos-center', 'pos-right'];
    const xCoords = { 'pos-left': 95, 'pos-center': 180, 'pos-right': 265 };

    // Determinar en qué estación está parado el personaje del estudiante
    let currentIdx = list.findIndex(function (ev) {
      const p = ev.progreso || {};
      return p.ultimo_estado !== 'COMPLETADA';
    });
    if (currentIdx === -1) currentIdx = list.length - 1;

    const selectedEval = list.find(function (e) { return e.eval_id === state.selectedMapEvalId; }) || list[currentIdx];
    const completedTotal = list.filter(function (ev) {
      return ev.progreso && ev.progreso.ultimo_estado === 'COMPLETADA';
    }).length;

    // Construir ruta curva SVG conectando cada estación
    const rowH = 118;
    const totalH = Math.max(180, list.length * rowH + 60);
    let pathD = '';
    for (let i = 0; i < list.length; i++) {
      const pos = positions[i % positions.length];
      const cx = xCoords[pos];
      const cy = 62 + i * rowH;
      if (i === 0) {
        pathD += 'M ' + cx + ' ' + cy;
      } else {
        const prevPos = positions[(i - 1) % positions.length];
        const px = xCoords[prevPos];
        const py = 62 + (i - 1) * rowH;
        const midY = (py + cy) / 2;
        pathD += ' C ' + px + ' ' + midY + ', ' + cx + ' ' + midY + ', ' + cx + ' ' + cy;
      }
    }

    const strokeColor = isInclusive() ? '#94A3B8' : '#38BDF8';

    return `
      <div class="adventure-map">
        <svg class="adventure-map-svg" viewBox="0 0 360 ${totalH}" preserveAspectRatio="none" aria-hidden="true">
          <path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="10" stroke-linecap="round" stroke-dasharray="14 12" opacity="0.45"/>
        </svg>

        ${list.map(function (ev, idx) {
          const p = ev.progreso || { intentos: 0, mejor_porcentaje: 0, medalla: 'NINGUNA', estrellas: 0, ultimo_estado: 'PENDIENTE' };
          const posClass = positions[idx % positions.length];
          const isHere = idx === currentIdx;
          const isSelected = selectedEval && selectedEval.eval_id === ev.eval_id;

          let statusClass = '';
          let iconText = String(idx + 1);
          if (p.medalla === 'ORO') {
            statusClass = 'status-gold';
            iconText = '🥇';
          } else if (p.medalla === 'PLATA') {
            statusClass = 'status-silver';
            iconText = '🥈';
          } else if (isHere) {
            statusClass = 'status-current';
            iconText = '▶';
          } else if (p.intentos > 0) {
            statusClass = 'status-progress';
            iconText = '⭐';
          }

          const starsTxt = p.estrellas > 0 ? '⭐'.repeat(p.estrellas) : (ev.ofrece_decimas ? ('🏆 +' + ev.valor_decimas + ' déc.') : esc(ev.asignatura));

          return `
            <div class="map-node-row ${posClass}">
              <button type="button" class="map-station" data-eval-id="${esc(ev.eval_id)}" aria-label="${esc(ev.titulo)}">
                ${isHere ? `<span class="map-avatar-pin frame-${esc(state.activeFrame)}" title="Estás aquí">${esc(state.activeAvatar)}</span>` : ''}
                <span class="map-node-circle ${statusClass}" style="${isSelected ? 'outline:3px solid #FACC15;outline-offset:3px;' : ''}">
                  ${iconText}
                </span>
                <div class="map-node-label">
                  <div>${esc(ev.titulo.length > 28 ? ev.titulo.slice(0, 26) + '…' : ev.titulo)}</div>
                  <div class="map-node-sub">${starsTxt}</div>
                </div>
              </button>
            </div>
          `;
        }).join('')}

        <div class="map-goal-box">
          <span class="badge ${completedTotal === list.length ? 'badge-success' : 'badge-info'}">
            🏁 Avance del mapa: ${completedTotal} de ${list.length} completados
          </span>
        </div>
      </div>

      ${selectedEval ? renderSingleEvalCardHtml_(selectedEval, esc) : ''}
    `;
  }

  /* ==========================================================================
   * PERSONALIZACIÓN: AVATARES Y SKINS DESBLOQUEABLES
   * ========================================================================== */

  function renderCustomize() {
    state.view = 'customize';
    updateTopBarUI();
    const main = document.getElementById('studentMain');
    const esc = window.API.escapeHtml;
    const st = state.stats;
    const nextReward = getNextLockedReward_(st);

    main.innerHTML = `
      <div style="margin-bottom:12px;">
        <h2 style="margin:0;font-size:1.2rem;">Mis Premios y Personalización</h2>
        <p style="margin:2px 0 0;font-size:0.84rem;opacity:0.82;">Gana puntos y medallas para desbloquear nuevos avatares, marcos y skins.</p>
      </div>

      ${nextReward ? `
        <div class="next-unlock-card">
          <div>🎯 <strong>Próximo premio sorpresa:</strong> ${esc(nextReward.kind)} <em>${esc(nextReward.label)}</em></div>
          <div style="margin-top:4px;opacity:0.9;">
            ${nextReward.type === 'first'
              ? '¡Completa tu primer cuestionario para desbloquear tu primer premio al instante!'
              : ('Te faltan <strong>' + nextReward.missingPts + ' puntos</strong> (meta: ' + nextReward.target + ' pts acumulados)')}
          </div>
          ${nextReward.type === 'points' ? `
            <div class="game-progress-track" style="height:8px;margin:8px 0 0;">
              <div class="game-progress-fill" style="width:${nextReward.progressPct}%"></div>
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div class="reward-banner-bar">
        <span class="reward-pill">🏆 ${st.puntaje_total || 0} pts</span>
        <span class="reward-pill">🥇 ${st.medallas_oro}</span>
        <span class="reward-pill">🥈 ${st.medallas_plata}</span>
        <span class="reward-pill">⭐ ${st.estrellas_totales}</span>
        ${st.decimas_totales > 0 ? `<span class="decimas-tag">+${st.decimas_totales} déc.</span>` : ''}
      </div>

      <section class="student-lobby-card">
        <h3 style="margin-top:0;">Marcos para tu Avatar</h3>
        <div class="customize-grid">
          ${FRAME_CATALOG.map(function (fr) {
            const unlocked = fr.check(st);
            const equipped = state.activeFrame === fr.id;
            return `
              <button type="button" class="skin-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" data-frame="${esc(fr.id)}" ${unlocked ? '' : 'disabled'}>
                <div class="skin-swatch" style="height:22px;background:${fr.swatch};"></div>
                <div style="font-weight:700;font-size:0.82rem;">${unlocked ? '' : '🔒 '}${esc(fr.name)}</div>
                <div style="font-size:0.72rem;opacity:0.78;margin-top:2px;">${equipped ? 'En uso' : esc(fr.reqText)}</div>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <section class="student-lobby-card">
        <h3 style="margin-top:0;">Elige tu personaje (Avatar)</h3>
        <div class="customize-grid">
          ${AVATAR_CATALOG.map(function (av) {
            const unlocked = av.check(st);
            const equipped = state.activeAvatar === av.id;
            return `
              <button type="button" class="avatar-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" data-avatar="${esc(av.id)}" ${unlocked ? '' : 'disabled'}>
                <span class="avatar-emoji">${unlocked ? av.id : '🔒'}</span>
                <div style="font-weight:700;font-size:0.84rem;">${esc(av.name)}</div>
                <div style="font-size:0.72rem;opacity:0.78;margin-top:2px;">${equipped ? 'En uso' : esc(av.reqText)}</div>
              </button>
            `;
          }).join('')}
        </div>
      </section>

      <section class="student-lobby-card">
        <h3 style="margin-top:0;">Elige tu Skin (Estilo visual)</h3>
        <div class="customize-grid" style="grid-template-columns:repeat(auto-fill, minmax(145px, 1fr));">
          ${SKIN_CATALOG.map(function (sk) {
            const unlocked = sk.check(st);
            const equipped = state.activeSkin === sk.id;
            return `
              <button type="button" class="skin-card ${equipped ? 'equipped' : ''} ${unlocked ? '' : 'locked'}" data-skin="${esc(sk.id)}" ${unlocked ? '' : 'disabled'}>
                <div class="skin-swatch" style="background:${sk.swatch};"></div>
                <div style="font-weight:700;font-size:0.86rem;">${unlocked ? '' : '🔒 '}${esc(sk.name)}</div>
                <div style="font-size:0.74rem;opacity:0.78;margin-top:2px;">${equipped ? 'Activa' : esc(sk.reqText)}</div>
              </button>
            `;
          }).join('')}
        </div>
      </section>
    `;

    const backCustomBtn = document.getElementById('btnBackLobbyFromCustom');
    if (backCustomBtn) backCustomBtn.addEventListener('click', renderLobby);

    main.querySelectorAll('[data-avatar]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activeAvatar = btn.getAttribute('data-avatar');
        localStorage.setItem(AVATAR_KEY, state.activeAvatar);
        updateTopBarUI();
        persistProfileSilent();
        window.API.toast('Avatar actualizado: ' + state.activeAvatar, 'success');
        renderCustomize();
      });
    });

    main.querySelectorAll('[data-frame]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activeFrame = btn.getAttribute('data-frame');
        localStorage.setItem(FRAME_KEY, state.activeFrame);
        updateTopBarUI();
        persistProfileSilent();
        window.API.toast('Marco de avatar equipado.', 'success');
        renderCustomize();
      });
    });

    main.querySelectorAll('[data-skin]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const skinId = btn.getAttribute('data-skin');
        state.activeSkin = skinId;
        if (skinId !== 'inclusive') {
          state.previousNonInclusiveSkin = skinId;
          state.hideStressors = false;
          localStorage.setItem(HIDE_STRESS_KEY, '0');
        } else {
          state.hideStressors = true;
          localStorage.setItem(HIDE_STRESS_KEY, '1');
        }
        localStorage.setItem(SKIN_KEY, skinId);
        applySkinClasses();
        updateTopBarUI();
        persistProfileSilent();
        window.API.toast('Skin activada correctamente.', 'success');
        renderCustomize();
      });
    });
  }

  /* ==========================================================================
   * AJUSTES Y ACCESIBILIDAD (Skin Inclusiva, Ocultar rachas, Cuenta)
   * ========================================================================== */

  function renderSettings() {
    state.view = 'settings';
    updateTopBarUI();
    const main = document.getElementById('studentMain');
    const esc = window.API.escapeHtml;

    main.innerHTML = `
      <div style="margin-bottom:12px;">
        <h2 style="margin:0;font-size:1.2rem;">Ajustes y Accesibilidad</h2>
        <p style="margin:2px 0 0;font-size:0.84rem;opacity:0.82;">Adapta la plataforma para que te resulte más cómoda al estudiar.</p>
      </div>

      <section class="student-lobby-card">
        <label class="settings-row">
          <div>
            <div style="font-weight:700;font-size:0.94rem;">Skin Inclusiva (alta legibilidad)</div>
            <div style="font-size:0.8rem;opacity:0.8;">Fondo crema suave, interlineado amplio, sin animaciones bruscas ni sonidos.</div>
          </div>
          <input id="chkSettingsInclusive" type="checkbox" ${isInclusive() ? 'checked' : ''} />
        </label>

        <label class="settings-row">
          <div>
            <div style="font-weight:700;font-size:0.94rem;">Ocultar rachas y contadores de presión</div>
            <div style="font-size:0.8rem;opacity:0.8;">Oculta el contador de racha durante las preguntas.</div>
          </div>
          <input id="chkSettingsHideStress" type="checkbox" ${state.hideStressors ? 'checked' : ''} />
        </label>
      </section>

      <section class="student-lobby-card">
        <div style="font-size:0.8rem;opacity:0.75;">Cuenta institucional</div>
        <div style="font-weight:700;font-size:0.95rem;margin:2px 0 4px;">${esc(state.session.nombre)}</div>
        <div style="font-size:0.84rem;opacity:0.82;margin-bottom:14px;">${esc(state.session.correo)} · ${esc(state.session.curso || '')}</div>
        <button id="btnSettingsLogout" type="button" class="btn btn-danger btn-block">Cerrar sesión</button>
      </section>
    `;

    document.getElementById('chkSettingsInclusive').addEventListener('change', function () {
      toggleInclusiveSkin();
      renderSettings();
    });
    document.getElementById('chkSettingsHideStress').addEventListener('change', function () {
      toggleHideStressors();
      renderSettings();
    });
    document.getElementById('btnSettingsLogout').addEventListener('click', function () {
      detachFocusGuard();
      window.AuthModule.logout();
    });
  }

  /* ==========================================================================
   * MOTOR DE JUEGO (5 TIPOS DE ÍTEMS, BARAJADO VISUAL, EVALUACIÓN POR opt_id)
   * ========================================================================== */

  async function startEvaluation(evalId) {
    try {
      const data = await window.API.post('get_evaluation_for_student', {
        eval_id: evalId,
        correoEstudiante: state.session.correo
      }, { loadingText: 'Preparando preguntas...' });

      const preguntas = (data.mazo && Array.isArray(data.mazo.preguntas)) ? data.mazo.preguntas : [];
      if (preguntas.length === 0) {
        window.API.toast('Esta evaluación no tiene preguntas configuradas.', 'warning');
        return;
      }

      // Barajar el orden de las preguntas, alternativas, conceptos y definiciones en cada intento
      const prepared = shuffleArray_(preguntas).map(function (q) {
        return {
          raw: q,
          shuffledOptions: shuffleArray_(q.opciones || []),
          shuffledConcepts: shuffleArray_(q.pares || []),
          shuffledDefs: shuffleArray_((q.pares || []).map(function (p) {
            return { opt_id: p.opt_id, definicion: p.definicion };
          }))
        };
      });

      const incentivo = (data.mazo && data.mazo.config_incentivo) || {};
      const modoConcentracion = incentivo.modo_concentracion !== false;

      state.view = 'play';
      state.game = {
        evalId: data.eval_id,
        version: data.version,
        titulo: data.titulo,
        asignatura: data.asignatura,
        curso: data.curso,
        puntosAcierto: Number(data.puntos_acierto) || 10,
        penalizacionError: Number(data.penalizacion_error) || 2,
        modoConcentracion: modoConcentracion,
        questions: prepared,
        index: 0,
        score: 0,
        streak: 0,
        bestStreak: 0,
        aciertos: 0,
        errores: 0,
        answeredCurrent: false,
        currentFeedback: null,
        selectedOptIds: [],
        blankSlots: [],
        matchActiveConceptId: null,
        matchPairs: {},
        respuestasRegistradas: []
      };

      initCurrentQuestionState();
      if (modoConcentracion) {
        attachFocusGuard();
      } else {
        detachFocusGuard();
      }
      renderPlay();
    } catch (err) {
      window.API.toast(err.message, 'error');
    }
  }

  function initCurrentQuestionState() {
    const g = state.game;
    const q = g.questions[g.index].raw;
    g.answeredCurrent = false;
    g.currentFeedback = null;
    g.selectedOptIds = [];
    g.matchActiveConceptId = null;
    g.matchPairs = {};

    if (q.tipo === 'completar') {
      const blanksCount = Math.max(1, (q.enunciado.match(/___/g) || []).length);
      g.blankSlots = new Array(blanksCount).fill(null);
    } else {
      g.blankSlots = [];
    }
  }

  function renderPlay() {
    updateBottomNavUI();
    const main = document.getElementById('studentMain');
    const g = state.game;
    const item = g.questions[g.index];
    const q = item.raw;
    const esc = window.API.escapeHtml;
    const total = g.questions.length;
    const pct = Math.round(((g.index + (g.answeredCurrent ? 1 : 0)) / total) * 100);

    const typeLabel = window.APP_CONFIG.ITEM_TYPE_LABELS[q.tipo] || q.tipo;
    const multiCount = (q.opciones || []).filter(function (o) { return o.es_correcta; }).length;
    let instruction = 'Selecciona la respuesta correcta.';
    if (q.tipo === 'multiacierto' && multiCount > 1) {
      instruction = 'Atención: esta pregunta tiene varias alternativas correctas. Selecciona todas las que correspondan.';
    } else if (q.tipo === 'termino_excluido') {
      instruction = 'Identifica y marca el término que NO pertenece al grupo.';
    } else if (q.tipo === 'completar') {
      instruction = 'Toca una ficha del banco para completar el espacio en blanco. Toca el espacio para devolver la ficha.';
    } else if (q.tipo === 'relacionar') {
      instruction = 'Toca un concepto y luego toca su definición correspondiente para unirlos.';
    }

    main.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <span style="font-size:0.86rem;font-weight:700;opacity:0.9;">${esc(g.titulo)}</span>
        <button id="btnSaveAndExit" type="button" class="btn btn-outline btn-sm">Guardar y salir</button>
      </div>

      <div class="game-hud">
        <div class="hud-pill">
          <span class="hud-label">Puntaje</span>
          <span class="hud-value">${g.score}</span>
        </div>
        <div class="hud-pill streak stressor-el">
          <span class="hud-label">Racha</span>
          <span class="hud-value">${g.streak >= 3 ? '🔥 ' + g.streak : g.streak}</span>
        </div>
        <div class="hud-pill progress-pill">
          <span class="hud-label">Pregunta</span>
          <span class="hud-value">${g.index + 1}/${total}</span>
        </div>
      </div>

      <div class="game-progress-track">
        <div class="game-progress-fill" style="width:${pct}%"></div>
      </div>

      ${g.modoConcentracion ? `
        <div class="focus-banner">
          <span>🛡️</span>
          <span><strong>Modo concentración activo:</strong> si sales de la app o cambias de pestaña, el cuestionario se cierra y vuelve a 0.</span>
        </div>
      ` : ''}

      <section class="question-card exam-protected">
        <div class="exam-watermark" aria-hidden="true">${esc(state.session.correo)} · ${esc(state.session.curso || '')}</div>
        <span class="question-type-badge">${esc(typeLabel)}</span>
        ${q.tipo === 'completar' ? renderCompletarStemHtml_(q, g) : `<h3 class="question-stem">${esc(q.enunciado)}</h3>`}
        ${window.API.renderFigureHtml(q)}
        <p class="question-instruction">${esc(instruction)}</p>

        <div id="questionInteractiveArea">
          ${renderQuestionInteractiveHtml_(item, g)}
        </div>

        ${g.currentFeedback ? renderFeedbackHtml_(g.currentFeedback) : ''}

        <div class="game-actions-footer">
          ${!g.answeredCurrent ? `
            <button id="btnCheckAnswer" type="button" class="btn btn-success btn-block btn-lg">Comprobar respuesta</button>
          ` : `
            <button id="btnNextQuestion" type="button" class="btn btn-accent btn-block btn-lg">
              ${g.index + 1 < total ? 'Siguiente pregunta' : 'Ver premio y resultado final'}
            </button>
          `}
        </div>
      </section>
    `;

    bindPlayEvents();
    window.API.renderMath(main);
  }

  function renderCompletarStemHtml_(q, g) {
    const esc = window.API.escapeHtml;
    const parts = q.enunciado.split('___');
    const optMap = {};
    (q.opciones || []).forEach(function (o) { optMap[o.opt_id] = o.texto; });

    let html = '<h3 class="question-stem">';
    for (let i = 0; i < parts.length; i++) {
      html += esc(parts[i]);
      if (i < parts.length - 1) {
        const chosenId = g.blankSlots[i];
        const label = chosenId && optMap[chosenId] ? optMap[chosenId] : 'toca una ficha';
        html += `<button type="button" class="blank-slot ${chosenId ? 'filled' : ''}" data-blank-idx="${i}" ${g.answeredCurrent ? 'disabled' : ''}>${esc(label)}</button>`;
      }
    }
    html += '</h3>';
    return html;
  }

  function renderQuestionInteractiveHtml_(item, g) {
    const q = item.raw;
    const esc = window.API.escapeHtml;

    if (q.tipo === 'completar') {
      return `
        <div class="chip-bank">
          ${item.shuffledOptions.map(function (opt) {
            const isUsed = g.blankSlots.indexOf(opt.opt_id) !== -1;
            const iconHtml = opt.icono ? `<span style="margin-right:5px;">${window.API.renderVisualIconHtml(opt.icono, 24)}</span>` : '';
            return `<button type="button" class="chip-token ${isUsed ? 'used' : ''}" data-chip-id="${esc(opt.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>${iconHtml}${esc(opt.texto)}</button>`;
          }).join('')}
        </div>
      `;
    }

    if (q.tipo === 'relacionar') {
      const pairNumbers = {};
      let counter = 1;
      const conceptsList = item.shuffledConcepts || q.pares || [];
      conceptsList.forEach(function (p) {
        if (g.matchPairs[p.opt_id]) {
          pairNumbers[p.opt_id] = counter++;
        }
      });

      return `
        <div class="match-grid">
          <div>
            <div class="match-section-label">1. Conceptos (toca uno)</div>
            ${conceptsList.map(function (p) {
              const isActive = g.matchActiveConceptId === p.opt_id;
              const num = pairNumbers[p.opt_id];
              const colorClass = num ? (' pair-color-' + (((num - 1) % 4) + 1)) : '';
              const badgeClass = num ? (' pair-badge-' + (((num - 1) % 4) + 1)) : '';
              const visualHtml = (p.imagen && String(p.imagen).startsWith('data:image/'))
                ? `<span class="match-icon-box"><img src="${esc(p.imagen)}" alt="" /></span>`
                : (p.icono ? `<span class="match-icon-box">${window.API.renderVisualIconHtml(p.icono, 30)}</span>` : '');
              return `
                <button type="button" class="match-item ${isActive ? 'active' : ''} ${num ? 'paired' : ''}${colorClass}" data-concept-id="${esc(p.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>
                  <span style="display:flex;align-items:center;gap:10px;min-width:0;">
                    ${visualHtml}
                    <span>${esc(p.concepto)}</span>
                  </span>
                  ${num ? `<span class="match-badge${badgeClass}">${num}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
          <div>
            <div class="match-section-label">2. Ideas o definiciones correspondientes</div>
            ${item.shuffledDefs.map(function (d) {
              let linkedNum = null;
              Object.keys(g.matchPairs).forEach(function (cId) {
                if (g.matchPairs[cId] === d.opt_id) {
                  linkedNum = pairNumbers[cId];
                }
              });
              const colorClass = linkedNum ? (' pair-color-' + (((linkedNum - 1) % 4) + 1)) : '';
              const badgeClass = linkedNum ? (' pair-badge-' + (((linkedNum - 1) % 4) + 1)) : '';
              return `
                <button type="button" class="match-item ${linkedNum ? 'paired' : ''}${colorClass}" data-def-id="${esc(d.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>
                  <span>${esc(d.definicion)}</span>
                  ${linkedNum ? `<span class="match-badge${badgeClass}">${linkedNum}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    const useVisualCards = Boolean(q.vista_tarjetas_visuales) && (q.tipo === 'termino_excluido' || q.tipo === 'multiacierto');

    if (useVisualCards) {
      return `
        <div class="visual-card-grid">
          ${item.shuffledOptions.map(function (opt) {
            const isSelected = g.selectedOptIds.indexOf(opt.opt_id) !== -1;
            let stateClass = isSelected ? 'selected' : '';
            if (g.answeredCurrent) {
              if (opt.es_correcta) stateClass = 'correct';
              else if (isSelected && !opt.es_correcta) stateClass = 'wrong';
            }
            const artHtml = opt.icono ? window.API.renderVisualIconHtml(opt.icono, 54) : '';
            return `
              <button type="button" class="option-btn visual-card-opt ${stateClass}" data-opt-id="${esc(opt.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>
                <span class="option-check">${isSelected ? '✓' : ''}</span>
                ${artHtml ? `<span class="visual-card-art">${artHtml}</span>` : ''}
                <span class="visual-card-label">${esc(opt.texto)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    return `
      <div class="option-list">
        ${item.shuffledOptions.map(function (opt) {
          const isSelected = g.selectedOptIds.indexOf(opt.opt_id) !== -1;
          let stateClass = isSelected ? 'selected' : '';
          if (g.answeredCurrent) {
            if (opt.es_correcta) stateClass = 'correct';
            else if (isSelected && !opt.es_correcta) stateClass = 'wrong';
          }
          const iconHtml = (q.tipo !== 'verdadero_falso' && opt.icono) ? window.API.renderVisualIconHtml(opt.icono, 26) : '';
          return `
            <button type="button" class="option-btn ${stateClass}" data-opt-id="${esc(opt.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>
              <span class="option-check">${isSelected ? '✓' : ''}</span>
              ${iconHtml}
              <span>${esc(opt.texto)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderFeedbackHtml_(fb) {
    const esc = window.API.escapeHtml;
    return `
      <div class="feedback-panel ${fb.isCorrect ? 'ok' : 'fail'}" role="status" aria-live="polite">
        <div class="feedback-header">
          <span>${fb.isCorrect ? '¡Excelente acierto!' : 'Revisa esta respuesta'}</span>
          <span class="feedback-points">${fb.pointsDelta >= 0 ? ('+' + fb.pointsDelta) : fb.pointsDelta} pts</span>
        </div>
        <p style="margin:0 0 6px;font-size:0.93rem;">${esc(fb.message)}</p>
        ${fb.details && fb.details.length ? `
          <ul style="margin:6px 0 0;padding-left:18px;font-size:0.87rem;">
            ${fb.details.map(function (d) { return `<li>${esc(d)}</li>`; }).join('')}
          </ul>
        ` : ''}
        ${fb.referencia ? `
          <div class="feedback-ref"><strong>Referencia de la guía:</strong> ${esc(fb.referencia)}</div>
        ` : ''}
      </div>
    `;
  }

  function bindPlayEvents() {
    const g = state.game;
    const q = g.questions[g.index].raw;

    document.getElementById('btnSaveAndExit').addEventListener('click', function () {
      finishAttempt('INCOMPLETA');
    });

    if (!g.answeredCurrent) {
      if (q.tipo === 'completar') {
        document.querySelectorAll('[data-chip-id]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const chipId = btn.getAttribute('data-chip-id');
            const emptyIdx = g.blankSlots.indexOf(null);
            if (emptyIdx === -1) return;
            g.blankSlots[emptyIdx] = chipId;
            renderPlay();
          });
        });
        document.querySelectorAll('[data-blank-idx]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const idx = parseInt(btn.getAttribute('data-blank-idx'), 10);
            g.blankSlots[idx] = null;
            renderPlay();
          });
        });
      } else if (q.tipo === 'relacionar') {
        document.querySelectorAll('[data-concept-id]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const cId = btn.getAttribute('data-concept-id');
            if (g.matchPairs[cId]) {
              delete g.matchPairs[cId];
              g.matchActiveConceptId = cId;
            } else {
              g.matchActiveConceptId = (g.matchActiveConceptId === cId) ? null : cId;
            }
            renderPlay();
          });
        });
        document.querySelectorAll('[data-def-id]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const dId = btn.getAttribute('data-def-id');
            if (!g.matchActiveConceptId) {
              window.API.toast('Primero toca un concepto de arriba.', 'info');
              return;
            }
            Object.keys(g.matchPairs).forEach(function (cId) {
              if (g.matchPairs[cId] === dId) delete g.matchPairs[cId];
            });
            g.matchPairs[g.matchActiveConceptId] = dId;
            g.matchActiveConceptId = null;
            renderPlay();
          });
        });
      } else {
        const allowMultiple = q.tipo === 'multiacierto';
        document.querySelectorAll('[data-opt-id]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            const optId = btn.getAttribute('data-opt-id');
            if (allowMultiple) {
              const pos = g.selectedOptIds.indexOf(optId);
              if (pos === -1) g.selectedOptIds.push(optId);
              else g.selectedOptIds.splice(pos, 1);
            } else {
              g.selectedOptIds = [optId];
            }
            renderPlay();
          });
        });
      }

      document.getElementById('btnCheckAnswer').addEventListener('click', evaluateCurrentQuestion);
    } else {
      document.getElementById('btnNextQuestion').addEventListener('click', function () {
        if (g.index + 1 < g.questions.length) {
          g.index += 1;
          initCurrentQuestionState();
          renderPlay();
        } else {
          finishAttempt('COMPLETADA');
        }
      });
    }
  }

  function evaluateCurrentQuestion() {
    const g = state.game;
    const q = g.questions[g.index].raw;
    let isCorrect = false;
    let details = [];
    let answerPayload = { q_id: q.q_id };

    if (q.tipo === 'completar') {
      if (g.blankSlots.indexOf(null) !== -1) {
        window.API.toast('Completa todos los espacios en blanco antes de comprobar.', 'warning');
        return;
      }
      const expected = (q.opciones || [])
        .filter(function (o) { return o.es_correcta; })
        .sort(function (a, b) { return (a.orden_hueco || 1) - (b.orden_hueco || 1); });

      const expectedIds = expected.map(function (o) { return o.opt_id; });
      isCorrect = expectedIds.length === g.blankSlots.length &&
        expectedIds.every(function (id, idx) { return g.blankSlots[idx] === id; });

      answerPayload.selected_opt_ids = g.blankSlots.slice();
      if (!isCorrect) {
        expected.forEach(function (opt, idx) {
          details.push('Espacio ' + (idx + 1) + ': "' + opt.texto + '" — ' + opt.feedback_acierto);
        });
      }
    } else if (q.tipo === 'relacionar') {
      const totalPairs = (q.pares || []).length;
      if (Object.keys(g.matchPairs).length < totalPairs) {
        window.API.toast('Une todos los conceptos con sus definiciones antes de comprobar.', 'warning');
        return;
      }
      const selectedPairs = (q.pares || []).map(function (p) {
        return { concepto_opt_id: p.opt_id, definicion_opt_id: g.matchPairs[p.opt_id] };
      });
      answerPayload.pares_seleccionados = selectedPairs;
      isCorrect = selectedPairs.every(function (sp) {
        return sp.concepto_opt_id === sp.definicion_opt_id;
      });
      if (!isCorrect) {
        (q.pares || []).forEach(function (p) {
          if (g.matchPairs[p.opt_id] !== p.opt_id) {
            details.push(p.concepto + ' → ' + p.definicion + ' (' + p.feedback_error + ')');
          }
        });
      }
    } else {
      if (g.selectedOptIds.length === 0) {
        window.API.toast('Selecciona al menos una alternativa.', 'warning');
        return;
      }
      const selectedSorted = g.selectedOptIds.slice().sort();
      const expectedOpts = (q.opciones || []).filter(function (o) { return o.es_correcta; });
      const expectedSorted = expectedOpts.map(function (o) { return o.opt_id; }).sort();

      isCorrect = selectedSorted.length === expectedSorted.length &&
        selectedSorted.every(function (id, idx) { return id === expectedSorted[idx]; });
      answerPayload.selected_opt_ids = selectedSorted;

      if (!isCorrect) {
        (q.opciones || []).forEach(function (opt) {
          const picked = g.selectedOptIds.indexOf(opt.opt_id) !== -1;
          if (picked && !opt.es_correcta) {
            details.push('"' + opt.texto + '": ' + opt.feedback_error);
          } else if (!picked && opt.es_correcta) {
            details.push('Faltó marcar "' + opt.texto + '": ' + opt.feedback_acierto);
          }
        });
      }
    }

    let delta = 0;
    if (isCorrect) {
      g.aciertos += 1;
      g.streak += 1;
      if (g.streak > g.bestStreak) g.bestStreak = g.streak;
      g.score += g.puntosAcierto;
      delta = g.puntosAcierto;
    } else {
      g.errores += 1;
      g.streak = 0;
      const before = g.score;
      g.score = Math.max(0, g.score - g.penalizacionError);
      delta = g.score - before;
    }

    g.respuestasRegistradas.push(answerPayload);
    g.answeredCurrent = true;
    g.currentFeedback = {
      isCorrect: isCorrect,
      pointsDelta: delta,
      message: isCorrect
        ? (q.feedback_acierto_general || '¡Muy bien! Aplicaste correctamente el contenido de la guía.')
        : 'No te preocupes, cada error te ayuda a consolidar el aprendizaje. Revisa la corrección:',
      details: details,
      referencia: q.referencia_guia || ''
    };

    playTone(isCorrect ? 'ok' : 'err');
    renderPlay();
  }

  async function finishAttempt(estado) {
    detachFocusGuard();
    const g = state.game;
    try {
      const res = await window.API.post('submit_attempt', {
        correoEstudiante: state.session.correo,
        nombreEstudiante: state.session.nombre,
        curso: state.session.curso,
        eval_id: g.evalId,
        estado: estado,
        respuestas: g.respuestasRegistradas
      }, { loadingText: 'Calculando tus premios y guardando...' });

      const beforeUnlocked = getUnlockedSnapshot_(state.stats);
      // Refrescar estadísticas globales para detectar desbloqueos nuevos
      const prof = await window.API.post('student_get_profile', {
        correoEstudiante: state.session.correo
      }, { silent: true }).catch(function () { return null; });
      if (prof && prof.stats) {
        state.stats = Object.assign(state.stats, prof.stats);
      }
      const afterUnlocked = getUnlockedSnapshot_(state.stats);
      const newlyUnlocked = Object.keys(afterUnlocked)
        .filter(function (k) { return !beforeUnlocked[k]; })
        .map(function (k) { return afterUnlocked[k]; });

      const nextRewardAfter = getNextLockedReward_(state.stats);

      state.lastSummary = {
        titulo: g.titulo,
        asignatura: g.asignatura,
        evalId: g.evalId,
        estado: res.estado,
        etiquetaIntento: res.etiqueta_intento,
        puntaje: res.puntaje,
        puntajeMaxPosible: res.puntaje_maximo_posible || (g.questions.length * g.puntosAcierto),
        porcentajeLogro: res.porcentaje_logro || 0,
        medalla: res.medalla || 'NINGUNA',
        estrellas: res.estrellas || 0,
        ofreceDecimas: Boolean(res.ofrece_decimas),
        valorDecimas: Number(res.valor_decimas) || 0,
        decimasObtenidas: Number(res.decimas_obtenidas) || 0,
        mejorPuntaje: res.mejor_puntaje,
        aciertos: res.aciertos,
        errores: res.errores,
        newlyUnlocked: newlyUnlocked,
        nextReward: nextRewardAfter
      };

      renderSummary();

      if (state.lastSummary.medalla === 'ORO' || state.lastSummary.medalla === 'PLATA') {
        launchConfetti();
        playTone('medal');
      }
    } catch (err) {
      window.API.toast(err.message, 'error');
    }
  }

  function renderSummary() {
    state.view = 'summary';
    updateTopBarUI();
    const main = document.getElementById('studentMain');
    const sum = state.lastSummary;
    const esc = window.API.escapeHtml;

    let heroIcon = '🧸';
    let heroClass = 'bear-anim';
    let heroTitle = '¡Sigue intentándolo, tú puedes!';
    let heroSub = 'Te dejamos un osito de ánimo. Revisa lo aprendido y vuelve a intentarlo para ganar tu medalla.';

    if (sum.medalla === 'ORO') {
      heroIcon = '🥇';
      heroClass = 'medal-anim';
      heroTitle = '¡Medalla de Oro — 100% Perfecto!';
      heroSub = '¡Dominaste completamente esta evaluación formativa!';
    } else if (sum.medalla === 'PLATA') {
      heroIcon = '🥈';
      heroClass = 'medal-anim';
      heroTitle = '¡Medalla de Plata (' + sum.porcentajeLogro + '%)!';
      heroSub = '¡Gran trabajo! Estás a un paso de la Medalla de Oro (100%).';
    }

    const starsHtml = [1, 2, 3].map(function (n) {
      return `<span class="star-item ${n <= sum.estrellas ? '' : 'empty'}">⭐</span>`;
    }).join('');

    main.innerHTML = `
      <section class="summary-card">
        <span class="badge ${sum.estado === 'COMPLETADA' ? 'badge-success' : 'badge-warning'}">
          ${sum.estado === 'COMPLETADA' ? 'Evaluación Completada' : 'Guardada como Incompleta'}
        </span>

        <div class="reward-hero">
          <span class="reward-hero-icon ${heroClass}">${heroIcon}</span>
          <div class="stars-row">${starsHtml}</div>
          <h2 style="margin:4px 0 4px;">${esc(heroTitle)}</h2>
          <p style="margin:0;opacity:0.86;font-size:0.9rem;">${esc(heroSub)}</p>
        </div>

        ${sum.decimasObtenidas > 0 ? `
          <div class="decimas-unlocked-box">
            🎉 ¡Desbloqueaste +${sum.decimasObtenidas} décimas para tu asignatura!
          </div>
        ` : (sum.ofreceDecimas && sum.porcentajeLogro < 100 ? `
          <div class="alert alert-info" style="margin:12px 0;font-size:0.85rem;">
            Alcanza el <strong>100%</strong> en un nuevo intento para desbloquear <strong>+${sum.valorDecimas} décimas</strong>.
          </div>
        ` : '')}

        ${sum.newlyUnlocked && sum.newlyUnlocked.length ? `
          <div class="decimas-unlocked-box" style="border-color:#4ADE80;">
            🎁 ¡Premio desbloqueado!<br/>
            <span style="font-weight:700;font-size:0.95rem;">${sum.newlyUnlocked.map(esc).join(' · ')}</span>
          </div>
        ` : ''}

        ${sum.nextReward ? `
          <div class="next-unlock-card" style="text-align:left;margin:10px 0 14px;">
            <div>🎯 <strong>Tu próximo premio:</strong> ${esc(sum.nextReward.kind)} <em>${esc(sum.nextReward.label)}</em></div>
            <div style="margin-top:4px;opacity:0.92;">
              ${sum.nextReward.type === 'first'
                ? 'Completa un cuestionario para desbloquear tu primer premio inmediato.'
                : ('¡Te faltan solo <strong>' + sum.nextReward.missingPts + ' puntos extra</strong> para desbloquearlo! (Meta: ' + sum.nextReward.target + ' pts)')}
            </div>
            ${sum.nextReward.type === 'points' ? `
              <div class="game-progress-track" style="height:8px;margin:8px 0 0;">
                <div class="game-progress-fill" style="width:${sum.nextReward.progressPct}%"></div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <div class="summary-score-big">${sum.puntaje} <span style="font-size:1.3rem;opacity:0.75;">/ ${sum.puntajeMaxPosible} pts</span></div>
        <p style="margin:0 0 12px;font-size:0.88rem;">
          Logro: <strong>${sum.porcentajeLogro}%</strong> · Mejor puntaje histórico: <strong>${sum.mejorPuntaje} pts</strong> · ${esc(sum.etiquetaIntento)}
        </p>

        <div class="summary-stats-grid">
          <div class="summary-stat">
            <div style="font-size:0.78rem;opacity:0.78;">Aciertos</div>
            <div style="font-size:1.35rem;font-weight:800;color:#22C55E;">${sum.aciertos}</div>
          </div>
          <div class="summary-stat">
            <div style="font-size:0.78rem;opacity:0.78;">Errores</div>
            <div style="font-size:1.35rem;font-weight:800;color:#EF4444;">${sum.errores}</div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <button id="btnRetryEval" type="button" class="btn btn-accent btn-block btn-lg">Volver a intentar</button>
          <button id="btnSummaryCustomize" type="button" class="btn btn-success btn-block">Ver mis Avatares y Skins desbloqueados</button>
          <button id="btnBackToLobby" type="button" class="btn btn-outline btn-block">Volver a mis desafíos</button>
        </div>
      </section>
    `;

    document.getElementById('btnRetryEval').addEventListener('click', function () {
      startEvaluation(sum.evalId);
    });
    document.getElementById('btnSummaryCustomize').addEventListener('click', renderCustomize);
    document.getElementById('btnBackToLobby').addEventListener('click', loadStudentData);
  }

  function shuffleArray_(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  return {
    mount: mount
  };
})();
