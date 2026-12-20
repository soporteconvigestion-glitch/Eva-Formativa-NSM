/**
 * CONFIG.JS — Configuración pública del Frontend (GitHub Pages)
 * IMPORTANTE: Nunca guardar contraseñas ni claves privadas (Gemini/Superusuario) aquí.
 */
window.APP_CONFIG = {
  INSTITUTION_NAME: 'Colegio Nuestra Señora de las Mercedes',
  INSTITUTION_DOMAIN: 'nsmquilpue.cl',
  PLATFORM_TITLE: 'Evaluación Formativa Gamificada',

  // URL preconfigurada del Web App de Google Apps Script (termina en /exec)
  GAS_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbxF2sB3tzWRDHjoNHNzBTbGLGJyTwFaqNqtxbZ8YIF5N6DmyS7_VoXMT0U6acMZUNm8/exec',

  // Client ID OAuth Web de Google Identity Services (público)
  GOOGLE_CLIENT_ID: '1060236131046-cgt7aatfu75ivnqvhko36pjou8gakevc.apps.googleusercontent.com',

  // Catálogo de cursos (un curso por nivel, Educación Básica y Media)
  CATALOGO_CURSOS: [
    '1° Básico',
    '2° Básico',
    '3° Básico',
    '4° Básico',
    '5° Básico',
    '6° Básico',
    '7° Básico',
    '8° Básico',
    '1° Medio',
    '2° Medio',
    '3° Medio',
    '4° Medio'
  ],

  CATALOGO_ASIGNATURAS: [
    'Lenguaje y Comunicación',
    'Matemática',
    'Geometría',
    'Ciencias Naturales',
    'Historia, Geografía y Ciencias Sociales',
    'Inglés',
    'Biología',
    'Física',
    'Química',
    'Filosofía',
    'Educación Ciudadana',
    'Artes Visuales',
    'Música',
    'Tecnología',
    'Educación Física y Salud',
    'Religión / Orientación'
  ],

  ITEM_TYPE_LABELS: {
    multiacierto: 'Selección múltiple / Multiacierto',
    verdadero_falso: 'Verdadero o Falso',
    termino_excluido: 'Término excluido',
    completar: 'Completar con banco de fichas',
    relacionar: 'Relacionar conceptos'
  }
};
