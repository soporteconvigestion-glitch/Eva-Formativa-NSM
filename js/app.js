/**
 * APP.JS — Inicialización PWA, enrutamiento de vistas y eventos globales
 */
window.AppRouter = (function () {
  function route() {
    const session = window.AuthModule.getSession();
    if (!session) {
      window.AuthModule.renderLogin();
      return;
    }

    if (session.rol === 'ESTUDIANTE') {
      window.StudentModule.mount(session);
    } else if (session.rol === 'DOCENTE') {
      window.TeacherModule.mount(session);
    } else if (session.rol === 'SUPERUSUARIO') {
      window.SuperuserModule.mount(session);
    } else {
      window.AuthModule.logout();
    }
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {
          // Ignorar si se abre desde file://
        });
      });
    }
  }

  function initGlobalModal() {
    const closeBtn = document.getElementById('btnCloseGlobalModal');
    const backdrop = document.getElementById('globalModal');
    if (closeBtn) {
      closeBtn.addEventListener('click', window.API.closeModal);
    }
    if (backdrop) {
      backdrop.addEventListener('click', function (ev) {
        if (ev.target === backdrop) window.API.closeModal();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initGlobalModal();
    registerServiceWorker();
    route();
  });

  return {
    route: route
  };
})();
