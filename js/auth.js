/**
 * AUTH.JS — Autenticación institucional separada por portal
 * - Portal Estudiante (index.html): solo acceso Estudiante (sin pestañas de Docente/Superusuario)
 * - Portal Docente (docente.html): acceso Docente y Superusuario (validado por dominio/servidor)
 * - Sin recuadros técnicos de configuración de URL visibles para usuarios finales
 */
window.AuthModule = (function () {
  const SESSION_KEY = 'efg_session_v1';
  const portalMode = (window.PORTAL_MODE || 'ESTUDIANTE').toUpperCase();
  let activeRole = portalMode === 'DOCENTE' ? 'DOCENTE' : 'ESTUDIANTE';
  let serverConfig = null;

  function getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Evitar mezclar sesión de otro portal
      if (portalMode === 'ESTUDIANTE' && parsed.rol !== 'ESTUDIANTE') return null;
      if (portalMode === 'DOCENTE' && parsed.rol === 'ESTUDIANTE') return null;
      return parsed;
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
    const esc = window.API.escapeHtml;
    const isTeacherPortal = portalMode === 'DOCENTE';

    root.innerHTML = `
      <div class="login-screen">
        <div class="login-card">
          <div class="login-brand">
            <img src="./icons/icon.svg" alt="Insignia institucional" />
            <h1>${isTeacherPortal ? 'Portal Docente y Dirección' : esc(window.APP_CONFIG.PLATFORM_TITLE)}</h1>
            <p>${esc(window.APP_CONFIG.INSTITUTION_NAME)}</p>
            <div style="margin-top:10px;">
              <span class="badge ${isTeacherPortal ? 'badge-info' : 'badge-success'}">
                ${isTeacherPortal ? 'Acceso exclusivo equipo docente y UTP' : 'Acceso Estudiantes'}
              </span>
            </div>
          </div>

          ${isTeacherPortal ? `
            <div class="role-tabs" style="grid-template-columns:repeat(2,1fr);" role="tablist">
              <button type="button" class="role-tab ${activeRole === 'DOCENTE' ? 'active' : ''}" data-role="DOCENTE">Docente</button>
              <button type="button" class="role-tab ${activeRole === 'SUPERUSUARIO' ? 'active' : ''}" data-role="SUPERUSUARIO">Superusuario</button>
            </div>
          ` : ''}

          <div id="loginRoleBody"></div>
        </div>
      </div>
    `;

    document.querySelectorAll('.role-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeRole = btn.getAttribute('data-role');
        document.querySelectorAll('.role-tab').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderRoleForm();
      });
    });

    await loadServerHealth();
    renderRoleForm();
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

  function getExpectedDomainHint() {
    const fallbackDomain = (window.APP_CONFIG && window.APP_CONFIG.INSTITUTION_DOMAIN) || 'nsmquilpue.cl';
    if (!serverConfig) return '@' + fallbackDomain;
    if (activeRole === 'DOCENTE' && serverConfig.teacherDomain) {
      return '@' + serverConfig.teacherDomain;
    }
    if (activeRole === 'ESTUDIANTE' && serverConfig.studentDomain) {
      return '@' + serverConfig.studentDomain;
    }
    if (serverConfig.allowedDomain) {
      return '@' + serverConfig.allowedDomain;
    }
    return '@' + fallbackDomain;
  }

  function renderRoleForm() {
    const body = document.getElementById('loginRoleBody');
    if (!body) return;
    const esc = window.API.escapeHtml;

    if (activeRole === 'SUPERUSUARIO') {
      body.innerHTML = `
        <form id="superuserLoginForm">
          <div class="alert alert-info">
            Acceso restringido a Dirección y UTP. La contraseña se valida de forma segura en el servidor.
          </div>
          <div class="form-group">
            <label class="form-label" for="suEmail">Correo institucional</label>
            <input id="suEmail" type="email" class="form-control" placeholder="utp@nsmquilpue.cl" required />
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
    const domainHint = getExpectedDomainHint();
    const savedCourse = localStorage.getItem('efg_student_course') || window.APP_CONFIG.CATALOGO_CURSOS[0];
    const exampleEmail = domainHint.startsWith('@')
      ? ('nombre.apellido' + domainHint)
      : 'nombre.apellido@nsmquilpue.cl';

    body.innerHTML = `
      ${activeRole === 'ESTUDIANTE' ? `
        <div class="form-group">
          <label class="form-label" for="loginStudentCourse">Selecciona tu curso</label>
          <select id="loginStudentCourse" class="form-select">
            ${window.APP_CONFIG.CATALOGO_CURSOS.map(function (c) {
              return `<option value="${esc(c)}" ${c === savedCourse ? 'selected' : ''}>${esc(c)}</option>`;
            }).join('')}
          </select>
        </div>
      ` : ''}

      ${clientId ? `
        <div class="gis-container" id="gisButtonSlot"></div>
        <p class="form-hint" style="text-align:center;">Inicia sesión con tu cuenta institucional (${esc(domainHint)}).</p>
      ` : `
        <form id="institutionalEmailForm">
          <div class="form-group">
            <label class="form-label" for="loginEmail">Correo institucional (${esc(domainHint)})</label>
            <input id="loginEmail" type="email" class="form-control" placeholder="${esc(exampleEmail)}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="loginName">Nombre y apellido</label>
            <input id="loginName" type="text" class="form-control" placeholder="Ej: Camila Rojas" required />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">
            ${activeRole === 'DOCENTE' ? 'Ingresar al Panel Docente' : 'Comenzar'}
          </button>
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
