/**
 * SUPERUSER.JS — Panel Superusuario (Dirección / UTP)
 * - Consolidado de docentes activos y evaluaciones creadas/publicadas por asignatura
 * - Ranking por asignatura y curso
 * - Ranking individual de estudiantes
 * - Informe global imprimible (@media print)
 */
window.SuperuserModule = (function () {
  let state = {
    session: null,
    dashboard: null
  };

  function mount(session) {
    state.session = session;
    renderShell();
    loadDashboard();
  }

  function renderShell() {
    const root = document.getElementById('appRoot');
    const esc = window.API.escapeHtml;

    root.innerHTML = `
      <div class="teacher-app">
        <header class="teacher-header">
          <div class="teacher-header-brand">
            <img src="./icons/icon.svg" alt="Insignia" style="width:38px;height:38px;" />
            <div>
              <h1>Panel Superusuario — Gestión Institucional</h1>
              <span>${esc(window.APP_CONFIG.INSTITUTION_NAME)} · ${esc(state.session.correo)}</span>
            </div>
          </div>
          <div class="teacher-header-actions">
            <button id="btnSuRefresh" type="button" class="btn btn-outline btn-sm">Actualizar datos</button>
            <button id="btnSuPrintGlobal" type="button" class="btn btn-success btn-sm">Imprimir informe global</button>
            <button id="btnSuLogout" type="button" class="btn btn-outline btn-sm">Cerrar sesión</button>
          </div>
        </header>

        <div class="teacher-container">
          <main id="suMain"></main>
        </div>
      </div>
    `;

    document.getElementById('btnSuRefresh').addEventListener('click', loadDashboard);
    document.getElementById('btnSuPrintGlobal').addEventListener('click', printGlobalReport);
    document.getElementById('btnSuLogout').addEventListener('click', function () {
      window.AuthModule.logout();
    });
  }

  async function loadDashboard() {
    const main = document.getElementById('suMain');
    try {
      const data = await window.API.post('get_superuser_dashboard', {
        superuserToken: state.session.superuserToken
      }, { loadingText: 'Consolidando indicadores institucionales...' });
      state.dashboard = data;
      renderDashboard(data);
    } catch (err) {
      window.API.toast(err.message, 'error');
      main.innerHTML = `<div class="alert alert-danger">${window.API.escapeHtml(err.message)}</div>`;
    }
  }

  function renderDashboard(data) {
    const main = document.getElementById('suMain');
    const esc = window.API.escapeHtml;
    const k = data.kpis;

    main.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Docentes activos</div>
          <div class="kpi-value">${k.total_docentes}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Evaluaciones publicadas</div>
          <div class="kpi-value">${k.total_evaluaciones_publicadas}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Estudiantes activos</div>
          <div class="kpi-value">${k.total_estudiantes_activos}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total de intentos</div>
          <div class="kpi-value">${k.total_intentos}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Tasa de completitud</div>
          <div class="kpi-value">${k.tasa_completitud_pct}%</div>
        </div>
      </div>

      <section class="card" style="margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h2 style="margin:0;color:var(--brand-primary);">Lista blanca de docentes autorizados</h2>
            <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-muted);">
              Cuando hay al menos un correo activo en esta lista, solo esos correos podrán ingresar al Portal Docente (<code>docente.html</code>).
            </p>
          </div>
          ${renderWhitelistBadge_(data.docentes_autorizados || [])}
        </div>

        <form id="whitelistAddForm" style="margin-bottom:16px;">
          <div class="form-group" style="margin-bottom:10px;">
            <label class="form-label" for="whitelistEmailsInput">Agregar uno o varios correos docentes</label>
            <textarea id="whitelistEmailsInput" class="form-textarea" style="min-height:84px;" placeholder="Pegue uno por línea o separados por coma. Ej:&#10;maria.perez@nsmquilpue.cl&#10;juan.soto@nsmquilpue.cl"></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Autorizar correos docentes</button>
        </form>

        ${(data.docentes_autorizados || []).length === 0 ? `
          <p style="color:var(--text-muted);margin:0;">Aún no hay correos en la lista blanca. Agregue aquí los correos del equipo docente para bloquear cualquier acceso no autorizado.</p>
        ` : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Correo autorizado</th>
                  <th>Referencia</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${(data.docentes_autorizados || []).map(function (item) {
                  return `
                    <tr>
                      <td><strong>${esc(item.correo)}</strong></td>
                      <td>${esc(item.nombre_referencia || '—')}</td>
                      <td><span class="badge ${item.activo ? 'badge-success' : 'badge-neutral'}">${item.activo ? 'Autorizado' : 'Desactivado'}</span></td>
                      <td>
                        <button type="button" class="btn btn-outline btn-sm btn-toggle-wl" data-mail="${esc(item.correo)}" data-next="${item.activo ? '0' : '1'}">
                          ${item.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

      <section class="card" style="margin-bottom:20px;">
        <h2 style="margin-top:0;color:var(--brand-primary);">Consolidado de docentes activos</h2>
        ${data.docentes.length === 0 ? '<p style="color:var(--text-muted);">Sin docentes registrados aún.</p>' : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Docente</th>
                  <th>Asignatura principal</th>
                  <th>Cursos</th>
                  <th>Creadas</th>
                  <th>Publicadas</th>
                  <th>Detalle por asignatura</th>
                </tr>
              </thead>
              <tbody>
                ${data.docentes.map(function (d) {
                  const porAsig = Object.keys(d.por_asignatura || {}).map(function (a) {
                    return a + ': ' + d.por_asignatura[a];
                  }).join(' · ') || '—';
                  return `
                    <tr>
                      <td><strong>${esc(d.nombre)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${esc(d.correo)}</div></td>
                      <td>${esc(d.asignatura_principal || '—')}</td>
                      <td style="font-size:0.84rem;">${esc((d.cursos || []).join(', ') || '—')}</td>
                      <td>${d.evaluaciones_creadas}</td>
                      <td><span class="badge badge-success">${d.evaluaciones_publicadas}</span></td>
                      <td style="font-size:0.82rem;">${esc(porAsig)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

      <section class="card" style="margin-bottom:20px;">
        <h2 style="margin-top:0;color:var(--brand-primary);">Ranking por asignatura y curso</h2>
        ${data.ranking_asignatura_curso.length === 0 ? '<p style="color:var(--text-muted);">Sin datos de intentos aún.</p>' : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Asignatura</th>
                  <th>Curso</th>
                  <th>Estudiantes activos</th>
                  <th>Intentos (Completadas)</th>
                  <th>Puntaje promedio</th>
                  <th>Puntaje máximo</th>
                </tr>
              </thead>
              <tbody>
                ${data.ranking_asignatura_curso.map(function (g, idx) {
                  return `
                    <tr>
                      <td><strong>${idx + 1}</strong></td>
                      <td>${esc(g.asignatura)}</td>
                      <td>${esc(g.curso)}</td>
                      <td>${g.estudiantes_activos}</td>
                      <td>${g.intentos} (${g.completadas})</td>
                      <td><strong>${g.puntaje_promedio} pts</strong></td>
                      <td>${g.puntaje_maximo} pts</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>

      <section class="card">
        <h2 style="margin-top:0;color:var(--brand-primary);">Ranking individual de estudiantes</h2>
        ${data.ranking_estudiantes.length === 0 ? '<p style="color:var(--text-muted);">Sin estudiantes con intentos registrados.</p>' : `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Estudiante</th>
                  <th>Curso</th>
                  <th>Evaluaciones distintas</th>
                  <th>Intentos (Completadas)</th>
                  <th>Puntaje acumulado (mejores intentos)</th>
                </tr>
              </thead>
              <tbody>
                ${data.ranking_estudiantes.map(function (s, idx) {
                  return `
                    <tr>
                      <td><strong>${idx + 1}</strong></td>
                      <td><strong>${esc(s.nombre)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${esc(s.correo)}</div></td>
                      <td>${esc(s.curso)}</td>
                      <td>${s.evaluaciones_distintas}</td>
                      <td>${s.intentos} (${s.completadas})</td>
                      <td><strong>${s.puntaje_total_mejores} pts</strong></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </section>
    `;

    bindWhitelistEvents();
  }

  function renderWhitelistBadge_(list) {
    const activeCount = (list || []).filter(function (x) { return x.activo; }).length;
    if (activeCount > 0) {
      return '<span class="badge badge-success">Protección ACTIVA (' + activeCount + ' docentes)</span>';
    }
    return '<span class="badge badge-warning">Lista vacía (sin restricción por lista aún)</span>';
  }

  function bindWhitelistEvents() {
    const form = document.getElementById('whitelistAddForm');
    if (form) {
      form.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const correos = (document.getElementById('whitelistEmailsInput').value || '').trim();
        if (!correos) {
          window.API.toast('Ingrese al menos un correo docente.', 'warning');
          return;
        }
        try {
          const res = await window.API.post('superuser_add_authorized_teachers', {
            superuserToken: state.session.superuserToken,
            correos: correos
          }, { loadingText: 'Guardando correos autorizados...' });
          state.dashboard.docentes_autorizados = res.docentes_autorizados;
          window.API.toast('Autorizados: ' + res.agregados + ' nuevos, ' + res.reactivados + ' reactivados.', 'success');
          renderDashboard(state.dashboard);
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    }

    document.querySelectorAll('.btn-toggle-wl').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const correo = btn.getAttribute('data-mail');
        const nextActive = btn.getAttribute('data-next') === '1';
        try {
          const res = await window.API.post('superuser_toggle_authorized_teacher', {
            superuserToken: state.session.superuserToken,
            correo: correo,
            activo: nextActive
          }, { loadingText: 'Actualizando estado del docente...' });
          state.dashboard.docentes_autorizados = res.docentes_autorizados;
          window.API.toast(nextActive ? 'Docente reactivado.' : 'Acceso docente desactivado.', 'success');
          renderDashboard(state.dashboard);
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
    });
  }

  function printGlobalReport() {
    if (!state.dashboard) {
      window.API.toast('Primero cargue los datos del panel.', 'warning');
      return;
    }
    const d = state.dashboard;
    const k = d.kpis;
    const esc = window.API.escapeHtml;

    const html = `
      <div class="print-letterhead">
        <div>
          <h1>${esc(window.APP_CONFIG.INSTITUTION_NAME)}</h1>
          <p>Informe Global Institucional — Plataforma de Evaluación Formativa</p>
        </div>
        <div style="text-align:right;font-size:9pt;">
          <strong>Fecha de emisión:</strong><br/>${esc(window.API.formatDate(d.generado_en))}
        </div>
      </div>

      <h2 class="print-section-title">1. Indicadores generales</h2>
      <table class="print-table">
        <thead>
          <tr>
            <th>Docentes activos</th>
            <th>Evaluaciones publicadas</th>
            <th>Estudiantes activos</th>
            <th>Total intentos</th>
            <th>Tasa de completitud</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${k.total_docentes}</td>
            <td>${k.total_evaluaciones_publicadas}</td>
            <td>${k.total_estudiantes_activos}</td>
            <td>${k.total_intentos}</td>
            <td>${k.tasa_completitud_pct}%</td>
          </tr>
        </tbody>
      </table>

      <h2 class="print-section-title">2. Actividad por docente</h2>
      <table class="print-table">
        <thead><tr><th>Docente</th><th>Asignatura principal</th><th>Creadas</th><th>Publicadas</th></tr></thead>
        <tbody>
          ${d.docentes.map(function (doc) {
            return `<tr>
              <td>${esc(doc.nombre)} (${esc(doc.correo)})</td>
              <td>${esc(doc.asignatura_principal || '—')}</td>
              <td>${doc.evaluaciones_creadas}</td>
              <td>${doc.evaluaciones_publicadas}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>

      <h2 class="print-section-title">3. Ranking por asignatura y curso</h2>
      <table class="print-table">
        <thead><tr><th>#</th><th>Asignatura</th><th>Curso</th><th>Estudiantes</th><th>Intentos</th><th>Promedio</th><th>Máximo</th></tr></thead>
        <tbody>
          ${d.ranking_asignatura_curso.map(function (g, i) {
            return `<tr>
              <td>${i + 1}</td>
              <td>${esc(g.asignatura)}</td>
              <td>${esc(g.curso)}</td>
              <td>${g.estudiantes_activos}</td>
              <td>${g.intentos}</td>
              <td>${g.puntaje_promedio} pts</td>
              <td>${g.puntaje_maximo} pts</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>

      <h2 class="print-section-title">4. Ranking individual de estudiantes (Top 30)</h2>
      <table class="print-table">
        <thead><tr><th>#</th><th>Estudiante</th><th>Curso</th><th>Evaluaciones</th><th>Intentos</th><th>Puntaje acumulado</th></tr></thead>
        <tbody>
          ${d.ranking_estudiantes.slice(0, 30).map(function (s, i) {
            return `<tr>
              <td>${i + 1}</td>
              <td>${esc(s.nombre)}</td>
              <td>${esc(s.curso)}</td>
              <td>${s.evaluaciones_distintas}</td>
              <td>${s.intentos}</td>
              <td><strong>${s.puntaje_total_mejores} pts</strong></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>

      <div class="print-signatures">
        <div class="print-sign-line">Dirección / Jefatura UTP</div>
        <div class="print-sign-line">Coordinación Académica</div>
      </div>
    `;

    window.API.printHtml(html);
  }

  return {
    mount: mount
  };
})();
