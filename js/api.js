/**
 * API.JS — Cliente HTTP hacia Google Apps Script (sin preflight CORS) + utilidades UI
 */
window.API = (function () {
  const STORAGE_URL_KEY = 'efg_gas_webapp_url';

  function getBaseUrl() {
    const fromConfig = (window.APP_CONFIG && window.APP_CONFIG.GAS_WEBAPP_URL || '').trim();
    if (fromConfig) return fromConfig;
    return (localStorage.getItem(STORAGE_URL_KEY) || '').trim();
  }

  function setOverrideUrl(url) {
    const clean = String(url || '').trim();
    if (clean) {
      localStorage.setItem(STORAGE_URL_KEY, clean);
    } else {
      localStorage.removeItem(STORAGE_URL_KEY);
    }
  }

  async function post(action, payload, options) {
    const opts = options || {};
    const url = getBaseUrl();
    if (!url) {
      throw new Error('Falta configurar la URL del Web App de Google Apps Script.');
    }

    if (!opts.silent) {
      showLoading(opts.loadingText || 'Conectando con la plataforma...');
    }

    try {
      const body = Object.assign({ action: action }, payload || {});
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(body),
        redirect: 'follow'
      });

      const rawText = await response.text();
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch (e) {
        throw new Error('El servidor no devolvió JSON válido. Verifica que la Web App de Apps Script tenga acceso "Cualquier persona".');
      }

      if (!parsed.ok) {
        throw new Error(parsed.error || 'Error al procesar la solicitud.');
      }
      return parsed.data;
    } finally {
      if (!opts.silent) {
        hideLoading();
      }
    }
  }

  async function health() {
    return post('health', {}, { silent: true });
  }

  function showLoading(message) {
    const el = document.getElementById('loadingOverlay');
    const txt = document.getElementById('loadingText');
    if (txt) txt.textContent = message || 'Procesando...';
    if (el) el.classList.remove('hidden');
  }

  function hideLoading() {
    const el = document.getElementById('loadingOverlay');
    if (el) el.classList.add('hidden');
  }

  function toast(message, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const div = document.createElement('div');
    div.className = 'toast ' + (type || 'info');
    div.textContent = String(message || '');
    container.appendChild(div);
    setTimeout(function () {
      div.remove();
    }, 4200);
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      return d.toLocaleString('es-CL', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return String(iso);
    }
  }

  function openModal(title, htmlContent) {
    const backdrop = document.getElementById('globalModal');
    const titleEl = document.getElementById('globalModalTitle');
    const bodyEl = document.getElementById('globalModalBody');
    if (!backdrop || !titleEl || !bodyEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = htmlContent;
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    const backdrop = document.getElementById('globalModal');
    if (backdrop) backdrop.classList.add('hidden');
  }

  function printHtml(html) {
    const area = document.getElementById('printArea');
    if (!area) return;
    area.innerHTML = html;
    setTimeout(function () {
      window.print();
    }, 120);
  }

  return {
    getBaseUrl: getBaseUrl,
    setOverrideUrl: setOverrideUrl,
    post: post,
    health: health,
    showLoading: showLoading,
    hideLoading: hideLoading,
    toast: toast,
    escapeHtml: escapeHtml,
    formatDate: formatDate,
    openModal: openModal,
    closeModal: closeModal,
    printHtml: printHtml
  };
})();
