/**
 * AUTH.JS — Autenticación institucional (Google Identity Services + Superusuario)
 */
window.AuthModule = (function () {
  const SESSION_KEY = 'efg_session_v1';
  let activeRole = 'ESTUDIANTE';
  let serverConfig = null;

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(session) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    renderLogin();
  }

  async function renderLogin() {
    const root = document.getElementById('appRoot');
    const gasUrl = window.API.getBaseUrl();

    root.innerHTML = `
      <div class="login-screen">
        <div class="login-card">
          <div class="login-brand">
            <img src="./icons/icon.svg" alt="Insignia institucional" />
            <h1>${window.API.escapeHtml(window.APP_CONFIG.PLATFORM_TITLE)}</h1>
            <p>${window.API.escapeHtml(window.APP_CONFIG.INSTITUTION_NAME)}</p>
          </div>

          <div id="gasConfigBanner" class="config-banner ${gasUrl ? 'hidden' : ''}">
            <strong>Conexión pendiente:</strong> Pega la URL de tu Web App de Google Apps Script (<code>/exec</code>) para conectar la plataforma.
            <div style="display:flex;gap:8px;margin-top:8px;">
              <input id="gasUrlInput" type="url" class="form-control" placeholder="https://script.google.com/macros/s/.../exec" value="${window.API.escapeHtml(gasUrl)}" />
              <button id="btnSaveGasUrl" class="btn btn-primary btn-sm" type="button">Guardar</button>
            </div>
          </div>

          <div class="role-tabs" role="tablist">
            <button type="button" class="role-tab ${activeRole === 'ESTUDIANTE' ? 'active' : ''}" data-role="ESTUDIANTE">Estudiante</button>
            <button type="button" class="role-tab ${activeRole === 'DOCENTE' ? 'active' : ''}" data-role="DOCENTE">Docente</button>
            <button type="button" class="role-tab ${activeRole === 'SUPERUSUARIO' ? 'active' : ''}" data-role="SUPERUSUARIO">Superusuario</button>
          </div>

          <div id="loginRoleBody"></div>

          ${gasUrl ? `
            <div style="text-align:center;margin-top:16px;">
              <button type="button" id="btnToggleGasConfig" class="btn btn-ghost btn-sm">Cambiar URL del servidor</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    bindLoginShellEvents();
    await loadServerHealth();
    renderRoleForm();
  }

  function bindLoginShellEvents() {
    const saveBtn = document.getElementById('btnSaveGasUrl');
    if (saveBtn) {
      saveBtn.addEventListener('click', async function () {
        const val = (document.getElementById('gasUrlInput').value || '').trim();
        if (!val.startsWith('https://script.google.com/')) {
          window.API.toast('Ingresa una URL válida de Google Apps Script (https://script.google.com/.../exec).', 'warning');
          return;
        }
        window.API.setOverrideUrl(val);
        window.API.toast('URL de servidor guardada.', 'success');
        await renderLogin();
      });
    }

    const toggleBtn = document.getElementById('btnToggleGasConfig');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        const banner = document.getElementById('gasConfigBanner');
        if (banner) banner.classList.toggle('hidden');
      });
    }

    document.querySelectorAll('.role-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeRole = btn.getAttribute('data-role');
        document.querySelectorAll('.role-tab').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderRoleForm();
      });
    });
  }

  async function loadServerHealth() {
    if (!window.API.getBaseUrl()) {
      serverConfig = null;
      return;
    }
    try {
      const data = await window.API.health();
      serverConfig = data && data.config ? data.config : null;
    } catch (e) {
      serverConfig = null;
    }
  }

  function getClientId() {
    return (
      (window.APP_CONFIG && window.APP_CONFIG.GOOGLE_CLIENT_ID) ||
      (serverConfig && serverConfig.googleClientId) ||
      ''
    ).trim();
  }

  function renderRoleForm() {
    const body = document.getElementById('loginRoleBody');
    if (!body) return;

    if (activeRole === 'SUPERUSUARIO') {
      body.innerHTML = `
        <form id="superuserLoginForm">
          <div class="alert alert-info">
            Acceso restringido a Dirección / UTP / Administración. La contraseña se valida directamente en el servidor.
          </div>
          <div class="form-group">
            <label class="form-label" for="suEmail">Correo institucional (para registro de acceso)</label>
            <input id="suEmail" type="email" class="form-control" placeholder="utp@colegio.cl" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="suPassword">Contraseña de Superusuario</label>
            <input id="suPassword" type="password" class="form-control" placeholder="Ingresa la clave institucional" required />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">Ingresar al Panel Superusuario</button>
        </form>
      `;

      document.getElementById('superuserLoginForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const correo = document.getElementById('suEmail').value.trim();
        const password = document.getElementById('suPassword').value;
        try {
          const res = await window.API.post('superuser_login', { correo: correo, password: password }, { loadingText: 'Verificando credenciales...' });
          saveSession({
            rol: 'SUPERUSUARIO',
            correo: correo,
            nombre: 'Superusuario',
            superuserToken: res.token
          });
          window.AppRouter.route();
        } catch (err) {
          window.API.toast(err.message, 'error');
        }
      });
      return;
    }

    const clientId = getClientId();
    const allowedDomain = serverConfig && serverConfig.allowedDomain ? '@' + serverConfig.allowedDomain : 'tu correo institucional';
    const savedCourse = localStorage.getItem('efg_student_course') || window.APP_CONFIG.CATALOGO_CURSOS[0];

    body.innerHTML = `
      ${activeRole === 'ESTUDIANTE' ? `
        <div class="form-group">
          <label class="form-label" for="loginStudentCourse">Selecciona tu curso</label>
          <select id="loginStudentCourse" class="form-select">
            ${window.APP_CONFIG.CATALOGO_CURSOS.map(function (c) {
              return `<option value="${window.API.escapeHtml(c)}" ${c === savedCourse ? 'selected' : ''}>${window.API.escapeHtml(c)}</option>`;
            }).join('')}
          </select>
        </div>
      ` : ''}

      ${clientId ? `
        <div class="gis-container" id="gisButtonSlot"></div>
        <p class="form-hint" style="text-align:center;">Usa tu cuenta institucional (${window.API.escapeHtml(allowedDomain)}).</p>
      ` : `
        <form id="institutionalEmailForm">
          <div class="form-group">
            <label class="form-label" for="loginEmail">Correo institucional (${window.API.escapeHtml(allowedDomain)})</label>
            <input id="loginEmail" type="email" class="form-control" placeholder="nombre.apellido@colegio.cl" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="loginName">Nombre y apellido</label>
            <input id="loginName" type="text" class="form-control" placeholder="Ej: Camila Rojas" required />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">
            Ingresar como ${activeRole === 'DOCENTE' ? 'Docente' : 'Estudiante'}
          </button>
          <span class="form-hint">Cuando configures <code>GOOGLE_CLIENT_ID</code> en Apps Script aparecerá automáticamente el botón oficial "Iniciar sesión con Google".</span>
        </form>
      `}
    `;

    if (clientId) {
      initGoogleIdentityButton(clientId);
    } else {
      document.getElementById('institutionalEmailForm').addEventListener('submit', async function (ev) {
        ev.preventDefault();
        const correo = document.getElementById('loginEmail').value.trim();
        const nombre = document.getElementById('loginName').value.trim();
        await completeInstitutionalLogin({ correo: correo, nombre: nombre });
      });
    }
  }

  function initGoogleIdentityButton(clientId) {
    if (!window.google || !window.google.accounts || !window.google.accounts.id) {
      setTimeout(function () {
        if (document.getElementById('gisButtonSlot')) {
          initGoogleIdentityButton(clientId);
        }
      }, 300);
      return;
    }

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: function (response) {
        if (response && response.credential) {
          completeInstitutionalLogin({ idToken: response.credential });
        }
      }
    });

    const slot = document.getElementById('gisButtonSlot');
    if (slot) {
      window.google.accounts.id.renderButton(slot, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'signin_with',
        locale: 'es'
      });
    }
  }

  async function completeInstitutionalLogin(credentials) {
    try {
      const courseEl = document.getElementById('loginStudentCourse');
      const curso = courseEl ? courseEl.value : '';
      if (activeRole === 'ESTUDIANTE' && curso) {
        localStorage.setItem('efg_student_course', curso);
      }

      const data = await window.API.post('auth_verify', Object.assign({
        rol: activeRole,
        curso: curso
      }, credentials), { loadingText: 'Validando cuenta institucional...' });

      saveSession({
        rol: activeRole,
        correo: data.correo,
        nombre: data.nombre,
        picture: data.picture || '',
        curso: curso,
        docenteRegistrado: Boolean(data.docenteRegistrado),
        perfilDocente: data.perfilDocente || null
      });

      window.AppRouter.route();
    } catch (err) {
      window.API.toast(err.message, 'error');
    }
  }

  return {
    getSession: getSession,
    saveSession: saveSession,
    logout: logout,
    renderLogin: renderLogin
  };
})();
