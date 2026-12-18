/**
 * STUDENT.JS — Vista Estudiante (móvil vertical / PWA)
 * - Lenguaje motivador estilo videojuego + Skin Inclusiva (neurodivergencia)
 * - 0 llamadas a Gemini (consume únicamente JSON aprobado en EVALUACIONES)
 * - Barajado visual en cada intento, evaluación estricta por opt_id inmutable
 * - Soporta los 5 tipos de ítems + retroalimentación obligatoria + guardado INCOMPLETA/COMPLETADA
 */
window.StudentModule = (function () {
  const SKIN_KEY = 'efg_skin_inclusive';
  const HIDE_STRESS_KEY = 'efg_hide_stressors';

  let state = {
    session: null,
    skinInclusive: localStorage.getItem(SKIN_KEY) === '1',
    hideStressors: localStorage.getItem(HIDE_STRESS_KEY) === '1',
    selectedSubject: 'TODAS',
    evaluations: [],
    view: 'lobby', // 'lobby' | 'play' | 'summary'
    game: null,
    lastSummary: null
  };

  function mount(session) {
    state.session = session;
    state.view = 'lobby';
    state.game = null;
    state.lastSummary = null;
    renderShell();
    loadEvaluations();
  }

  function toggleInclusiveSkin() {
    state.skinInclusive = !state.skinInclusive;
    localStorage.setItem(SKIN_KEY, state.skinInclusive ? '1' : '0');
    if (state.skinInclusive) {
      state.hideStressors = true;
      localStorage.setItem(HIDE_STRESS_KEY, '1');
    } else {
      state.hideStressors = false;
      localStorage.setItem(HIDE_STRESS_KEY, '0');
    }
    applySkinClasses();
    updateTopBarButtons();
  }

  function toggleHideStressors() {
    state.hideStressors = !state.hideStressors;
    localStorage.setItem(HIDE_STRESS_KEY, state.hideStressors ? '1' : '0');
    applySkinClasses();
    updateTopBarButtons();
  }

  function applySkinClasses() {
    const app = document.getElementById('studentApp');
    if (!app) return;
    app.classList.toggle('skin-inclusive', state.skinInclusive);
    app.classList.toggle('hide-stressors', state.hideStressors);
  }

  function updateTopBarButtons() {
    const btnSkin = document.getElementById('btnInclusiveSkin');
    if (btnSkin) {
      btnSkin.setAttribute('aria-pressed', state.skinInclusive ? 'true' : 'false');
      btnSkin.textContent = state.skinInclusive ? 'Skin Inclusiva: ON' : 'Skin Inclusiva';
    }
    const btnStress = document.getElementById('btnToggleStressors');
    if (btnStress) {
      btnStress.classList.toggle('hidden', !state.skinInclusive);
      btnStress.textContent = state.hideStressors ? 'Rachas ocultas' : 'Mostrar rachas';
    }
  }

  function playTone(isCorrect) {
    if (state.skinInclusive) return; // Silencio total en Skin Inclusiva
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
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

  function renderShell() {
    const root = document.getElementById('appRoot');
    const s = state.session;
    const esc = window.API.escapeHtml;

    root.innerHTML = `
      <div id="studentApp" class="student-app ${state.skinInclusive ? 'skin-inclusive' : ''} ${state.hideStressors ? 'hide-stressors' : ''}">
        <div class="student-shell">
          <header class="student-topbar">
            <div class="student-user-meta">
              <span class="student-user-name">${esc(s.nombre)}</span>
              <span class="student-user-course">${esc(s.curso || 'Sin curso')}</span>
            </div>
            <div class="student-top-actions">
              <button id="btnInclusiveSkin" type="button" class="inclusive-toggle" aria-pressed="${state.skinInclusive ? 'true' : 'false'}">
                ${state.skinInclusive ? 'Skin Inclusiva: ON' : 'Skin Inclusiva'}
              </button>
              <button id="btnToggleStressors" type="button" class="inclusive-toggle ${state.skinInclusive ? '' : 'hidden'}">
                ${state.hideStressors ? 'Rachas ocultas' : 'Mostrar rachas'}
              </button>
              <button id="btnStudentLogout" type="button" class="btn btn-outline btn-sm">Salir</button>
            </div>
          </header>

          <main id="studentMain"></main>
        </div>
      </div>
    `;

    document.getElementById('btnInclusiveSkin').addEventListener('click', toggleInclusiveSkin);
    document.getElementById('btnToggleStressors').addEventListener('click', toggleHideStressors);
    document.getElementById('btnStudentLogout').addEventListener('click', function () {
      window.AuthModule.logout();
    });
  }

  async function loadEvaluations() {
    try {
      const data = await window.API.post('list_student_evaluations', {
        correoEstudiante: state.session.correo,
        curso: state.session.curso
      }, { loadingText: 'Cargando tus desafíos disponibles...' });
      state.evaluations = data.evaluaciones || [];
      renderLobby();
    } catch (err) {
      window.API.toast(err.message, 'error');
      renderLobby();
    }
  }

  function renderLobby() {
    state.view = 'lobby';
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
      <div style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <h2 style="margin:0;font-size:1.25rem;">Tus desafíos activos</h2>
          <p style="margin:2px 0 0;font-size:0.84rem;opacity:0.82;">Aprende jugando y supera tu mejor puntaje.</p>
        </div>
        <button id="btnRefreshStudent" type="button" class="btn btn-outline btn-sm">Actualizar</button>
      </div>

      <div class="chip-filter-bar">
        ${subjects.map(function (asig) {
          return `<button type="button" class="chip-filter ${state.selectedSubject === asig ? 'active' : ''}" data-asig="${esc(asig)}">${esc(asig)}</button>`;
        }).join('')}
      </div>

      ${filtered.length === 0 ? `
        <div class="student-lobby-card" style="text-align:center;padding:28px 18px;">
          <h3 style="margin-bottom:6px;">Aún no hay evaluaciones publicadas</h3>
          <p style="font-size:0.9rem;opacity:0.82;margin:0;">Cuando tus docentes publiquen una guía para <strong>${esc(state.session.curso)}</strong>, aparecerá aquí automáticamente.</p>
        </div>
      ` : filtered.map(function (ev) {
        const p = ev.progreso || { intentos: 0, mejor_puntaje: 0, ultimo_estado: 'PENDIENTE' };
        const statusBadge = p.ultimo_estado === 'COMPLETADA'
          ? '<span class="badge badge-success">Completada</span>'
          : (p.ultimo_estado === 'INCOMPLETA'
            ? '<span class="badge badge-warning">Incompleta</span>'
            : '<span class="badge badge-info">Nueva</span>');

        return `
          <article class="student-lobby-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span class="badge badge-neutral">${esc(ev.asignatura)}</span>
              ${statusBadge}
            </div>
            <h3>${esc(ev.titulo)}</h3>
            <div class="student-meta-row">
              <span>${ev.total_preguntas} ítems</span>
              <span>+${ev.puntos_acierto} / -${ev.penalizacion_error} pts</span>
              <span>Intentos: <strong>${p.intentos}</strong></span>
              <span>Mejor puntaje: <strong>${p.mejor_puntaje} pts</strong></span>
            </div>
            <button type="button" class="btn btn-accent btn-block btn-play-eval" data-eval-id="${esc(ev.eval_id)}">
              ${p.intentos > 0 ? 'Volver a intentar' : 'Comenzar desafío'}
            </button>
          </article>
        `;
      }).join('')}
    `;

    document.getElementById('btnRefreshStudent').addEventListener('click', loadEvaluations);
    main.querySelectorAll('.chip-filter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.selectedSubject = btn.getAttribute('data-asig');
        renderLobby();
      });
    });
    main.querySelectorAll('.btn-play-eval').forEach(function (btn) {
      btn.addEventListener('click', function () {
        startEvaluation(btn.getAttribute('data-eval-id'));
      });
    });
  }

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

      // Preparar orden visual barajado por pregunta (sin alterar opt_id)
      const prepared = preguntas.map(function (q) {
        return {
          raw: q,
          shuffledOptions: shuffleArray_(q.opciones || []),
          shuffledDefs: shuffleArray_((q.pares || []).map(function (p) {
            return { opt_id: p.opt_id, definicion: p.definicion };
          }))
        };
      });

      state.view = 'play';
      state.game = {
        evalId: data.eval_id,
        version: data.version,
        titulo: data.titulo,
        asignatura: data.asignatura,
        curso: data.curso,
        puntosAcierto: Number(data.puntos_acierto) || 10,
        penalizacionError: Number(data.penalizacion_error) || 2,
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
        matchPairs: {}, // concepto_opt_id -> definicion_opt_id
        respuestasRegistradas: []
      };

      initCurrentQuestionState();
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
          <span class="hud-value">${g.streak}</span>
        </div>
        <div class="hud-pill progress-pill">
          <span class="hud-label">Pregunta</span>
          <span class="hud-value">${g.index + 1}/${total}</span>
        </div>
      </div>

      <div class="game-progress-track">
        <div class="game-progress-fill" style="width:${pct}%"></div>
      </div>

      <section class="question-card">
        <span class="question-type-badge">${esc(typeLabel)}</span>
        ${q.tipo === 'completar' ? renderCompletarStemHtml_(q, g) : `<h3 class="question-stem">${esc(q.enunciado)}</h3>`}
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
              ${g.index + 1 < total ? 'Siguiente pregunta' : 'Ver resultado final'}
            </button>
          `}
        </div>
      </section>
    `;

    bindPlayEvents();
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
            return `<button type="button" class="chip-token ${isUsed ? 'used' : ''}" data-chip-id="${esc(opt.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>${esc(opt.texto)}</button>`;
          }).join('')}
        </div>
      `;
    }

    if (q.tipo === 'relacionar') {
      const pairNumbers = {};
      let counter = 1;
      (q.pares || []).forEach(function (p) {
        if (g.matchPairs[p.opt_id]) {
          pairNumbers[p.opt_id] = counter++;
        }
      });

      return `
        <div class="match-grid">
          <div>
            <div class="match-section-label">1. Conceptos</div>
            ${(q.pares || []).map(function (p) {
              const isActive = g.matchActiveConceptId === p.opt_id;
              const num = pairNumbers[p.opt_id];
              return `
                <button type="button" class="match-item ${isActive ? 'active' : ''} ${num ? 'paired' : ''}" data-concept-id="${esc(p.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>
                  <span>${esc(p.concepto)}</span>
                  ${num ? `<span class="match-badge">${num}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
          <div>
            <div class="match-section-label">2. Definiciones</div>
            ${item.shuffledDefs.map(function (d) {
              let linkedNum = null;
              Object.keys(g.matchPairs).forEach(function (cId) {
                if (g.matchPairs[cId] === d.opt_id) {
                  linkedNum = pairNumbers[cId];
                }
              });
              return `
                <button type="button" class="match-item ${linkedNum ? 'paired' : ''}" data-def-id="${esc(d.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>
                  <span>${esc(d.definicion)}</span>
                  ${linkedNum ? `<span class="match-badge">${linkedNum}</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    // multiacierto, verdadero_falso, termino_excluido
    return `
      <div class="option-list">
        ${item.shuffledOptions.map(function (opt) {
          const isSelected = g.selectedOptIds.indexOf(opt.opt_id) !== -1;
          let stateClass = isSelected ? 'selected' : '';
          if (g.answeredCurrent) {
            if (opt.es_correcta) stateClass = 'correct';
            else if (isSelected && !opt.es_correcta) stateClass = 'wrong';
          }
          return `
            <button type="button" class="option-btn ${stateClass}" data-opt-id="${esc(opt.opt_id)}" ${g.answeredCurrent ? 'disabled' : ''}>
              <span class="option-check">${isSelected ? '✓' : ''}</span>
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
            // Liberar si otra pareja usaba esta definición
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

    playTone(isCorrect);
    renderPlay();
  }

  async function finishAttempt(estado) {
    const g = state.game;
    try {
      const res = await window.API.post('submit_attempt', {
        correoEstudiante: state.session.correo,
        nombreEstudiante: state.session.nombre,
        curso: state.session.curso,
        eval_id: g.evalId,
        estado: estado,
        respuestas: g.respuestasRegistradas
      }, { loadingText: 'Guardando tu resultado...' });

      state.lastSummary = {
        titulo: g.titulo,
        asignatura: g.asignatura,
        evalId: g.evalId,
        estado: res.estado,
        etiquetaIntento: res.etiqueta_intento,
        puntaje: res.puntaje,
        mejorPuntaje: res.mejor_puntaje,
        aciertos: res.aciertos,
        errores: res.errores,
        totalPreguntas: g.questions.length
      };
      renderSummary();
    } catch (err) {
      window.API.toast(err.message, 'error');
    }
  }

  function renderSummary() {
    state.view = 'summary';
    const main = document.getElementById('studentMain');
    const sum = state.lastSummary;
    const esc = window.API.escapeHtml;

    main.innerHTML = `
      <section class="summary-card">
        <span class="badge ${sum.estado === 'COMPLETADA' ? 'badge-success' : 'badge-warning'}">
          ${sum.estado === 'COMPLETADA' ? 'Evaluación Completada' : 'Guardada como Incompleta'}
        </span>
        <h2 style="margin:12px 0 4px;">${esc(sum.titulo)}</h2>
        <p style="margin:0;opacity:0.8;font-size:0.88rem;">${esc(sum.asignatura)} · Registro: <strong>${esc(sum.etiquetaIntento)}</strong></p>

        <div class="summary-score-big">${sum.puntaje} pts</div>
        <p style="margin:0 0 12px;font-size:0.9rem;">Mejor puntaje histórico: <strong>${sum.mejorPuntaje} pts</strong></p>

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
          <button id="btnRetryEval" type="button" class="btn btn-accent btn-block btn-lg">Volver a intentar para superar tu puntaje</button>
          <button id="btnBackToLobby" type="button" class="btn btn-outline btn-block">Volver a mis desafíos</button>
        </div>
      </section>
    `;

    document.getElementById('btnRetryEval').addEventListener('click', function () {
      startEvaluation(sum.evalId);
    });
    document.getElementById('btnBackToLobby').addEventListener('click', loadEvaluations);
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
