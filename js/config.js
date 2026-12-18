/**
 * CONFIG.JS — Configuración pública del Frontend (GitHub Pages)
 * IMPORTANTE: Nunca guardar contraseñas ni claves privadas (Gemini/Superusuario) aquí.
 */
window.APP_CONFIG = {
  INSTITUTION_NAME: 'Colegio Nuestra Señora de las Mercedes',
  PLATFORM_TITLE: 'Evaluación Formativa Gamificada',

  // URL preconfigurada del Web App de Google Apps Script (termina en /exec)
  GAS_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbxF2sB3tzWRDHjoNHNzBTbGLGJyTwFaqNqtxbZ8YIF5N6DmyS7_VoXMT0U6acMZUNm8/exec',

  // Opcional: Client ID OAuth Web de Google Identity Services (también puede venir desde health)
  GOOGLE_CLIENT_ID: '',

  // Catálogo estándar de Educación Básica y Media
  CATALOGO_CURSOS: [
    '1° Básico A', '1° Básico B',
    '2° Básico A', '2° Básico B',
    '3° Básico A', '3° Básico B',
    '4° Básico A', '4° Básico B',
    '5° Básico A', '5° Básico B',
    '6° Básico A', '6° Básico B',
    '7° Básico A', '7° Básico B',
    '8° Básico A', '8° Básico B',
    '1° Medio A', '1° Medio B',
    '2° Medio A', '2° Medio B',
    '3° Medio A', '3° Medio B',
    '4° Medio A', '4° Medio B'
  ],

  CATALOGO_ASIGNATURAS: [
    'Lenguaje y Comunicación',
    'Matemática',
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
