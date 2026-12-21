/**
 * TEACHER.JS — Vista Docente (Escritorio, lenguaje 100% pedagógico formal)
 * - Onboarding multi-asignatura y multi-curso con asignatura principal
 * - Botón de Ayuda (?) paso a paso + leyendas contextuales
 * - Asistente de 3 pasos ("Subir Contenido") con 1 llamada a Gemini
 * - Revisión visual por tarjetas, edición local (0 Gemini), alerta "Revisar feedback"
 * - Panel de Monitoreo por curso/asignatura + Informe individual imprimible (@media print)
 */
window.TeacherModule = (function () {
  let state = {
    session: null,
    perfil: null,
    activeTab: 'wizard', // 'wizard' | 'list' | 'monitoring' | 'profile'
    wizardStep: 1, // 1 | 2 | 3
    sourceType: 'upload', // 'upload' | 'drive' | 'text'
    extractedText: '',
    extractStats: null,
    uploadedPdfBase64: '',
    uploadedPdfName: '',
    draft: null, // { eval_id, version, estado, curso, asignatura, titulo, puntos_acierto, penalizacion_error, mazo, validacion }
    editingQId: null,
    evaluations: [],
    listFilter: 'ACTIVES', // 'ACTIVES' | 'ARCHIVED'
    monitoringData: null,
    monitoringFilters: { curso: '', asignatura: '', eval_id: '' }
  };

  function mount(session) {
    state.session = session;
    state.perfil = session.perfilDocente || null;

    if (!state.perfil || !state.perfil.asignaturas || !state.perfil.cursos) {
      state.activeTab = 'profile';
    } else {
      state.activeTab = 'wizard';
      state.monitoringFilters.curso = state.perfil.cursos[0] || '';
      state.monitoringFilters.asignatura = state.perfil.asignatura_principal || state.perfil.asignaturas[0] || '';
    }

    renderShell();
    renderActiveTab();
  }

  function renderShell() {
    const root = document.getElementById('appRoot');
    const esc = window.API.escapeHtml;
    const nombre = (state.perfil && state.perfil.nombre) || state.session.nombre || state.session.correo;
    const isOnboarded = Boolean(state.perfil && state.perfil.asignaturas && state.perfil.asignaturas.length);

    root.innerHTML = `
      <div class="teacher-app">
        <header class="teacher-header">
          <div class="teacher-header-brand">
            <img src="./icons/icon.svg" alt="Insignia" style="width:38px;height:38px;" />
            <div>
              <h1>Panel Docente — Evaluación Formativa</h1>
              <span>${esc(window.APP_CONFIG.INSTITUTION_NAME)} · ${esc(nombre)}</span>
            </div>
          </div>
          <div class="teacher-header-actions">
            <button id="btnTeacherHelp" type="button" class="btn-help-circle" title="Ayuda paso a paso" aria-label="Abrir guía de ayuda docente">?</button>
            ${isOnboarded ? '<button id="btnTeacherProfileTop" type="button" class="btn btn-outline btn-sm">Mi Perfil</button>' : ''}
            <button id="btnTeacherLogout" type="button" class="btn btn-outline btn-sm">Cerrar sesión</button>
          </div>
        </header>

        <div class="teacher-container">
          ${isOnboarded ? `
            <nav class="teacher-nav" role="tablist">
              <button type="button" class="teacher-nav-btn ${state.activeTab === 'wizard' ? 'active' : ''}" data-tab="wizard">📤 Subir Contenido</button>
              <button type="button" class="teacher-nav-btn ${state.activeTab === 'list' ? 'active' : ''}" data-tab="list">📋 Mis Evaluaciones</button>
              <button type="button" class="teacher-nav-btn ${state.activeTab === 'monitoring' ? 'active' : ''}" data-tab="monitoring">📊 Panel de Monitoreo</button>
            </nav>
          ` : ''}

          <main id="teacherMain"></main>
        </div>
      </div>
    `;

    document.getElementById('btnTeacherHelp').addEventListener('click', openHelpModal);
    document.getElementById('btnTeacherLogout').addEventListener('click', function () {
      window.AuthModule.logout();
    });

    const profileBtn = document.getElementById('btnTeacherProfileTop');
    if (profileBtn) {
      profileBtn.addEventListener('click', function () {
        state.activeTab = 'profile';
        renderShell();
        renderActiveTab();
      });
    }

    document.querySelectorAll('.teacher-nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activeTab = btn.getAttribute('data-tab');
        renderShell();
        renderActiveTab();
      });
    });
  }

  function openHelpModal() {
    window.API.openModal('Guía rápida para docentes (paso a paso)', `
      <p style="margin-top:0;color:#475569;">Esta plataforma le permite transformar cualquier guía de estudio en una evaluación formativa interactiva con retroalimentación inmediata para sus estudiantes.</p>

      <div class="help-step">
        <span class="help-step-num">1</span>
        <div>
          <strong>Subir guía de estudio</strong>
          <p style="margin:4px 0 0;font-size:0.9rem;">En la pestaña <em>Subir Contenido</em>, seleccione un archivo PDF, Word (.docx) o TXT desde su computador, indique un archivo de Google Drive o pegue el texto directamente.</p>
        </div>
      </div>

      <div class="help-step">
        <span class="help-step-num">2</span>
        <div>
          <strong>Configurar la evaluación formativa</strong>
          <p style="margin:4px 0 0;font-size:0.9rem;">Elija el curso, la asignatura, la cantidad de ítems, los tipos de pregunta deseados y el puntaje por acierto/error. Luego presione <em>Generar borrador</em>.</p>
        </div>
      </div>

      <div class="help-step">
        <span class="help-step-num">3</span>
        <div>
          <strong>Revisar tarjetas y publicar al curso</strong>
          <p style="margin:4px 0 0;font-size:0.9rem;">Revise cada ítem en formato legible. Puede editar textos o respuestas correctas sin volver a usar la IA, regenerar una pregunta puntual o eliminar ítems. Cuando esté conforme, presione <em>Publicar al curso</em>.</p>
        </div>
      </div>

      <div class="help-step">
        <span class="help-step-num">4</span>
        <div>
          <strong>Monitorear progreso e imprimir informes</strong>
          <p style="margin:4px 0 0;font-size:0.9rem;">En <em>Panel de Monitoreo</em> consulte qué estudiantes ingresaron, cuántas evaluaciones completaron, sus intentos, puntajes y áreas por reforzar. Use el botón <em>Imprimir informe individual</em> para entrevistas con apoderados o reuniones de UTP.</p>
        </div>
      </div>
    `);
  }

  function renderActiveTab() {
    if (state.activeTab === 'profile') {
      renderOnboardingProfile();
    } else if (state.activeTab === 'wizard') {
      renderWizard();
    } else if (state.activeTab === 'list') {
      loadAndRenderEvaluationsList();
    } else if (state.activeTab === 'monitoring') {
      renderMonitoringShell();
    }
  }

  /* ==========================================================================
   * ONBOARDING / PERFIL DOCENTE (Multi-asignatura y Multi-curso)
   * ========================================================================== */

  function renderOnboardingProfile() {
    const main = document.getElementById('teacherMain');
    const esc = window.API.escapeHtml;
    const p = state.perfil || {
      nombre: state.session.nombre || '',
      asignaturas: [],
      cursos: [],
      asignatura_principal: ''
    };

    main.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;color:var(--brand-primary);">Configuración inicial del perfil docente</h2>
        <p style="color:var(--text-muted);margin-top:-6px;">Seleccione las asignaturas y cursos en los que imparte clases. Esta configuración quedará guardada automáticamente para sus próximos ingresos.</p>

        <form id="teacherProfileForm">
          <div class="form-group">
            <label class="form-label" for="profNombre">Nombre completo del docente</label>
            <input id="profNombre" type="text" class="form-control" value="${esc(p.nombre)}" required />
          </div>

          <div class="form-group">
            <label class="form-label">Asignaturas que imparte (selección múltiple)</label>
            <span class="form-hint">Marque una o más asignaturas según su carga horaria.</span>
            <div class="checkbox-grid" id="profAsignaturasGrid">
              ${window.APP_CONFIG.CATALOGO_ASIGNATURAS.map(function (a) {
                const checked = (p.asignaturas || []).indexOf(a) !== -1;
                return `
                  <label class="checkbox-pill">
                    <input type="checkbox" name="asignaturas" value="${esc(a)}" ${checked ? 'checked' : ''} />
                    <span>${esc(a)}</span>
                  </label>
                `;
              }).join('')}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="profAsignaturaPrincipal">Asignatura principal por defecto</label>
            <select id="profAsignaturaPrincipal" class="form-select"></select>
            <span class="form-hint">Se preseleccionará automáticamente cada vez que cree una nueva evaluación formativa.</span>
          </div>

          <div class="form-group">
            <label class="form-label">Cursos a cargo (selección múltiple)</label>
            <span class="form-hint">Puede seleccionar cursos de Educación Básica y/o Educación Media.</span>
            <div class="checkbox-grid">
              ${window.APP_CONFIG.CATALOGO_CURSOS.map(function (c) {
                const checked = (p.cursos || []).indexOf(c) !== -1;
                return `
                  <label class="checkbox-pill">
                    <input type="checkbox" name="cursos" value="${esc(c)}" ${checked ? 'checked' : ''} />
                    <span>${esc(c)}</span>
                  </label>
                `;
              }).join('')}
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;">
            <button type="submit" class="btn btn-primary btn-lg">Guardar perfil docente</button>
          </div>
        </form>
      </div>
    `;

    function refreshPrincipalOptions() {
      const selected = Array.from(document.querySelectorAll('input[name="asignaturas"]:checked')).map(function (el) { return el.value; });
      const selEl = document.getElementById('profAsignaturaPrincipal');
      const currentVal = selEl.value || p.asignatura_principal;
      if (selected.length === 0) {
        selEl.innerHTML = '<option value="">Seleccione primero al menos una asignatura</option>';
        return;
      }
      selEl.innerHTML = selected.map(function (a) {
        return `<option value="${esc(a)}" ${a === currentVal ? 'selected' : ''}>${esc(a)}</option>`;
      }).join('');
    }

    refreshPrincipalOptions();
    document.querySelectorAll('input[name="asignaturas"]').forEach(function (chk) {
      chk.addEventListener('change', refreshPrincipalOptions);
    });

    document.getElementById('teacherProfileForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const nombre = document.getElementById('profNombre').value.trim();
      const asignaturas = Array.from(document.querySelectorAll('input[name="asignaturas"]:checked')).map(function (el) { return el.value; });
      const cursos = Array.from(document.querySelectorAll('input[name="cursos"]:checked')).map(function (el) { return el.value; });
      const asignaturaPrincipal = document.getElementById('profAsignaturaPrincipal').value;

      if (asignaturas.length === 0 || cursos.length === 0) {
        window.API.toast('Debe seleccionar al menos una asignatura y un curso.', 'warning');
        return;
      }

      try {
        const saved = await window.API.post('docente_save_profile', {
          correo: state.session.correo,
          nombre: nombre,
          asignaturas: asignaturas,
          cursos: cursos,
          asignatura_principal: asignaturaPrincipal
        }, { loadingText: 'Guardando perfil docente...' });

        state.perfil = saved;
        state.session.perfilDocente = saved;
        state.session.nombre = saved.nombre;
        state.session.docenteRegistrado = true;
        window.AuthModule.saveSession(state.session);

        state.monitoringFilters.curso = saved.cursos[0] || '';
        state.monitoringFilters.asignatura = saved.asignatura_principal || saved.asignaturas[0] || '';
        state.activeTab = 'wizard';
        window.API.toast('Perfil docente guardado correctamente.', 'success');
        renderShell();
        renderActiveTab();
      } catch (err) {
        window.API.toast(err.message, 'error');
      }
    });
  }

  /* ==========================================================================
   * ASISTENTE DE 3 PASOS: SUBIR CONTENIDO
   * ========================================================================== */

  function renderWizard() {
    const main = document.getElementById('teacherMain');
    const step = state.wizardStep;

    main.innerHTML = `
      <div class="wizard-steps">
        <div class="wizard-step ${step === 1 ? 'active' : (step > 1 ? 'done' : '')}">
          <span class="wizard-step-num">1</span>
          <div><strong>Subir guía</strong><div style="font-size:0.78rem;">PDF, DOCX, Drive o texto</div></div>
        </div>
        <div class="wizard-step ${step === 2 ? 'active' : (step > 2 ? 'done' : '')}">
          <span class="wizard-step-num">2</span>
          <div><strong>Configurar evaluación</strong><div style="font-size:0.78rem;">Curso, tipos de ítem y puntaje</div></div>
        </div>
        <div class="wizard-step ${step === 3 ? 'active' : ''}">
          <span class="wizard-step-num">3</span>
          <div><strong>Revisar y publicar</strong><div style="font-size:0.78rem;">Edición local y publicación</div></div>
        </div>
      </div>

      <div id="wizardStepBody"></div>
    `;

    if (step === 1) renderWizardStep1();
    else if (step === 2) renderWizardStep2();
    else renderWizardStep3();
  }

  function renderWizardStep1() {
    const body = document.getElementById('wizardStepBody');
    const esc = window.API.escapeHtml;

    body.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;color:var(--brand-primary);">Paso 1: Entregar guía de estudio</h2>
        <p style="color:var(--text-muted);margin-top:-6px;">El contenido de esta guía será la única fuente utilizada para redactar los ítems y la retroalimentación pedagógica.</p>

        <div class="source-tabs">
          <button type="button" class="source-tab ${state.sourceType === 'upload' ? 'active' : ''}" data-src="upload">Subir archivo (PDF / DOCX / TXT)</button>
          <button type="button" class="source-tab ${state.sourceType === 'drive' ? 'active' : ''}" data-src="drive">Archivo de Google Drive</button>
          <button type="button" class="source-tab ${state.sourceType === 'text' ? 'active' : ''}" data-src="text">Pegar texto de la guía</button>
        </div>

        <div id="sourceInputPanel">
          ${state.sourceType === 'upload' ? `
            <div class="form-group">
              <label class="form-label" for="guideFileInput">Seleccione el archivo de su computador</label>
              <input id="guideFileInput" type="file" accept=".pdf,.docx,.doc,.txt" class="form-control" />
              <span class="form-hint">Los archivos PDF y Word se convierten temporalmente en Drive para extraer texto limpio y luego el temporal se elimina automáticamente.</span>
            </div>
            <button id="btnExtractUpload" type="button" class="btn btn-primary">Extraer texto del archivo</button>
          ` : state.sourceType === 'drive' ? `
            <div class="form-group">
              <label class="form-label" for="guideDriveInput">Enlace o ID del archivo en Google Drive</label>
              <input id="guideDriveInput" type="text" class="form-control" placeholder="https://drive.google.com/file/d/... o ID del archivo" />
              <span class="form-hint">Compatible con Google Docs, PDF, Word (.docx) o TXT compartidos con la cuenta administradora.</span>
            </div>
            <button id="btnExtractDrive" type="button" class="btn btn-primary">Extraer texto desde Drive</button>
          ` : `
            <div class="form-group">
              <label class="form-label" for="guidePasteText">Contenido textual de la guía</label>
              <textarea id="guidePasteText" class="form-textarea" style="min-height:200px;" placeholder="Pegue aquí el texto completo de la guía o apuntes de clase...">${esc(state.extractedText)}</textarea>
              <span class="form-hint">Mínimo 40 caracteres. Se recomienda incluir definiciones, ejemplos y conceptos clave.</span>
            </div>
            <button id="btnUsePastedText" type="button" class="btn btn-primary">Validar texto y continuar</button>
          `}
        </div>

        ${(state.extractedText || state.uploadedPdfBase64) ? `
          <div style="margin-top:22px;padding-top:16px;border-top:1px solid var(--border);">
            ${state.uploadedPdfBase64 ? `
              <div class="alert alert-success" style="margin-bottom:12px;">
                <strong>📄 PDF multimodal cargado (${esc(state.uploadedPdfName)}):</strong>
                Gemini leerá visualmente todas las páginas, fórmulas matemáticas y figuras geométricas de este PDF. Además podrá recortar cualquier dibujo exacto en el Paso 3.
              </div>
            ` : ''}
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
              <strong>Texto complementario extraído ${state.uploadedPdfBase64 ? '(opcional)' : 'listo para generar'}</strong>
              ${state.extractStats ? `<span class="badge badge-success">${state.extractStats.wordCount} palabras · ${state.extractStats.charCount} caracteres</span>` : ''}
            </div>
            <textarea id="extractedPreview" class="form-textarea" style="min-height:120px;" placeholder="Si su PDF contiene solo figuras o ecuaciones escaneadas, puede continuar directamente sin texto aquí.">${esc(state.extractedText)}</textarea>
            <div style="display:flex;justify-content:flex-end;margin-top:12px;">
              <button id="btnGoStep2" type="button" class="btn btn-accent btn-lg">Continuar al Paso 2 →</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    body.querySelectorAll('.source-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.sourceType = btn.getAttribute('data-src');
        renderWizardStep1();
      });
    });

    const btnUpload = document.getElementById('btnExtractUpload');
    if (btnUpload) {
      btnUpload.addEventListener('click', function () {
        const fileInput = document.getElementById('guideFileInput');
        const file = fileInput && fileInput.files && fileInput.files[0];
        if (!file) {
          window.API.toast('Seleccione un archivo PDF, DOCX o TXT.', 'warning');
          return;
        }
        const reader = new FileReader();
        reader.onload = async function () {
          const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
          if (isPdf && file.size <= 6 * 1024 * 1024) {
            state.uploadedPdfBase64 = reader.result;
            state.uploadedPdfName = file.name;
          } else {
            state.uploadedPdfBase64 = '';
            state.uploadedPdfName = '';
          }

          try {
            const res = await window.API.post('extract_guide_text', {
              sourceType: 'upload',
              correoDocente: state.session.correo,
              fileName: file.name,
              mimeType: file.type,
              fileBase64: reader.result
            }, { loadingText: isPdf ? 'Preparando PDF multimodal y texto de apoyo...' : 'Extrayendo texto limpio del documento...' });
            state.extractedText = res.text;
            state.extractStats = res;
            window.API.toast(isPdf ? 'PDF cargado con lectura visual directa + texto.' : 'Texto extraído correctamente.', 'success');
            renderWizardStep1();
          } catch (err) {
            if (state.uploadedPdfBase64) {
              // PDF con imágenes/ecuaciones escaneadas: continuar igualmente en modo multimodal
              state.extractedText = '';
              state.extractStats = null;
              window.API.toast('PDF cargado en modo visual directo (Gemini leerá sus fórmulas y figuras).', 'success');
              renderWizardStep1();
            } else {
              window.API.toast(err.message, 'error');
            }
          }
        };
        reader.readAsDataURL(file);
      });
    }

    const btnDrive = document.getElementById('btnExtractDrive');
    if (btnDrive) {
      btnDrive.addEventListener('click', async function () {
        const val = (document.getElementById('guideDriveInput').value || '').trim();
        if (!val) {
          window.API.toast('Ingrese un enlace o ID de Google Drive.', 'warning');
          return;
        }
        try {
          const res = await window.API.post('extract_guide_text', {
            sourceType: 'drive',
            correoDocente: state.session.correo,
            driveUrl: val
          }, { loadingText: 'Leyendo documento desde Google Drive...' });
          state.extractedText = res.text;
          state.extractStats = res;
          window.API.toast('Texto extraído desde Google Drive.', 'success');
          renderWizardStep1();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    }

    const btnPaste = document.getElementById('btnUsePastedText');
    if (btnPaste) {
      btnPaste.addEventListener('click', function () {
        const text = (document.getElementById('guidePasteText').value || '').trim();
        if (text.length < 40) {
          window.API.toast('El texto debe tener al menos 40 caracteres.', 'warning');
          return;
        }
        state.extractedText = text;
        state.extractStats = {
          charCount: text.length,
          wordCount: text.split(/\s+/).filter(Boolean).length
        };
        state.wizardStep = 2;
        renderWizard();
      });
    }

    const btnGo2 = document.getElementById('btnGoStep2');
    if (btnGo2) {
      btnGo2.addEventListener('click', function () {
        const preview = document.getElementById('extractedPreview');
        if (preview) state.extractedText = preview.value.trim();
        if (!state.uploadedPdfBase64 && state.extractedText.length < 40) {
          window.API.toast('El texto debe tener al menos 40 caracteres (o suba un archivo PDF).', 'warning');
          return;
        }
        state.wizardStep = 2;
        renderWizard();
      });
    }
  }

  function renderWizardStep2() {
    const body = document.getElementById('wizardStepBody');
    const esc = window.API.escapeHtml;
    const cursos = state.perfil.cursos || [];
    const asignaturas = state.perfil.asignaturas || [];
    const defaultAsig = state.perfil.asignatura_principal || asignaturas[0] || '';

    body.innerHTML = `
      <div class="card">
        <h2 style="margin-top:0;color:var(--brand-primary);">Paso 2: Configurar evaluación formativa</h2>
        <p style="color:var(--text-muted);margin-top:-6px;">Todos los ítems y sus retroalimentaciones se generarán en una sola llamada estructurada a Gemini.</p>

        <form id="evalConfigForm">
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label" for="cfgCurso">Curso</label>
              <select id="cfgCurso" class="form-select" required>
                ${cursos.map(function (c) { return `<option value="${esc(c)}">${esc(c)}</option>`; }).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfgAsignatura">Asignatura</label>
              <select id="cfgAsignatura" class="form-select" required>
                ${asignaturas.map(function (a) {
                  return `<option value="${esc(a)}" ${a === defaultAsig ? 'selected' : ''}>${esc(a)}</option>`;
                }).join('')}
              </select>
              <span class="form-hint">Preseleccionada según su asignatura principal.</span>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="cfgTitulo">Título de la evaluación formativa</label>
            <input id="cfgTitulo" type="text" class="form-control" placeholder="Ej: Guía N°3 — La Célula y sus Organelos" required />
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label" for="cfgCantidad">Cantidad de ítems</label>
              <input id="cfgCantidad" type="number" min="1" max="25" value="8" class="form-control" required />
              <span class="form-hint">Recomendado: entre 6 y 12 ítems.</span>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfgPuntosAcierto">Puntaje por acierto (+)</label>
              <input id="cfgPuntosAcierto" type="number" min="1" max="1000" value="10" class="form-control" required />
              <span class="form-hint">Puntos que suma cada respuesta correcta.</span>
            </div>

            <div class="form-group">
              <label class="form-label" for="cfgPenalizacion">Descuento por error (-)</label>
              <input id="cfgPenalizacion" type="number" min="0" max="500" value="2" class="form-control" required />
              <span class="form-hint">El puntaje mínimo siempre tiene piso en 0.</span>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Tipos de ítems a incluir</label>
            <div class="checkbox-grid">
              ${Object.keys(window.APP_CONFIG.ITEM_TYPE_LABELS).map(function (key) {
                const checked = (key === 'multiacierto' || key === 'verdadero_falso' || key === 'completar');
                return `
                  <label class="checkbox-pill">
                    <input type="checkbox" name="tiposItem" value="${esc(key)}" ${checked ? 'checked' : ''} />
                    <span>${esc(window.APP_CONFIG.ITEM_TYPE_LABELS[key])}</span>
                  </label>
                `;
              }).join('')}
            </div>
          </div>

          <div class="form-group" style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:14px;">
            <label style="display:flex;align-items:center;gap:10px;font-weight:700;cursor:pointer;">
              <input id="cfgOfreceDecimas" type="checkbox" />
              <span>Ofrecer décimas por logro máximo (100% del puntaje)</span>
            </label>
            <span class="form-hint">Si activa esta opción, los estudiantes que obtengan el 100% y la Medalla de Oro desbloquearán estas décimas y quedarán registradas en su Panel de Monitoreo.</span>
            <div id="cfgDecimasWrap" class="hidden" style="margin-top:12px;max-width:260px;">
              <label class="form-label" for="cfgValorDecimas">Valor en décimas al 100%</label>
              <input id="cfgValorDecimas" type="number" min="0.1" max="2.0" step="0.1" value="0.2" class="form-control" />
              <span class="form-hint">Ejemplo: 0.2, 0.3 o 0.5 décimas.</span>
            </div>
            <hr style="border:none;border-top:1px solid var(--border);margin:12px 0;" />
            <label style="display:flex;align-items:center;gap:10px;font-weight:700;cursor:pointer;">
              <input id="cfgApoyosVisuales" type="checkbox" ${isEarlyBasicCourse_(cursos[0]) ? 'checked' : ''} />
              <span>Incluir apoyos visuales (iconos en conceptos, relaciones y opciones)</span>
            </label>
            <span class="form-hint">Ideal para 1° a 6° Básico en todas las asignaturas (Lenguaje, Ciencias, Historia, Inglés, Matemática): asocia cada concepto con un icono visual o imagen.</span>
            <hr style="border:none;border-top:1px solid var(--border);margin:12px 0;" />
            <label style="display:flex;align-items:center;gap:10px;font-weight:700;cursor:pointer;">
              <input id="cfgModoMatematico" type="checkbox" ${isStemSubject_(defaultAsig) ? 'checked' : ''} />
              <span>Activar notación matemática (fracciones, raíces, potencias) y figuras geométricas visuales</span>
            </label>
            <span class="form-hint">Ideal para Matemática, Geometría, Física y Química (1° Básico a 4° Medio). Genera fórmulas reales y gráficos vectoriales SVG automáticamente.</span>
            <hr style="border:none;border-top:1px solid var(--border);margin:12px 0;" />
            <label style="display:flex;align-items:center;gap:10px;font-weight:700;cursor:pointer;">
              <input id="cfgModoConcentracion" type="checkbox" checked />
              <span>Activar modo concentración (cerrar y reiniciar a 0 si sale de la aplicación)</span>
            </label>
            <span class="form-hint">Si el estudiante cambia de pestaña o abre otra app (WhatsApp, navegador, IA), el cuestionario se cierra, vuelve a 0 y queda registrado.</span>
          </div>

          <div style="display:flex;justify-content:space-between;gap:12px;margin-top:20px;flex-wrap:wrap;">
            <button id="btnBackStep1" type="button" class="btn btn-outline">← Volver al Paso 1</button>
            <button type="submit" class="btn btn-accent btn-lg">Generar borrador de ítems</button>
          </div>
        </form>
      </div>
    `;

    document.getElementById('btnBackStep1').addEventListener('click', function () {
      state.wizardStep = 1;
      renderWizard();
    });

    const chkDecimas = document.getElementById('cfgOfreceDecimas');
    if (chkDecimas) {
      chkDecimas.addEventListener('change', function () {
        document.getElementById('cfgDecimasWrap').classList.toggle('hidden', !chkDecimas.checked);
      });
    }

    const selAsig = document.getElementById('cfgAsignatura');
    const chkMath = document.getElementById('cfgModoMatematico');
    if (selAsig && chkMath) {
      selAsig.addEventListener('change', function () {
        chkMath.checked = isStemSubject_(selAsig.value);
      });
    }

    const selCurso = document.getElementById('cfgCurso');
    const chkVisual = document.getElementById('cfgApoyosVisuales');
    if (selCurso && chkVisual) {
      selCurso.addEventListener('change', function () {
        chkVisual.checked = isEarlyBasicCourse_(selCurso.value);
      });
    }

    document.getElementById('evalConfigForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const tiposItem = Array.from(document.querySelectorAll('input[name="tiposItem"]:checked')).map(function (el) { return el.value; });
      if (tiposItem.length === 0) {
        window.API.toast('Seleccione al menos un tipo de ítem.', 'warning');
        return;
      }

      const ofreceDecimas = Boolean(document.getElementById('cfgOfreceDecimas').checked);
      const valorDecimas = ofreceDecimas ? (parseFloat(document.getElementById('cfgValorDecimas').value) || 0.2) : 0;
      const modoConcentracion = Boolean(document.getElementById('cfgModoConcentracion').checked);
      const modoMatematico = Boolean(document.getElementById('cfgModoMatematico').checked);
      const apoyosVisuales = Boolean(document.getElementById('cfgApoyosVisuales').checked);

      try {
        const res = await window.API.post('generate_evaluation_ai', {
          correoDocente: state.session.correo,
          curso: document.getElementById('cfgCurso').value,
          asignatura: document.getElementById('cfgAsignatura').value,
          titulo: document.getElementById('cfgTitulo').value.trim(),
          cantidadPreguntas: parseInt(document.getElementById('cfgCantidad').value, 10) || 8,
          puntosAcierto: parseInt(document.getElementById('cfgPuntosAcierto').value, 10) || 10,
          penalizacionError: parseInt(document.getElementById('cfgPenalizacion').value, 10) || 2,
          ofreceDecimas: ofreceDecimas,
          valorDecimas: valorDecimas,
          modoConcentracion: modoConcentracion,
          modoMatematico: modoMatematico,
          apoyosVisuales: apoyosVisuales,
          tiposItem: tiposItem,
          textoGuia: state.extractedText,
          pdfBase64: state.uploadedPdfBase64 || ''
        }, { loadingText: state.uploadedPdfBase64 ? 'Analizando visualmente las páginas, fórmulas y figuras de su PDF...' : 'Generando ítems y retroalimentaciones desde su guía...' });

        state.draft = res;
        state.editingQId = null;

        // Auto-recorte automático de figuras desde el PDF (0 clics del docente)
        let croppedCount = 0;
        if (state.uploadedPdfBase64 && res.mazo && Array.isArray(res.mazo.preguntas)) {
          croppedCount = await autoCropPdfFigures_(res.mazo.preguntas);
        }

        state.wizardStep = 3;
        window.API.toast(
          croppedCount > 0
            ? 'Borrador generado con ' + croppedCount + ' figura(s) recortadas automáticamente de tu PDF.'
            : 'Borrador generado y validado. Revise las tarjetas antes de publicar.',
          'success'
        );
        renderWizard();
      } catch (err) {
        window.API.toast(err.message, 'error');
      }
    });
  }

  function renderWizardStep3() {
    const body = document.getElementById('wizardStepBody');
    const d = state.draft;
    const esc = window.API.escapeHtml;

    if (!d || !d.mazo) {
      state.wizardStep = 1;
      renderWizard();
      return;
    }

    const preguntas = d.mazo.preguntas || [];
    const val = d.validacion || { erroresCriticos: [], advertencias: [] };
    const pendingFeedbackReviews = countPendingFeedbackReviews_(preguntas);
    const incentivo = d.mazo.config_incentivo || { ofrece_decimas: false, valor_decimas: 0.2 };

    body.innerHTML = `
      <div class="card" style="margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
              <span class="badge ${d.estado === 'PUBLICADA' ? 'badge-success' : 'badge-warning'}">${esc(d.estado)}</span>
              <span class="badge badge-neutral">Versión ${d.version}</span>
              <span class="badge badge-info">${esc(d.curso)} · ${esc(d.asignatura)}</span>
              ${incentivo.ofrece_decimas ? `<span class="badge badge-warning">Décimas al 100%: +${incentivo.valor_decimas}</span>` : ''}
            </div>
            <h2 style="margin:0;color:var(--brand-primary);">${esc(d.titulo)}</h2>
            <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-muted);">
              ${preguntas.length} ítems · +${d.puntos_acierto} pts acierto / -${d.penalizacion_error} pts error ·
              <em>Guardar borrador</em> guarda su avance en privado para continuar después; <em>Publicar al curso</em> la hace visible a sus estudiantes.
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button id="btnPreviewPhone" type="button" class="btn-action-soft blue" style="padding:9px 14px;font-size:0.9rem;">📱 Vista previa</button>
            <button id="btnSaveDraftLocal" type="button" class="btn-action-soft" style="padding:9px 14px;font-size:0.9rem;">💾 Guardar borrador</button>
            <button id="btnPublishEval" type="button" class="btn btn-success">🚀 Publicar al curso</button>
          </div>
        </div>

        <div style="margin-top:14px;padding:12px 14px;background:#F8FAFC;border:1px solid var(--border);border-radius:8px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
          <label style="display:flex;align-items:center;gap:8px;font-weight:600;cursor:pointer;">
            <input id="step3OfreceDecimas" type="checkbox" ${incentivo.ofrece_decimas ? 'checked' : ''} />
            <span>Ofrecer décimas por logro del 100%</span>
          </label>
          <div id="step3ValorDecimasWrap" class="${incentivo.ofrece_decimas ? '' : 'hidden'}" style="display:flex;align-items:center;gap:8px;">
            <label for="step3ValorDecimas" style="font-size:0.86rem;font-weight:600;">Valor:</label>
            <input id="step3ValorDecimas" type="number" min="0.1" max="2.0" step="0.1" value="${incentivo.valor_decimas || 0.2}" class="form-control" style="width:90px;padding:5px 8px;" />
            <span style="font-size:0.84rem;color:var(--text-muted);">décimas</span>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-weight:600;cursor:pointer;margin-left:auto;">
            <input id="step3ModoConcentracion" type="checkbox" ${incentivo.modo_concentracion !== false ? 'checked' : ''} />
            <span>Modo concentración (reiniciar a 0 si sale de la app)</span>
          </label>
        </div>

        ${val.erroresCriticos && val.erroresCriticos.length ? `
          <div class="alert alert-danger" style="margin-top:14px;margin-bottom:0;">
            <strong>Corrija antes de publicar:</strong>
            <ul style="margin:6px 0 0;padding-left:18px;">
              ${val.erroresCriticos.map(function (e) { return `<li>${esc(e)}</li>`; }).join('')}
            </ul>
          </div>
        ` : ''}

        ${val.advertencias && val.advertencias.length ? `
          <div class="alert alert-warning" style="margin-top:12px;margin-bottom:0;">
            <strong>Observaciones de revisión automática:</strong>
            <ul style="margin:6px 0 0;padding-left:18px;">
              ${val.advertencias.map(function (w) { return `<li>${esc(w)}</li>`; }).join('')}
            </ul>
          </div>
        ` : ''}

        ${pendingFeedbackReviews > 0 ? `
          <div class="alert alert-warning" style="margin-top:12px;margin-bottom:0;">
            <strong>Atención:</strong> Hay ${pendingFeedbackReviews} alternativa(s) con el aviso <em>"Revisar feedback"</em> porque cambió su estado de correcta/incorrecta. Confirme que la explicación coincide antes de publicar.
          </div>
        ` : ''}
      </div>

      <div id="reviewCardsContainer">
        ${preguntas.map(function (q, idx) {
          return state.editingQId === q.q_id ? renderEditableItemCard_(q, idx) : renderReadonlyItemCard_(q, idx);
        }).join('')}
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:20px;flex-wrap:wrap;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="btnAddManualVisualItem" type="button" class="btn-action-soft blue" style="padding:9px 14px;font-size:0.9rem;">➕ Agregar ítem visual (2×2)</button>
          <button id="btnNewWizard" type="button" class="btn btn-outline">Crear nueva evaluación</button>
        </div>
        <div style="display:flex;gap:10px;">
          <button id="btnSaveDraftBottom" type="button" class="btn btn-outline">💾 Guardar borrador</button>
          <button id="btnPublishBottom" type="button" class="btn btn-success btn-lg">🚀 Publicar al curso</button>
        </div>
      </div>
    `;

    bindWizardStep3Events();
    window.API.renderMath(body);
  }

  function isStemSubject_(asig) {
    const s = String(asig || '').toLowerCase();
    return s.indexOf('matem') !== -1 || s.indexOf('geometr') !== -1 || s.indexOf('físic') !== -1 || s.indexOf('fisic') !== -1 || s.indexOf('químic') !== -1 || s.indexOf('quimic') !== -1;
  }

  function isEarlyBasicCourse_(curso) {
    return /([1-6]°\s*b[aá]sico)/i.test(String(curso || ''));
  }

  function renderReadonlyItemCard_(q, idx) {
    const esc = window.API.escapeHtml;
    const typeLabel = window.APP_CONFIG.ITEM_TYPE_LABELS[q.tipo] || q.tipo;

    return `
      <article class="review-item-card">
        <div class="review-item-header">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>Ítem ${idx + 1}</strong>
            <span class="badge badge-info">${esc(typeLabel)}</span>
            <span class="badge badge-neutral">ID: ${esc(q.q_id)}</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm btn-edit-q" data-qid="${esc(q.q_id)}">Editar</button>
            <button type="button" class="btn btn-outline btn-sm btn-regen-q" data-qid="${esc(q.q_id)}">Regenerar solo esta pregunta</button>
            <button type="button" class="btn btn-danger btn-sm btn-del-q" data-qid="${esc(q.q_id)}">Eliminar</button>
          </div>
        </div>

        <p style="font-weight:700;font-size:1rem;margin:0 0 10px;">${esc(q.enunciado)}</p>
        ${window.API.renderFigureHtml(q)}
        ${q.referencia_guia ? `<p style="font-size:0.84rem;color:var(--text-muted);margin:0 0 12px;"><strong>Referencia guía:</strong> ${esc(q.referencia_guia)}</p>` : ''}

        ${q.tipo === 'relacionar' ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Concepto</th><th>Definición correspondiente</th><th>Retroalimentación</th></tr></thead>
              <tbody>
                ${(q.pares || []).map(function (p) {
                  const vis = (p.imagen && String(p.imagen).startsWith('data:image/'))
                    ? `<img src="${esc(p.imagen)}" alt="" style="width:28px;height:28px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:6px;" />`
                    : (p.icono ? `<span style="margin-right:6px;">${window.API.renderVisualIconHtml(p.icono, 26)}</span>` : '');
                  return `<tr>
                    <td><code>${esc(p.opt_id)}</code></td>
                    <td>${vis}<strong>${esc(p.concepto)}</strong></td>
                    <td>${esc(p.definicion)}</td>
                    <td style="font-size:0.82rem;">Acierto: ${esc(p.feedback_acierto)}<br/>Error: ${esc(p.feedback_error)}</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `
          <div>
            ${(q.opciones || []).map(function (o) {
              return `
                <div class="review-option-row ${o.es_correcta ? 'is-correct' : ''} ${o.revisar_feedback ? 'needs-review' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div>
                      <span class="badge ${o.es_correcta ? 'badge-success' : 'badge-neutral'}">${o.es_correcta ? 'Correcta' : 'Distractor'}</span>
                      <code style="font-size:0.78rem;margin:0 6px;">${esc(o.opt_id)}</code>
                      <strong>${esc(o.texto)}</strong>
                      ${q.tipo === 'completar' && o.es_correcta ? `<span class="badge badge-info">Espacio ${o.orden_hueco || 1}</span>` : ''}
                    </div>
                    ${o.revisar_feedback ? `<span class="badge badge-warning">Revisar feedback</span>` : ''}
                  </div>
                  <div style="font-size:0.82rem;color:var(--text-muted);margin-top:6px;">
                    <div><strong>Feedback acierto:</strong> ${esc(o.feedback_acierto)}</div>
                    <div><strong>Feedback error:</strong> ${esc(o.feedback_error)}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </article>
    `;
  }

  function renderEditableItemCard_(q, idx) {
    const esc = window.API.escapeHtml;
    const typeLabel = window.APP_CONFIG.ITEM_TYPE_LABELS[q.tipo] || q.tipo;

    return `
      <article class="review-item-card" style="border:2px solid var(--brand-accent);">
        <div class="review-item-header">
          <div>
            <strong>Editando Ítem ${idx + 1} (${esc(typeLabel)})</strong>
            <span class="form-hint" style="display:inline;margin-left:8px;">Los cambios son locales (0 tokens IA) y preservan las claves opt_id.</span>
          </div>
          <button type="button" class="btn btn-primary btn-sm btn-done-edit" data-qid="${esc(q.q_id)}">Finalizar edición</button>
        </div>

        <div class="math-toolbar">
          <span style="font-size:0.78rem;font-weight:700;color:#1E3A5F;">Insertar símbolo:</span>
          <button type="button" class="math-toolbar-btn" data-insert="$\\frac{a}{b}$">Fracción a/b</button>
          <button type="button" class="math-toolbar-btn" data-insert="$\\sqrt{x}$">Raíz √</button>
          <button type="button" class="math-toolbar-btn" data-insert="$x^2$">Potencia x²</button>
          <button type="button" class="math-toolbar-btn" data-insert="$90^\\circ$">Grados °</button>
          <button type="button" class="math-toolbar-btn" data-insert="$\\pi$">π</button>
          <button type="button" class="math-toolbar-btn" data-insert="$\\angle ABC$">Ángulo ∠</button>
          <button type="button" class="math-toolbar-btn" data-insert="$\\pm$">±</button>
          <button type="button" class="math-toolbar-btn" data-insert="$\\leq$">≤</button>
        </div>

        <div class="form-group">
          <label class="form-label">Enunciado del ítem</label>
          <textarea class="form-textarea edit-q-enunciado" data-qid="${esc(q.q_id)}" style="min-height:70px;">${esc(q.enunciado)}</textarea>
        </div>

        <div class="form-group" style="background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:12px;">
          <label class="form-label">Figura geométrica o imagen de apoyo (opcional)</label>
          ${window.API.renderFigureHtml(q) || '<p style="margin:0 0 8px;font-size:0.84rem;color:var(--text-muted);">Este ítem no tiene figura adjunta.</p>'}
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            ${state.uploadedPdfBase64 ? `<button type="button" class="btn-action-soft green btn-crop-pdf-fig" data-qid="${esc(q.q_id)}">✂️ Recortar figura de mi PDF</button>` : ''}
            <button type="button" class="btn btn-primary btn-sm btn-open-escena" data-qid="${esc(q.q_id)}">🎨 Dibujar en EscenaEscolar</button>
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">
              Subir imagen propia (GeoGebra / guía)
              <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden input-upload-fig" data-qid="${esc(q.q_id)}" />
            </label>
            ${(q.figura_svg || q.figura_imagen) ? `<button type="button" class="btn btn-danger btn-sm btn-clear-fig" data-qid="${esc(q.q_id)}">Quitar figura</button>` : ''}
          </div>
          <span class="form-hint">Puede crear láminas vectoriales en 1 clic con EscenaEscolar (14 categorías y 12 plantillas) o subir una imagen desde su computador.</span>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label class="form-label">Referencia a la guía del docente</label>
            <input type="text" class="form-control edit-q-ref" data-qid="${esc(q.q_id)}" value="${esc(q.referencia_guia || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Refuerzo positivo al acertar</label>
            <input type="text" class="form-control edit-q-fbgen" data-qid="${esc(q.q_id)}" value="${esc(q.feedback_acierto_general || '')}" />
          </div>
        </div>

        ${q.tipo === 'relacionar' ? `
          <div>
            <label class="form-label">Parejas de conceptos (opt_id inmutable)</label>
            ${(q.pares || []).map(function (p, pIdx) {
              return `
                <div class="review-option-row">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:8px;">
                      <code>${esc(p.opt_id)}</code>
                      ${p.icono ? window.API.renderVisualIconHtml(p.icono, 28) : ''}
                      <button type="button" class="btn-action-soft blue btn-pick-escena-pair" data-qid="${esc(q.q_id)}" data-pidx="${pIdx}">🎨 Elegir figura</button>
                      ${(p.imagen && String(p.imagen).startsWith('data:image/')) ? `<img src="${esc(p.imagen)}" alt="" style="width:30px;height:30px;object-fit:cover;border-radius:6px;" />` : ''}
                    </div>
                    <label class="btn btn-outline btn-sm" style="cursor:pointer;">
                      Subir imagen
                      <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden input-upload-pair-img" data-qid="${esc(q.q_id)}" data-pidx="${pIdx}" />
                    </label>
                  </div>
                  <div class="form-grid-2">
                    <input type="text" class="form-control edit-pair-concept" data-qid="${esc(q.q_id)}" data-pidx="${pIdx}" value="${esc(p.concepto)}" placeholder="Concepto" />
                    <input type="text" class="form-control edit-pair-def" data-qid="${esc(q.q_id)}" data-pidx="${pIdx}" value="${esc(p.definicion)}" placeholder="Definición" />
                  </div>
                  <div class="form-grid-2" style="margin-top:8px;">
                    <input type="text" class="form-control edit-pair-fbok" data-qid="${esc(q.q_id)}" data-pidx="${pIdx}" value="${esc(p.feedback_acierto)}" placeholder="Feedback acierto" />
                    <input type="text" class="form-control edit-pair-fberr" data-qid="${esc(q.q_id)}" data-pidx="${pIdx}" value="${esc(p.feedback_error)}" placeholder="Feedback error" />
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div>
            ${(q.tipo === 'termino_excluido' || q.tipo === 'multiacierto') ? `
              <label style="display:flex;align-items:center;gap:8px;font-weight:600;margin-bottom:10px;cursor:pointer;background:#EFF6FF;border:1px solid #BFDBFE;padding:8px 12px;border-radius:8px;">
                <input type="checkbox" class="edit-q-visual-cards" data-qid="${esc(q.q_id)}" ${q.vista_tarjetas_visuales ? 'checked' : ''} />
                <span>Mostrar alternativas como tarjetas visuales grandes (2×2) — ideal para 1° a 4° Básico e Inglés</span>
              </label>
            ` : ''}
            <label class="form-label">Alternativas (opt_id inmutable)</label>
            ${(q.opciones || []).map(function (o, oIdx) {
              return `
                <div class="review-option-row ${o.es_correcta ? 'is-correct' : ''} ${o.revisar_feedback ? 'needs-review' : ''}">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <label style="display:flex;align-items:center;gap:6px;font-weight:600;cursor:pointer;">
                        <input type="checkbox" class="edit-opt-correct" data-qid="${esc(q.q_id)}" data-oidx="${oIdx}" ${o.es_correcta ? 'checked' : ''} />
                        <span>Es correcta</span>
                        <code style="font-size:0.78rem;">${esc(o.opt_id)}</code>
                      </label>
                      ${q.tipo !== 'verdadero_falso' ? `
                        ${o.icono ? window.API.renderVisualIconHtml(o.icono, 26) : ''}
                        <button type="button" class="btn-action-soft blue btn-pick-escena-opt" data-qid="${esc(q.q_id)}" data-oidx="${oIdx}">🎨 Figura</button>
                      ` : ''}
                    </div>
                    ${o.revisar_feedback ? `
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span class="badge badge-warning">Revisar feedback</span>
                        <button type="button" class="btn btn-outline btn-sm btn-confirm-fb" data-qid="${esc(q.q_id)}" data-oidx="${oIdx}">Confirmar feedback</button>
                      </div>
                    ` : ''}
                  </div>

                  <div class="form-group" style="margin-bottom:8px;">
                    <input type="text" class="form-control edit-opt-text" data-qid="${esc(q.q_id)}" data-oidx="${oIdx}" value="${esc(o.texto)}" placeholder="Texto de la alternativa" />
                  </div>
                  <div class="form-grid-2">
                    <input type="text" class="form-control edit-opt-fbok" data-qid="${esc(q.q_id)}" data-oidx="${oIdx}" value="${esc(o.feedback_acierto)}" placeholder="Explicación en caso de acierto" />
                    <input type="text" class="form-control edit-opt-fberr" data-qid="${esc(q.q_id)}" data-oidx="${oIdx}" value="${esc(o.feedback_error)}" placeholder="Explicación en caso de error" />
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </article>
    `;
  }

  function bindWizardStep3Events() {
    const saveFn = function () { saveDraftToServer('BORRADOR'); };
    const pubFn = function () { saveDraftToServer('PUBLICADA'); };

    document.getElementById('btnPreviewPhone').addEventListener('click', function () {
      openPhonePreviewModal(state.draft);
    });
    document.getElementById('btnSaveDraftLocal').addEventListener('click', saveFn);
    document.getElementById('btnSaveDraftBottom').addEventListener('click', saveFn);
    document.getElementById('btnPublishEval').addEventListener('click', pubFn);
    document.getElementById('btnPublishBottom').addEventListener('click', pubFn);

    const s3Chk = document.getElementById('step3OfreceDecimas');
    const s3Val = document.getElementById('step3ValorDecimas');
    const s3Conc = document.getElementById('step3ModoConcentracion');
    if (s3Chk && s3Val) {
      const syncIncentivo = function () {
        if (!state.draft.mazo.config_incentivo) state.draft.mazo.config_incentivo = {};
        state.draft.mazo.config_incentivo.ofrece_decimas = s3Chk.checked;
        state.draft.mazo.config_incentivo.valor_decimas = s3Chk.checked ? (parseFloat(s3Val.value) || 0.2) : 0;
        if (s3Conc) state.draft.mazo.config_incentivo.modo_concentracion = s3Conc.checked;
        document.getElementById('step3ValorDecimasWrap').classList.toggle('hidden', !s3Chk.checked);
      };
      s3Chk.addEventListener('change', syncIncentivo);
      s3Val.addEventListener('input', syncIncentivo);
      if (s3Conc) s3Conc.addEventListener('change', syncIncentivo);
    }

    document.getElementById('btnNewWizard').addEventListener('click', function () {
      state.draft = null;
      state.extractedText = '';
      state.extractStats = null;
      state.wizardStep = 1;
      renderWizard();
    });

    const btnAddVisual = document.getElementById('btnAddManualVisualItem');
    if (btnAddVisual) {
      btnAddVisual.addEventListener('click', function () {
        const list = state.draft.mazo.preguntas || [];
        const newQId = 'q' + (list.length + 1) + '_' + Date.now().toString().slice(-3);
        list.push({
          q_id: newQId,
          tipo: 'termino_excluido',
          enunciado: 'Observa las figuras y selecciona la que NO corresponde al grupo.',
          figura_svg: '',
          figura_imagen: '',
          vista_tarjetas_visuales: true,
          referencia_guia: 'Actividad visual de clasificación',
          feedback_acierto_general: '¡Excelente observación! Identificaste correctamente la figura excluida.',
          opciones: [
            { opt_id: 'o1', icono: 'ee:m_pulpo', texto: 'Pulpo', es_correcta: false, orden_hueco: 0, feedback_acierto: 'Es un animal.', feedback_error: 'El pulpo pertenece al grupo de los animales.' },
            { opt_id: 'o2', icono: 'ee:m_pez', texto: 'Pez', es_correcta: false, orden_hueco: 0, feedback_acierto: 'Es un animal.', feedback_error: 'El pez pertenece al grupo de los animales.' },
            { opt_id: 'o3', icono: 'ee:e_lapiz', texto: 'Lápiz', es_correcta: true, orden_hueco: 0, feedback_acierto: 'Correcto: el lápiz es un útil escolar, no un animal.', feedback_error: 'Revisa qué objeto no es un animal.' },
            { opt_id: 'o4', icono: 'ee:s_leon', texto: 'León', es_correcta: false, orden_hueco: 0, feedback_acierto: 'Es un animal.', feedback_error: 'El león pertenece al grupo de los animales.' }
          ],
          pares: []
        });
        state.editingQId = newQId;
        window.API.toast('Ítem visual 2×2 agregado. Personaliza las figuras con "🎨 Figura".', 'success');
        renderWizardStep3();
      });
    }

    document.querySelectorAll('.btn-edit-q').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.editingQId = btn.getAttribute('data-qid');
        renderWizardStep3();
      });
    });

    document.querySelectorAll('.btn-done-edit').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.editingQId = null;
        renderWizardStep3();
      });
    });

    document.querySelectorAll('.btn-del-q').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const qId = btn.getAttribute('data-qid');
        if (!confirm('¿Desea eliminar este ítem del borrador?')) return;
        state.draft.mazo.preguntas = state.draft.mazo.preguntas.filter(function (q) { return q.q_id !== qId; });
        renderWizardStep3();
      });
    });

    document.querySelectorAll('.btn-regen-q').forEach(function (btn) {
      btn.addEventListener('click', function () {
        regenerateSingleQuestion(btn.getAttribute('data-qid'));
      });
    });

    // Enlazar edición inline (0 llamadas a Gemini)
    const findQ = function (qId) {
      return (state.draft.mazo.preguntas || []).find(function (q) { return q.q_id === qId; });
    };

    // Rastrear último campo enfocado para la barra de símbolos matemáticos (1 clic)
    let lastFocusedField = document.querySelector('.edit-q-enunciado');
    document.querySelectorAll('.review-item-card input[type="text"], .review-item-card textarea').forEach(function (field) {
      field.addEventListener('focus', function () { lastFocusedField = field; });
    });

    document.querySelectorAll('.math-toolbar-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const snippet = btn.getAttribute('data-insert') || '';
        const target = lastFocusedField || document.querySelector('.edit-q-enunciado');
        if (!target) return;
        const start = target.selectionStart || target.value.length;
        const end = target.selectionEnd || target.value.length;
        target.value = target.value.slice(0, start) + snippet + target.value.slice(end);
        target.focus();
        target.setSelectionRange(start + snippet.length, start + snippet.length);
        target.dispatchEvent(new Event('input'));
      });
    });

    // Recortar figura exacta directamente desde el PDF subido en Paso 1
    document.querySelectorAll('.btn-crop-pdf-fig').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const q = findQ(btn.getAttribute('data-qid'));
        if (q) openPdfCropperModal_(q);
      });
    });

    // Abrir editor vectorial EscenaEscolar embebido (0 descargas, inserción en 1 clic)
    document.querySelectorAll('.btn-open-escena').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const q = findQ(btn.getAttribute('data-qid'));
        if (q) openEscenaEscolarModal_(q);
      });
    });

    // Selector rápido de figuras EscenaEscolar en opciones y pares + modo tarjetas 2x2
    document.querySelectorAll('.edit-q-visual-cards').forEach(function (chk) {
      chk.addEventListener('change', function () {
        const q = findQ(chk.getAttribute('data-qid'));
        if (q) q.vista_tarjetas_visuales = chk.checked;
      });
    });

    document.querySelectorAll('.btn-pick-escena-opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const q = findQ(btn.getAttribute('data-qid'));
        const idx = parseInt(btn.getAttribute('data-oidx'), 10);
        if (!q || !q.opciones[idx]) return;
        openEscenaFigurePicker_(function (chosenId) {
          q.opciones[idx].icono = chosenId;
          renderWizardStep3();
        });
      });
    });

    document.querySelectorAll('.btn-pick-escena-pair').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const q = findQ(btn.getAttribute('data-qid'));
        const idx = parseInt(btn.getAttribute('data-pidx'), 10);
        if (!q || !q.pares[idx]) return;
        openEscenaFigurePicker_(function (chosenId) {
          q.pares[idx].icono = chosenId;
          renderWizardStep3();
        });
      });
    });

    // Subir imagen propia (GeoGebra / recorte) o quitar figura
    document.querySelectorAll('.input-upload-fig').forEach(function (inp) {
      inp.addEventListener('change', async function () {
        const file = inp.files && inp.files[0];
        if (!file) return;
        const q = findQ(inp.getAttribute('data-qid'));
        if (!q) return;
        try {
          const dataUrl = await window.API.compressImageFile(file, 540);
          q.figura_imagen = dataUrl;
          q.figura_svg = '';
          window.API.toast('Imagen adjuntada al ítem correctamente.', 'success');
          renderWizardStep3();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });

    document.querySelectorAll('.btn-clear-fig').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const q = findQ(btn.getAttribute('data-qid'));
        if (!q) return;
        q.figura_svg = '';
        q.figura_imagen = '';
        renderWizardStep3();
      });
    });

    document.querySelectorAll('.edit-q-enunciado').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        if (q) q.enunciado = el.value;
      });
    });
    document.querySelectorAll('.edit-q-ref').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        if (q) q.referencia_guia = el.value;
      });
    });
    document.querySelectorAll('.edit-q-fbgen').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        if (q) q.feedback_acierto_general = el.value;
      });
    });

    // Regla crítica Sección 4: invertir es_correcta marca "Revisar feedback"
    document.querySelectorAll('.edit-opt-correct').forEach(function (chk) {
      chk.addEventListener('change', function () {
        const q = findQ(chk.getAttribute('data-qid'));
        const idx = parseInt(chk.getAttribute('data-oidx'), 10);
        if (q && q.opciones[idx]) {
          q.opciones[idx].es_correcta = chk.checked;
          q.opciones[idx].revisar_feedback = true;
          renderWizardStep3();
        }
      });
    });

    document.querySelectorAll('.btn-confirm-fb').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const q = findQ(btn.getAttribute('data-qid'));
        const idx = parseInt(btn.getAttribute('data-oidx'), 10);
        if (q && q.opciones[idx]) {
          q.opciones[idx].revisar_feedback = false;
          renderWizardStep3();
        }
      });
    });

    document.querySelectorAll('.edit-opt-text').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-oidx'), 10);
        if (q && q.opciones[idx]) q.opciones[idx].texto = el.value;
      });
    });
    document.querySelectorAll('.edit-opt-fbok').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-oidx'), 10);
        if (q && q.opciones[idx]) q.opciones[idx].feedback_acierto = el.value;
      });
    });
    document.querySelectorAll('.edit-opt-fberr').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-oidx'), 10);
        if (q && q.opciones[idx]) q.opciones[idx].feedback_error = el.value;
      });
    });

    document.querySelectorAll('.edit-pair-icon').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-pidx'), 10);
        if (q && q.pares[idx]) q.pares[idx].icono = el.value.trim();
      });
    });

    document.querySelectorAll('.input-upload-pair-img').forEach(function (inp) {
      inp.addEventListener('change', async function () {
        const file = inp.files && inp.files[0];
        if (!file) return;
        const q = findQ(inp.getAttribute('data-qid'));
        const idx = parseInt(inp.getAttribute('data-pidx'), 10);
        if (!q || !q.pares[idx]) return;
        try {
          const dataUrl = await window.API.compressImageFile(file, 220);
          q.pares[idx].imagen = dataUrl;
          window.API.toast('Imagen agregada al concepto.', 'success');
          renderWizardStep3();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });

    document.querySelectorAll('.edit-pair-concept').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-pidx'), 10);
        if (q && q.pares[idx]) q.pares[idx].concepto = el.value;
      });
    });
    document.querySelectorAll('.edit-pair-def').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-pidx'), 10);
        if (q && q.pares[idx]) q.pares[idx].definicion = el.value;
      });
    });
    document.querySelectorAll('.edit-pair-fbok').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-pidx'), 10);
        if (q && q.pares[idx]) q.pares[idx].feedback_acierto = el.value;
      });
    });
    document.querySelectorAll('.edit-pair-fberr').forEach(function (el) {
      el.addEventListener('input', function () {
        const q = findQ(el.getAttribute('data-qid'));
        const idx = parseInt(el.getAttribute('data-pidx'), 10);
        if (q && q.pares[idx]) q.pares[idx].feedback_error = el.value;
      });
    });
  }

  async function regenerateSingleQuestion(qId) {
    if (!state.uploadedPdfBase64 && (!state.extractedText || state.extractedText.length < 40)) {
      window.API.toast('Para regenerar con IA se requiere tener la guía o PDF cargado en el Paso 1. Puede editar el ítem manualmente sin IA.', 'warning');
      return;
    }
    const preguntas = state.draft.mazo.preguntas || [];
    const idx = preguntas.findIndex(function (q) { return q.q_id === qId; });
    if (idx === -1) return;
    const current = preguntas[idx];

    const enunciadosExistentes = preguntas.map(function (q) { return q.enunciado; });
    const opcionesExistentes = [];
    preguntas.forEach(function (q) {
      (q.opciones || []).forEach(function (o) { opcionesExistentes.push(o.texto); });
    });

    try {
      const inc = (state.draft.mazo && state.draft.mazo.config_incentivo) || {};
      const res = await window.API.post('regenerate_single_question_ai', {
        correoDocente: state.session.correo,
        curso: state.draft.curso,
        asignatura: state.draft.asignatura,
        tipo: current.tipo,
        q_id: qId,
        modoMatematico: Boolean(inc.modo_matematico || isStemSubject_(state.draft.asignatura)),
        apoyosVisuales: Boolean(inc.apoyos_visuales || isEarlyBasicCourse_(state.draft.curso)),
        textoGuia: state.extractedText,
        pdfBase64: state.uploadedPdfBase64 || '',
        enunciadosExistentes: enunciadosExistentes,
        opcionesExistentes: opcionesExistentes
      }, { loadingText: 'Regenerando únicamente este ítem...' });

      preguntas[idx] = res.pregunta;
      if (state.uploadedPdfBase64 && res.pregunta) {
        await autoCropPdfFigures_([res.pregunta]);
      }
      window.API.toast('Ítem regenerado correctamente.', 'success');
      renderWizardStep3();
    } catch (err) {
      window.API.toast(err.message, 'error');
    }
  }

  async function saveDraftToServer(targetStatus) {
    const d = state.draft;
    if (targetStatus === 'PUBLICADA') {
      const pending = countPendingFeedbackReviews_(d.mazo.preguntas || []);
      if (pending > 0) {
        window.API.toast('Confirme primero las ' + pending + ' alternativa(s) marcadas con "Revisar feedback".', 'warning');
        return;
      }
    }

    try {
      const action = targetStatus === 'PUBLICADA' ? 'publish_evaluation' : 'save_evaluation';
      const inc = (d.mazo && d.mazo.config_incentivo) || { ofrece_decimas: false, valor_decimas: 0 };
      const res = await window.API.post(action, {
        correoDocente: state.session.correo,
        eval_id: d.eval_id,
        curso: d.curso,
        asignatura: d.asignatura,
        titulo: d.titulo,
        estado: targetStatus,
        puntos_acierto: d.puntos_acierto,
        penalizacion_error: d.penalizacion_error,
        ofrece_decimas: Boolean(inc.ofrece_decimas),
        valor_decimas: Number(inc.valor_decimas) || 0,
        modo_concentracion: inc.modo_concentracion !== false,
        mazo: d.mazo
      }, { loadingText: targetStatus === 'PUBLICADA' ? 'Publicando evaluación al curso...' : 'Guardando borrador...' });

      state.draft = res;
      state.editingQId = null;
      window.API.toast(
        targetStatus === 'PUBLICADA'
          ? 'Evaluación publicada correctamente (versión ' + res.version + '). Ya está disponible para sus estudiantes.'
          : 'Borrador guardado (versión ' + res.version + ').',
        'success'
      );
      renderWizardStep3();
    } catch (err) {
      window.API.toast(err.message, 'error');
    }
  }

  function countPendingFeedbackReviews_(preguntas) {
    let count = 0;
    preguntas.forEach(function (q) {
      (q.opciones || []).forEach(function (o) {
        if (o.revisar_feedback) count += 1;
      });
    });
    return count;
  }

  /* ==========================================================================
   * MIS EVALUACIONES (Borradores, Publicadas, Archivadas y Eliminación segura)
   * ========================================================================== */

  async function loadAndRenderEvaluationsList() {
    const main = document.getElementById('teacherMain');
    try {
      const res = await window.API.post('list_teacher_evaluations', {
        correoDocente: state.session.correo,
        includeArchived: true
      }, { loadingText: 'Cargando sus evaluaciones...' });
      state.evaluations = res.evaluaciones || [];
    } catch (err) {
      window.API.toast(err.message, 'error');
      state.evaluations = [];
    }

    renderEvaluationsListView_();
  }

  function renderEvaluationsListView_() {
    const main = document.getElementById('teacherMain');
    const esc = window.API.escapeHtml;

    const activeList = state.evaluations.filter(function (ev) { return ev.estado !== 'ARCHIVADA'; });
    const archivedList = state.evaluations.filter(function (ev) { return ev.estado === 'ARCHIVADA'; });
    const shown = state.listFilter === 'ARCHIVED' ? archivedList : activeList;

    main.innerHTML = `
      <div class="card">
        <div class="section-header-bar">
          <div class="section-header-text">
            <h2 style="margin:0;color:var(--brand-primary);">Mis evaluaciones formativas</h2>
            <p style="margin:4px 0 0;font-size:0.84rem;color:var(--text-muted);">
              Las evaluaciones sin intentos de estudiantes pueden eliminarse definitivamente. Las que ya tienen avances registrados solo se archivan para proteger el historial.
            </p>
          </div>
          <button id="btnCreateFromList" type="button" class="btn btn-primary" style="flex-shrink:0;">➕ Nueva evaluación</button>
        </div>

        <div class="segmented-tabs" role="tablist">
          <button type="button" class="segmented-tab btn-list-filter ${state.listFilter === 'ACTIVES' ? 'active' : ''}" data-lf="ACTIVES">
            📂 Activas (${activeList.length})
          </button>
          <button type="button" class="segmented-tab btn-list-filter ${state.listFilter === 'ARCHIVED' ? 'active' : ''}" data-lf="ARCHIVED">
            🗄️ Archivadas (${archivedList.length})
          </button>
        </div>

        ${shown.length === 0 ? `
          <p style="color:var(--text-muted);">${state.listFilter === 'ARCHIVED'
            ? 'No tiene evaluaciones archivadas.'
            : 'Aún no ha creado evaluaciones activas. Utilice el botón <strong>➕ Nueva evaluación</strong> para crear la primera.'}</p>
        ` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Evaluación</th>
                  <th>Curso / Asignatura</th>
                  <th>Ítems / Intentos</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                ${shown.map(function (ev) {
                  const attempts = Number(ev.intentos_registrados) || 0;
                  const statusBadge = ev.estado === 'PUBLICADA'
                    ? 'badge-success'
                    : (ev.estado === 'ARCHIVADA' ? 'badge-neutral' : 'badge-warning');
                  return `
                    <tr>
                      <td>
                        <strong>${esc(ev.titulo)}</strong>
                        <div style="font-size:0.78rem;color:var(--text-muted);">${esc(ev.eval_id)} · v${ev.version}</div>
                      </td>
                      <td>${esc(ev.curso)}<div style="font-size:0.8rem;color:var(--text-muted);">${esc(ev.asignatura)}</div></td>
                      <td>${ev.total_preguntas} ítems<div style="font-size:0.8rem;color:var(--text-muted);">${attempts} intento(s)</div></td>
                      <td><span class="badge ${statusBadge}">${esc(ev.estado)}</span></td>
                      <td class="eval-actions-cell">
                        <div class="eval-actions-bar">
                        ${ev.estado === 'ARCHIVADA' ? `
                          <button type="button" class="btn-action-soft green btn-restore-eval" data-id="${esc(ev.eval_id)}">♻️ Restaurar</button>
                          <button type="button" class="btn-action-soft blue btn-open-mon" data-curso="${esc(ev.curso)}" data-asig="${esc(ev.asignatura)}" data-id="${esc(ev.eval_id)}">📊 Monitoreo</button>
                          ${attempts === 0 ? `<button type="button" class="btn-action-soft red btn-hard-del-eval" data-id="${esc(ev.eval_id)}">🗑️ Eliminar</button>` : ''}
                        ` : ev.estado === 'BORRADOR' ? `
                          <button type="button" class="btn-action-soft btn-open-edit" data-id="${esc(ev.eval_id)}">✏️ Editar</button>
                          <button type="button" class="btn-action-soft blue btn-preview-list" data-id="${esc(ev.eval_id)}">📱 Vista previa</button>
                          <button type="button" class="btn-action-soft green btn-quick-pub" data-id="${esc(ev.eval_id)}">🚀 Publicar</button>
                          ${attempts === 0
                            ? `<button type="button" class="btn-action-soft red btn-hard-del-eval" data-id="${esc(ev.eval_id)}">🗑️ Eliminar</button>`
                            : `<button type="button" class="btn-action-soft amber btn-arch-eval" data-id="${esc(ev.eval_id)}">🗄️ Archivar</button>`}
                        ` : `
                          <button type="button" class="btn-action-soft btn-open-edit" data-id="${esc(ev.eval_id)}">✏️ Editar</button>
                          <button type="button" class="btn-action-soft blue btn-preview-list" data-id="${esc(ev.eval_id)}">📱 Vista previa</button>
                          <button type="button" class="btn-action-soft blue btn-open-mon" data-curso="${esc(ev.curso)}" data-asig="${esc(ev.asignatura)}" data-id="${esc(ev.eval_id)}">📊 Monitoreo</button>
                          <button type="button" class="btn-action-soft amber btn-pause-eval" data-id="${esc(ev.eval_id)}">⏸️ Pausar</button>
                          <button type="button" class="btn-action-soft red btn-arch-eval" data-id="${esc(ev.eval_id)}">🗄️ Archivar</button>
                        `}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    document.getElementById('btnCreateFromList').addEventListener('click', function () {
      state.activeTab = 'wizard';
      state.wizardStep = 1;
      renderShell();
      renderActiveTab();
    });

    main.querySelectorAll('.btn-list-filter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.listFilter = btn.getAttribute('data-lf');
        renderEvaluationsListView_();
      });
    });

    main.querySelectorAll('.btn-open-edit').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-id');
        const found = state.evaluations.find(function (e) { return e.eval_id === id; });
        if (!found) return;
        state.draft = Object.assign({ validacion: { erroresCriticos: [], advertencias: [] } }, found);
        state.activeTab = 'wizard';
        state.wizardStep = 3;
        renderShell();
        renderActiveTab();
      });
    });

    main.querySelectorAll('.btn-preview-list').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-id');
        const found = state.evaluations.find(function (e) { return e.eval_id === id; });
        if (found) openPhonePreviewModal(found);
      });
    });

    main.querySelectorAll('.btn-quick-pub').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const id = btn.getAttribute('data-id');
        if (!confirm('¿Publicar esta evaluación para que los estudiantes del curso puedan responderla?')) return;
        try {
          await window.API.post('publish_evaluation', {
            correoDocente: state.session.correo,
            eval_id: id
          }, { loadingText: 'Publicando evaluación...' });
          window.API.toast('Evaluación publicada correctamente.', 'success');
          loadAndRenderEvaluationsList();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });

    main.querySelectorAll('.btn-pause-eval').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const id = btn.getAttribute('data-id');
        if (!confirm('¿Pausar esta evaluación y pasarla a borrador? Dejará de estar visible temporalmente sin perder los intentos ya registrados.')) return;
        try {
          await window.API.post('unpublish_evaluation', {
            correoDocente: state.session.correo,
            eval_id: id
          }, { loadingText: 'Pausando evaluación...' });
          window.API.toast('Evaluación pausada (ahora en estado BORRADOR).', 'success');
          loadAndRenderEvaluationsList();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });

    main.querySelectorAll('.btn-restore-eval').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const id = btn.getAttribute('data-id');
        try {
          await window.API.post('restore_evaluation', {
            correoDocente: state.session.correo,
            eval_id: id
          }, { loadingText: 'Restaurando evaluación...' });
          window.API.toast('Evaluación restaurada a BORRADOR.', 'success');
          state.listFilter = 'ACTIVES';
          loadAndRenderEvaluationsList();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });

    main.querySelectorAll('.btn-open-mon').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.monitoringFilters = {
          curso: btn.getAttribute('data-curso'),
          asignatura: btn.getAttribute('data-asig'),
          eval_id: btn.getAttribute('data-id')
        };
        state.activeTab = 'monitoring';
        renderShell();
        renderActiveTab();
      });
    });

    main.querySelectorAll('.btn-arch-eval').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const id = btn.getAttribute('data-id');
        if (!confirm('¿Archivar esta evaluación? Dejará de estar visible para los estudiantes, pero podrá restaurarla en la pestaña "Archivadas".')) return;
        try {
          await window.API.post('delete_evaluation', {
            correoDocente: state.session.correo,
            eval_id: id
          }, { loadingText: 'Archivando evaluación...' });
          window.API.toast('Evaluación archivada. Puede recuperarla en "Archivadas".', 'success');
          loadAndRenderEvaluationsList();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });

    main.querySelectorAll('.btn-hard-del-eval').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const id = btn.getAttribute('data-id');
        if (!confirm('¿Eliminar definitivamente esta evaluación? Esta acción no se puede deshacer (solo disponible porque aún no tiene intentos de estudiantes).')) return;
        try {
          await window.API.post('hard_delete_evaluation', {
            correoDocente: state.session.correo,
            eval_id: id
          }, { loadingText: 'Eliminando evaluación...' });
          window.API.toast('Evaluación eliminada definitivamente.', 'success');
          loadAndRenderEvaluationsList();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });
  }

  /* ==========================================================================
   * VISTA PREVIA EN TELÉFONO (SIMULADOR COMO ESTUDIANTE — 0 TOKENS / 0 INTENTOS)
   * ========================================================================== */

  /**
   * Recorta automáticamente en el navegador las figuras indicadas por Gemini
   * (pdf_pagina + pdf_recorte [ymin, xmin, ymax, xmax] en escala 0..1000)
   * usando PDF.js sin que el docente tenga que recortar manualmente.
   */
  async function autoCropPdfFigures_(preguntas) {
    if (!state.uploadedPdfBase64 || typeof window.pdfjsLib === 'undefined') return 0;
    const candidates = (preguntas || []).filter(function (q) {
      return q && !q.figura_imagen && q.pdf_pagina > 0 && Array.isArray(q.pdf_recorte) && q.pdf_recorte.length === 4;
    });
    if (candidates.length === 0) return 0;

    window.API.showLoading('Recortando automáticamente las figuras de tu guía PDF...');
    try {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

      const cleanB64 = state.uploadedPdfBase64.indexOf(',') !== -1
        ? state.uploadedPdfBase64.split(',')[1]
        : state.uploadedPdfBase64;
      const rawBin = atob(cleanB64);
      const bytes = new Uint8Array(rawBin.length);
      for (let i = 0; i < rawBin.length; i++) bytes[i] = rawBin.charCodeAt(i);

      const pdfDoc = await window.pdfjsLib.getDocument({ data: bytes }).promise;
      const pageCanvasCache = {};
      let cropped = 0;

      for (let c = 0; c < candidates.length; c++) {
        const q = candidates[c];
        const pNum = Math.min(pdfDoc.numPages, Math.max(1, parseInt(q.pdf_pagina, 10) || 1));

        if (!pageCanvasCache[pNum]) {
          const page = await pdfDoc.getPage(pNum);
          const viewport = page.getViewport({ scale: 1.6 });
          const cv = document.createElement('canvas');
          cv.width = viewport.width;
          cv.height = viewport.height;
          await page.render({ canvasContext: cv.getContext('2d'), viewport: viewport }).promise;
          pageCanvasCache[pNum] = cv;
        }

        const srcCv = pageCanvasCache[pNum];
        const box = q.pdf_recorte; // [ymin, xmin, ymax, xmax] en 0..1000
        const pad = 16; // margen suave (~1.6%) para no cortar etiquetas o números de ángulos
        const y0 = Math.max(0, (box[0] - pad) / 1000) * srcCv.height;
        const x0 = Math.max(0, (box[1] - pad) / 1000) * srcCv.width;
        const y1 = Math.min(1, (box[2] + pad) / 1000) * srcCv.height;
        const x1 = Math.min(1, (box[3] + pad) / 1000) * srcCv.width;
        const rw = x1 - x0;
        const rh = y1 - y0;
        if (rw < 24 || rh < 24) continue;

        const targetW = Math.min(500, Math.round(rw));
        const scale = targetW / rw;
        const targetH = Math.round(rh * scale);

        const outCv = document.createElement('canvas');
        outCv.width = targetW;
        outCv.height = targetH;
        const outCtx = outCv.getContext('2d');
        outCtx.fillStyle = '#FFFFFF';
        outCtx.fillRect(0, 0, targetW, targetH);
        outCtx.drawImage(srcCv, x0, y0, rw, rh, 0, 0, targetW, targetH);

        q.figura_imagen = outCv.toDataURL('image/jpeg', 0.80);
        q.figura_svg = '';
        cropped += 1;
      }

      return cropped;
    } catch (err) {
      return 0;
    } finally {
      window.API.hideLoading();
    }
  }

  function openPdfCropperModal_(targetQuestion) {
    if (!state.uploadedPdfBase64) {
      window.API.toast('Primero suba un archivo PDF en el Paso 1.', 'warning');
      return;
    }
    if (typeof window.pdfjsLib === 'undefined') {
      window.API.toast('Cargando visor PDF, intente nuevamente en unos segundos.', 'warning');
      return;
    }

    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

    const cleanB64 = state.uploadedPdfBase64.indexOf(',') !== -1
      ? state.uploadedPdfBase64.split(',')[1]
      : state.uploadedPdfBase64;
    const rawBin = atob(cleanB64);
    const bytes = new Uint8Array(rawBin.length);
    for (let i = 0; i < rawBin.length; i++) bytes[i] = rawBin.charCodeAt(i);

    window.API.openModal('Recortar figura desde tu guía PDF', `
      <div class="pdf-crop-toolbar">
        <div style="display:flex;align-items:center;gap:6px;">
          <button id="btnPdfPrev" type="button" class="btn btn-outline btn-sm">◀ Anterior</button>
          <span id="pdfPageLabel" style="font-size:0.86rem;font-weight:700;">Cargando PDF...</span>
          <button id="btnPdfNext" type="button" class="btn btn-outline btn-sm">Siguiente ▶</button>
        </div>
        <button id="btnPdfUseCrop" type="button" class="btn btn-success btn-sm" disabled>✅ Usar este recorte</button>
      </div>
      <p style="margin:0 0 8px;font-size:0.82rem;color:var(--text-muted);">
        Arrastra el mouse formando un recuadro azul sobre el dibujo o ejercicio que deseas insertar en esta pregunta.
      </p>
      <div class="pdf-crop-stage">
        <div class="pdf-crop-canvas-wrap">
          <canvas id="pdfRenderCanvas"></canvas>
          <canvas id="pdfSelectCanvas"></canvas>
        </div>
      </div>
    `);

    let pdfDoc = null;
    let pageNum = 1;
    let cropRect = null; // { x, y, w, h } en coordenadas del canvas

    async function renderPage(num) {
      const page = await pdfDoc.getPage(num);
      const viewport = page.getViewport({ scale: 1.5 });
      const renderCv = document.getElementById('pdfRenderCanvas');
      const selectCv = document.getElementById('pdfSelectCanvas');
      if (!renderCv || !selectCv) return;

      renderCv.width = viewport.width;
      renderCv.height = viewport.height;
      selectCv.width = viewport.width;
      selectCv.height = viewport.height;

      await page.render({ canvasContext: renderCv.getContext('2d'), viewport: viewport }).promise;

      cropRect = null;
      document.getElementById('btnPdfUseCrop').disabled = true;
      document.getElementById('pdfPageLabel').textContent = 'Página ' + pageNum + ' de ' + pdfDoc.numPages;
      document.getElementById('btnPdfPrev').disabled = pageNum <= 1;
      document.getElementById('btnPdfNext').disabled = pageNum >= pdfDoc.numPages;
    }

    function drawSelectionOverlay() {
      const selectCv = document.getElementById('pdfSelectCanvas');
      if (!selectCv) return;
      const ctx = selectCv.getContext('2d');
      ctx.clearRect(0, 0, selectCv.width, selectCv.height);
      if (!cropRect) return;
      ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.fillRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
      ctx.strokeRect(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
    }

    window.pdfjsLib.getDocument({ data: bytes }).promise.then(function (doc) {
      pdfDoc = doc;
      renderPage(1);

      document.getElementById('btnPdfPrev').addEventListener('click', function () {
        if (pageNum > 1) { pageNum -= 1; renderPage(pageNum); }
      });
      document.getElementById('btnPdfNext').addEventListener('click', function () {
        if (pageNum < pdfDoc.numPages) { pageNum += 1; renderPage(pageNum); }
      });

      const selectCv = document.getElementById('pdfSelectCanvas');
      let dragging = false;
      let startX = 0, startY = 0;

      function toCanvasCoords(ev) {
        const rect = selectCv.getBoundingClientRect();
        return {
          x: (ev.clientX - rect.left) * (selectCv.width / rect.width),
          y: (ev.clientY - rect.top) * (selectCv.height / rect.height)
        };
      }

      selectCv.addEventListener('pointerdown', function (ev) {
        dragging = true;
        const p = toCanvasCoords(ev);
        startX = p.x; startY = p.y;
        cropRect = { x: startX, y: startY, w: 0, h: 0 };
        selectCv.setPointerCapture(ev.pointerId);
      });

      selectCv.addEventListener('pointermove', function (ev) {
        if (!dragging) return;
        const p = toCanvasCoords(ev);
        cropRect = {
          x: Math.min(startX, p.x),
          y: Math.min(startY, p.y),
          w: Math.abs(p.x - startX),
          h: Math.abs(p.y - startY)
        };
        drawSelectionOverlay();
      });

      selectCv.addEventListener('pointerup', function () {
        dragging = false;
        const valid = cropRect && cropRect.w > 24 && cropRect.h > 24;
        document.getElementById('btnPdfUseCrop').disabled = !valid;
      });

      document.getElementById('btnPdfUseCrop').addEventListener('click', function () {
        if (!cropRect || cropRect.w < 24 || cropRect.h < 24) return;
        const renderCv = document.getElementById('pdfRenderCanvas');
        const targetW = Math.min(540, Math.round(cropRect.w));
        const scale = targetW / cropRect.w;
        const targetH = Math.round(cropRect.h * scale);

        const outCv = document.createElement('canvas');
        outCv.width = targetW;
        outCv.height = targetH;
        const outCtx = outCv.getContext('2d');
        outCtx.fillStyle = '#FFFFFF';
        outCtx.fillRect(0, 0, targetW, targetH);
        outCtx.drawImage(renderCv, cropRect.x, cropRect.y, cropRect.w, cropRect.h, 0, 0, targetW, targetH);

        targetQuestion.figura_imagen = outCv.toDataURL('image/jpeg', 0.84);
        targetQuestion.figura_svg = '';
        window.API.closeModal();
        window.API.toast('Figura recortada e insertada en el ítem.', 'success');
        renderWizardStep3();
      });
    }).catch(function (err) {
      window.API.toast('No se pudo abrir el PDF para recorte: ' + err.message, 'error');
    });
  }

  function openEscenaFigurePicker_(onSelect) {
    const lib = window.ESCENA_LIBRARY || [];
    const cats = window.ESCENA_CATEGORIES || [];
    let selectedCat = 'all';
    let query = '';

    function renderPicker() {
      const esc = window.API.escapeHtml;
      const filtered = lib.filter(function (it) {
        if (selectedCat !== 'all' && it.category !== selectedCat) return false;
        if (!query) return true;
        return (it.name + ' ' + it.tags + ' ' + it.category).toLowerCase().indexOf(query.toLowerCase()) !== -1;
      });

      const html = `
        <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <input id="pickerSearchInput" type="search" class="form-control" style="flex:1;min-width:180px;" placeholder="Buscar figura (ej: manzana, corazón, lápiz, pez, sol...)" value="${esc(query)}" />
          <select id="pickerCatSelect" class="form-select" style="width:200px;">
            ${cats.map(function (c) {
              return `<option value="${esc(c.id)}" ${c.id === selectedCat ? 'selected' : ''}>${esc(c.name)}</option>`;
            }).join('')}
          </select>
          <button id="btnPickerClear" type="button" class="btn btn-outline btn-sm">Sin figura</button>
        </div>
        <div class="escena-picker-grid">
          ${filtered.map(function (it) {
            return `
              <button type="button" class="escena-picker-btn" data-eeid="ee:${esc(it.id)}">
                ${window.renderEscenaIconSvg(it.id, 42)}
                <span>${esc(it.name)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;

      window.API.openModal('Elegir figura de EscenaEscolar', html);

      const searchEl = document.getElementById('pickerSearchInput');
      if (searchEl) {
        searchEl.focus();
        searchEl.setSelectionRange(searchEl.value.length, searchEl.value.length);
        searchEl.addEventListener('input', function () {
          query = searchEl.value;
          renderPicker();
        });
      }
      const catEl = document.getElementById('pickerCatSelect');
      if (catEl) {
        catEl.addEventListener('change', function () {
          selectedCat = catEl.value;
          renderPicker();
        });
      }
      document.getElementById('btnPickerClear').addEventListener('click', function () {
        window.API.closeModal();
        onSelect('');
      });
      document.querySelectorAll('.escena-picker-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const val = btn.getAttribute('data-eeid');
          window.API.closeModal();
          onSelect(val);
        });
      });
    }

    renderPicker();
  }

  function openEscenaEscolarModal_(targetQuestion) {
    const existing = document.getElementById('escenaEmbedOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'escenaEmbedOverlay';
    overlay.className = 'escena-embed-overlay';
    overlay.innerHTML = `<iframe class="escena-embed-frame" src="./escenaescolar.html?embed=1" title="EscenaEscolar — Editor de dibujos"></iframe>`;
    document.body.appendChild(overlay);

    function onMsg(ev) {
      if (!ev || !ev.data || typeof ev.data !== 'object') return;
      if (ev.data.type === 'ESCENA_INSERT_SVG' && ev.data.svg) {
        targetQuestion.figura_svg = window.API.sanitizeSvg(ev.data.svg);
        targetQuestion.figura_imagen = '';
        cleanup();
        window.API.toast('Dibujo de EscenaEscolar insertado en el ítem.', 'success');
        renderWizardStep3();
      } else if (ev.data.type === 'ESCENA_CLOSE') {
        cleanup();
      }
    }

    function cleanup() {
      window.removeEventListener('message', onMsg);
      overlay.remove();
    }

    window.addEventListener('message', onMsg);
  }

  function openPhonePreviewModal(evalObj) {
    const preguntas = (evalObj && evalObj.mazo && Array.isArray(evalObj.mazo.preguntas)) ? evalObj.mazo.preguntas : [];
    if (preguntas.length === 0) {
      window.API.toast('Esta evaluación aún no tiene ítems para previsualizar.', 'warning');
      return;
    }

    let previewIdx = 0;
    let previewInclusive = false;
    let revealAnswers = false;

    function renderPreviewInsideModal() {
      const q = preguntas[previewIdx];
      const esc = window.API.escapeHtml;
      const typeLabel = window.APP_CONFIG.ITEM_TYPE_LABELS[q.tipo] || q.tipo;

      let bodyItemsHtml = '';
      if (q.tipo === 'relacionar') {
        const pares = q.pares || [];
        bodyItemsHtml = `
          <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;opacity:0.72;margin-bottom:6px;">1. Conceptos</div>
          ${pares.map(function (p, i) {
            const vis = (p.imagen && String(p.imagen).startsWith('data:image/'))
              ? `<img src="${esc(p.imagen)}" alt="" style="width:28px;height:28px;border-radius:6px;object-fit:cover;" />`
              : (p.icono ? window.API.renderVisualIconHtml(p.icono, 28) : '');
            return `
              <div class="phone-preview-opt ${revealAnswers ? 'reveal-ok' : ''}">
                ${vis}
                <div style="flex:1;">
                  <strong>${esc(p.concepto)}</strong>
                  ${revealAnswers ? `<div style="font-size:0.8rem;opacity:0.9;">→ ${esc(p.definicion)}</div>` : ''}
                </div>
                ${revealAnswers ? `<span class="badge badge-info">${i + 1}</span>` : ''}
              </div>
            `;
          }).join('')}
          ${!revealAnswers ? `
            <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;opacity:0.72;margin:10px 0 6px;">2. Ideas o definiciones a unir</div>
            ${pares.map(function (p) {
              return `<div class="phone-preview-opt"><span>${esc(p.definicion)}</span></div>`;
            }).join('')}
          ` : ''}
        `;
      } else if (q.tipo === 'completar') {
        bodyItemsHtml = `
          <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;opacity:0.72;margin-bottom:4px;">Banco de fichas tocables</div>
          <div class="phone-preview-chip-bank">
            ${(q.opciones || []).map(function (o) {
              const ico = o.icono ? window.API.renderVisualIconHtml(o.icono, 22) : '';
              return `<span class="phone-preview-chip ${revealAnswers && o.es_correcta ? 'reveal-ok' : ''}">${ico}${esc(o.texto)}</span>`;
            }).join('')}
          </div>
        `;
      } else if (q.vista_tarjetas_visuales && (q.tipo === 'termino_excluido' || q.tipo === 'multiacierto')) {
        bodyItemsHtml = `
          <div class="phone-preview-visual-grid">
            ${(q.opciones || []).map(function (o) {
              const art = o.icono ? window.API.renderVisualIconHtml(o.icono, 48) : '';
              return `
                <div class="phone-preview-visual-card ${revealAnswers && o.es_correcta ? 'reveal-ok' : ''}">
                  ${art ? `<div style="background:#fff;border-radius:10px;padding:6px;border:1px solid #cbd5e1;">${art}</div>` : ''}
                  <span>${esc(o.texto)}</span>
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else {
        bodyItemsHtml = (q.opciones || []).map(function (o) {
          const ico = (q.tipo !== 'verdadero_falso' && o.icono) ? window.API.renderVisualIconHtml(o.icono, 24) : '';
          return `
            <div class="phone-preview-opt ${revealAnswers && o.es_correcta ? 'reveal-ok' : ''}">
              <span>${revealAnswers && o.es_correcta ? '✓' : '○'}</span>
              ${ico}
              <span>${esc(o.texto)}</span>
            </div>
          `;
        }).join('');
      }

      const html = `
        <div class="phone-preview-toolbar">
          <div style="font-size:0.85rem;font-weight:700;color:var(--brand-primary);">
            Ítem ${previewIdx + 1} de ${preguntas.length}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="btnPrevToggleSkin" type="button" class="btn btn-outline btn-sm">
              ${previewInclusive ? 'Ver modo estándar' : 'Ver Skin Inclusiva'}
            </button>
            <button id="btnPrevReveal" type="button" class="btn btn-outline btn-sm">
              ${revealAnswers ? 'Ocultar respuestas' : 'Ver correctas y feedback'}
            </button>
          </div>
        </div>

        <div class="phone-preview-shell">
          <div class="phone-preview-screen ${previewInclusive ? 'inclusive' : ''}">
            <div style="display:flex;justify-content:space-between;font-size:0.76rem;opacity:0.85;">
              <span>${esc(evalObj.curso)} · ${esc(evalObj.asignatura)}</span>
              <span>Pregunta ${previewIdx + 1}/${preguntas.length}</span>
            </div>

            <div class="phone-preview-card">
              <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;opacity:0.75;margin-bottom:6px;">${esc(typeLabel)}</div>
              <div style="font-weight:700;font-size:0.98rem;margin-bottom:10px;">${esc(q.enunciado)}</div>
              ${window.API.renderFigureHtml(q)}
              <div style="margin-top:10px;">${bodyItemsHtml}</div>
              ${revealAnswers ? `
                <div style="margin-top:10px;padding:10px;border-radius:10px;background:rgba(34,197,94,0.16);border:1px solid #4ADE80;font-size:0.8rem;">
                  <strong>Refuerzo positivo:</strong> ${esc(q.feedback_acierto_general || '')}
                  ${q.referencia_guia ? `<div style="margin-top:4px;"><strong>Guía:</strong> ${esc(q.referencia_guia)}</div>` : ''}
                </div>
              ` : ''}
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;gap:10px;margin-top:14px;">
          <button id="btnPrevItem" type="button" class="btn btn-outline" ${previewIdx === 0 ? 'disabled' : ''}>← Anterior</button>
          <button id="btnNextItem" type="button" class="btn btn-primary" ${previewIdx >= preguntas.length - 1 ? 'disabled' : ''}>Siguiente →</button>
        </div>
      `;

      window.API.openModal('Vista previa en teléfono: ' + evalObj.titulo, html);
      const modalBody = document.getElementById('globalModalBody');
      window.API.renderMath(modalBody);

      document.getElementById('btnPrevToggleSkin').addEventListener('click', function () {
        previewInclusive = !previewInclusive;
        renderPreviewInsideModal();
      });
      document.getElementById('btnPrevReveal').addEventListener('click', function () {
        revealAnswers = !revealAnswers;
        renderPreviewInsideModal();
      });
      document.getElementById('btnPrevItem').addEventListener('click', function () {
        if (previewIdx > 0) { previewIdx -= 1; renderPreviewInsideModal(); }
      });
      document.getElementById('btnNextItem').addEventListener('click', function () {
        if (previewIdx < preguntas.length - 1) { previewIdx += 1; renderPreviewInsideModal(); }
      });
    }

    renderPreviewInsideModal();
  }

  /* ==========================================================================
   * PANEL DE MONITOREO DOCENTE + INFORME INDIVIDUAL IMPRIMIBLE
   * ========================================================================== */

  function renderMonitoringShell() {
    const main = document.getElementById('teacherMain');
    const esc = window.API.escapeHtml;
    const cursos = state.perfil.cursos || [];
    const asignaturas = state.perfil.asignaturas || [];

    main.innerHTML = `
      <div class="card" style="margin-bottom:18px;">
        <h2 style="margin-top:0;color:var(--brand-primary);">Panel de Monitoreo por Curso y Asignatura</h2>
        <div class="form-grid-3" style="align-items:end;">
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label" for="monCurso">Curso</label>
            <select id="monCurso" class="form-select">
              ${cursos.map(function (c) {
                return `<option value="${esc(c)}" ${c === state.monitoringFilters.curso ? 'selected' : ''}>${esc(c)}</option>`;
              }).join('')}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label" for="monAsignatura">Asignatura</label>
            <select id="monAsignatura" class="form-select">
              ${asignaturas.map(function (a) {
                return `<option value="${esc(a)}" ${a === state.monitoringFilters.asignatura ? 'selected' : ''}>${esc(a)}</option>`;
              }).join('')}
            </select>
          </div>
          <div>
            <button id="btnLoadMonitoring" type="button" class="btn btn-primary btn-block">Consultar resultados</button>
          </div>
        </div>
      </div>

      <div id="monitoringResultsArea"></div>
    `;

    document.getElementById('btnLoadMonitoring').addEventListener('click', function () {
      state.monitoringFilters.curso = document.getElementById('monCurso').value;
      state.monitoringFilters.asignatura = document.getElementById('monAsignatura').value;
      state.monitoringFilters.eval_id = '';
      fetchMonitoringData();
    });

    fetchMonitoringData();
  }

  async function fetchMonitoringData() {
    const area = document.getElementById('monitoringResultsArea');
    if (!area) return;
    try {
      const data = await window.API.post('get_teacher_monitoring', {
        correoDocente: state.session.correo,
        curso: state.monitoringFilters.curso,
        asignatura: state.monitoringFilters.asignatura,
        eval_id: state.monitoringFilters.eval_id || ''
      }, { loadingText: 'Consolidando indicadores del curso...' });

      state.monitoringData = data;
      renderMonitoringResults(data);
    } catch (err) {
      window.API.toast(err.message, 'error');
      area.innerHTML = `<div class="alert alert-danger">${window.API.escapeHtml(err.message)}</div>`;
    }
  }

  function renderMonitoringResults(data) {
    const area = document.getElementById('monitoringResultsArea');
    const esc = window.API.escapeHtml;
    const r = data.resumen_global;
    const totalAttempts = Math.max(1, r.total_intentos);
    const pctComp = Math.round((r.evaluaciones_completadas / totalAttempts) * 100);
    const pctInc = Math.round((r.evaluaciones_incompletas / totalAttempts) * 100);

    area.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Estudiantes participantes</div>
          <div class="kpi-value">${r.estudiantes_participantes}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Intentos registrados</div>
          <div class="kpi-value">${r.total_intentos}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Promedio de intentos</div>
          <div class="kpi-value">${r.promedio_intentos_por_estudiante}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Puntaje promedio / máximo</div>
          <div class="kpi-value">${r.puntaje_promedio} <span style="font-size:1rem;color:var(--text-muted);">/ ${r.puntaje_maximo}</span></div>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <h3 style="margin-top:0;color:var(--brand-primary);">Distribución global de evaluaciones</h3>
        <div class="bar-chart-row">
          <div class="bar-chart-meta"><span>Evaluaciones COMPLETADAS</span><strong>${r.evaluaciones_completadas} (${pctComp}%)</strong></div>
          <div class="bar-chart-track"><div class="bar-chart-fill success" style="width:${pctComp}%"></div></div>
        </div>
        <div class="bar-chart-row">
          <div class="bar-chart-meta"><span>Evaluaciones INCOMPLETAS</span><strong>${r.evaluaciones_incompletas} (${pctInc}%)</strong></div>
          <div class="bar-chart-track"><div class="bar-chart-fill warning" style="width:${pctInc}%"></div></div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top:0;color:var(--brand-primary);">Detalle individual por estudiante</h3>
        ${data.estudiantes.length === 0 ? `
          <p style="color:var(--text-muted);">Aún no se registran intentos de estudiantes para este curso y asignatura.</p>
        ` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  <th>Accesos</th>
                  <th>Intentos</th>
                  <th>Completadas / Incompletas</th>
                  <th>Mejor puntaje / Logro</th>
                  <th>Reconocimientos</th>
                  <th>Décimas obtenidas</th>
                  <th>Informe</th>
                </tr>
              </thead>
              <tbody>
                ${data.estudiantes.map(function (st, idx) {
                  const premiosTxt = [];
                  if (st.medallas_oro > 0) premiosTxt.push('🥇 ' + st.medallas_oro + ' Oro');
                  if (st.medallas_plata > 0) premiosTxt.push('🥈 ' + st.medallas_plata + ' Plata');
                  if (st.estrellas > 0) premiosTxt.push('⭐ ' + st.estrellas);
                  return `
                    <tr>
                      <td><strong>${esc(st.nombre)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${esc(st.correo)}</div></td>
                      <td>${st.accesos}</td>
                      <td>${st.intentos}</td>
                      <td><span class="badge badge-success">${st.completadas}</span> / <span class="badge badge-warning">${st.incompletas}</span></td>
                      <td><strong>${st.puntaje_maximo} pts</strong> <span class="badge badge-info">${st.mejor_porcentaje || 0}%</span></td>
                      <td style="font-size:0.84rem;">${premiosTxt.length ? premiosTxt.join(' · ') : 'En progreso'}</td>
                      <td>${st.decimas_obtenidas > 0 ? `<span class="badge badge-warning">+${st.decimas_obtenidas} déc.</span>` : '0'}</td>
                      <td><button type="button" class="btn btn-outline btn-sm btn-print-student" data-idx="${idx}">Imprimir informe individual</button></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    area.querySelectorAll('.btn-print-student').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const st = data.estudiantes[parseInt(btn.getAttribute('data-idx'), 10)];
        if (st) printIndividualStudentReport(st, data);
      });
    });
  }

  function printIndividualStudentReport(st, data) {
    const esc = window.API.escapeHtml;
    const html = `
      <div class="print-letterhead">
        <div>
          <h1>${esc(window.APP_CONFIG.INSTITUTION_NAME)}</h1>
          <p>Informe Individual de Evaluación Formativa (Uso Pedagógico / Entrevista Apoderados / UTP)</p>
        </div>
        <div style="text-align:right;font-size:9pt;">
          <strong>Fecha de emisión:</strong><br/>${esc(window.API.formatDate(new Date().toISOString()))}
        </div>
      </div>

      <div class="print-meta-box">
        <div><strong>Estudiante:</strong> ${esc(st.nombre)}</div>
        <div><strong>Correo:</strong> ${esc(st.correo)}</div>
        <div><strong>Curso:</strong> ${esc(data.curso)}</div>
        <div><strong>Asignatura:</strong> ${esc(data.asignatura)}</div>
        <div><strong>Docente responsable:</strong> ${esc(state.perfil.nombre)}</div>
        <div><strong>Total de accesos:</strong> ${st.accesos}</div>
      </div>

      <h2 class="print-section-title">1. Resumen de desempeño formativo</h2>
      <table class="print-table">
        <thead>
          <tr>
            <th>Intentos realizados</th>
            <th>Completadas</th>
            <th>Incompletas</th>
            <th>Mejor puntaje (% logro)</th>
            <th>Reconocimientos</th>
            <th>Décimas obtenidas</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${st.intentos}</td>
            <td>${st.completadas}</td>
            <td>${st.incompletas}</td>
            <td><strong>${st.puntaje_maximo} pts (${st.mejor_porcentaje || 0}%)</strong></td>
            <td>Oro: ${st.medallas_oro || 0} · Plata: ${st.medallas_plata || 0} · Estrellas: ${st.estrellas || 0}</td>
            <td><strong>+${st.decimas_obtenidas || 0} décimas</strong></td>
          </tr>
        </tbody>
      </table>

      <h2 class="print-section-title">2. Áreas y contenidos sugeridos para reforzar</h2>
      ${st.areas_reforzar && st.areas_reforzar.length ? `
        <table class="print-table">
          <thead><tr><th>Contenido / Referencia de guía con mayor dificultad</th><th>Errores registrados</th></tr></thead>
          <tbody>
            ${st.areas_reforzar.map(function (a) {
              return `<tr><td>${esc(a.tema)}</td><td>${a.fallos}</td></tr>`;
            }).join('')}
          </tbody>
        </table>
      ` : '<p>No se registran errores reiterados en los intentos realizados.</p>'}

      <h2 class="print-section-title">3. Historial cronológico de intentos</h2>
      <table class="print-table">
        <thead><tr><th>Fecha</th><th>Evaluación</th><th>Estado</th><th>Aciertos</th><th>Errores</th><th>Puntaje</th></tr></thead>
        <tbody>
          ${(st.historial_intentos || []).map(function (h) {
            return `<tr>
              <td>${esc(window.API.formatDate(h.fecha))}</td>
              <td>${esc(h.titulo_eval)}</td>
              <td>${esc(h.estado)}</td>
              <td>${h.aciertos}</td>
              <td>${h.errores}</td>
              <td><strong>${h.puntaje} pts</strong></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>

      <div class="print-signatures">
        <div class="print-sign-line">Firma Docente (${esc(state.perfil.nombre)})</div>
        <div class="print-sign-line">Firma Apoderado / UTP</div>
      </div>
    `;

    window.API.printHtml(html);
  }

  return {
    mount: mount
  };
})();
