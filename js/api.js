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

  function renderMath(el) {
    if (!el || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true }
        ],
        throwOnError: false
      });
    } catch (e) {
      // Ignorar errores de parseo en texto libre
    }
  }

  function sanitizeSvg(raw) {
    const str = String(raw || '').trim();
    if (!str || str.toLowerCase().indexOf('<svg') === -1) return '';
    return str
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
      .replace(/javascript:/gi, '')
      .trim();
  }

  function renderVisualIconHtml(rawIcon, sizePx) {
    const str = String(rawIcon || '').trim();
    if (!str) return '';
    if (typeof window.renderEscenaIconSvg === 'function') {
      const svg = window.renderEscenaIconSvg(str, sizePx || 30);
      if (svg) return svg;
    }
    return '<span class="opt-visual-icon">' + escapeHtml(str) + '</span>';
  }

  function renderFigureHtml(q) {
    if (!q) return '';
    if (q.figura_imagen && String(q.figura_imagen).startsWith('data:image/')) {
      return '<div class="figure-stage"><img src="' + escapeHtml(q.figura_imagen) + '" alt="Figura del ítem" /></div>';
    }
    const cleanSvg = sanitizeSvg(q.figura_svg || '');
    if (cleanSvg) {
      return '<div class="figure-stage">' + cleanSvg + '</div>';
    }
    return '';
  }

  function compressImageFile(file, maxWidth) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('No se pudo leer la imagen.')); };
      reader.onload = function (ev) {
        const img = new Image();
        img.onerror = function () { reject(new Error('El archivo no es una imagen válida.')); };
        img.onload = function () {
          const targetW = Math.min(maxWidth || 540, img.width);
          const scale = targetW / img.width;
          const targetH = Math.round(img.height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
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
    printHtml: printHtml,
    renderMath: renderMath,
    sanitizeSvg: sanitizeSvg,
    renderVisualIconHtml: renderVisualIconHtml,
    renderFigureHtml: renderFigureHtml,
    compressImageFile: compressImageFile
  };
})();
