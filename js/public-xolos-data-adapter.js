/**
 * @file public-xolos-data-adapter.js
 * Contractual data adapter for public Xolos Ramírez information.
 *
 * Implements the Public Xolos Data Adapter abstraction frozen in XR-AC0 Revision B.
 * Serves as the authoritative source-of-truth for WebMCP tools and agent consumption.
 *
 * INVARIANTS:
 * - Strictly PUBLIC_READ_ONLY.
 * - Zero PII (no customer names, private phone numbers, physical kennel addresses, or buyer notes).
 * - Zero private pricing disclosure (getPriceProcessInformation explains ethical breeding philosophy
 *   and protocol without exposing numerical price tags).
 * - Deterministic outputs for the same Mexico City calendar date.
 */

import { profileAge } from './profile-age.js';

export const CANONICAL_PUBLIC_BIRTH_DATES = {
  miyahuatl: '2026-12-17',
  tlilli: '2026-12-17',
  ayauhtli: '2026-12-17',
  ometochtli: '2026-12-02',
  michina: '2026-10-20',
  xochitl: '2026-07-04',
  tonalli: '2026-07-06',
  tlilxochitl: '2026-08-03',
  xilonen: '2026-07-16',
  iztli: '2026-07-14',
  tlatoani: '2026-10-13',
  tlaxcalli: '2026-10-13',
  yolotl: '2026-10-16',
  iztac: '2026-10-16',
  nochtli: '2026-10-12',
  chok: '2026-10-12',
  xolotlquetzalli: '2026-10-19',
  xihuitl: '2026-11-03'
};

/**
 * Validates that a profile does not synthesize an exact birthDate when only
 * an approximate age (e.g. "1 mes", "recién nacido") is publicly published.
 * @param {Object} profile
 * @returns {{ valid: boolean, error?: string }}
 */
export function validatePublicAgeIntegrity(profile) {
  if (profile && profile.birthDate) {
    const canonicalDate = CANONICAL_PUBLIC_BIRTH_DATES[profile.id];
    if (!canonicalDate || canonicalDate !== profile.birthDate) {
      return {
        valid: false,
        error: `Profile "${profile.id}" specifies synthetic or unverified birthDate "${profile.birthDate}". Public approximate age must not be substituted with synthetic exact dates.`
      };
    }
  }
  return { valid: true };
}

const LEGACY_PUBLIC_PROFILE_ALIASES = Object.freeze({ oce: 'iztli' });

const birthDateFormat = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeZone: 'UTC' });

export const CANONICAL_PUBLIC_XOLOS = [
  {
    id: 'michina',
    name: 'Michina Ramirez',
    status: 'reserved',
    variety: 'hairless',
    size: 'miniature',
    gender: 'female',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.michina,
    personalitySummary: 'Su personalidad se irá conociendo conforme crezca.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#michina'
  },
  {
    id: 'miyahuatl',
    name: 'Miyahuatl Ramírez',
    status: 'available',
    variety: 'hairless',
    size: 'standard',
    gender: 'female',
    color: 'Por confirmar',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.miyahuatl,
    careConsiderations: [],
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#miyahuatl'
  },
  {
    id: 'tlilli',
    name: 'Tlilli Ramírez',
    status: 'available',
    variety: 'hairless',
    size: 'standard',
    gender: 'female',
    color: 'Por confirmar',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.tlilli,
    careConsiderations: [],
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#tlilli'
  },
  {
    id: 'ayauhtli',
    name: 'Ayauhtli Ramírez',
    status: 'available',
    variety: 'hairless',
    size: 'standard',
    gender: 'female',
    color: 'Por confirmar',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.ayauhtli,
    careConsiderations: [],
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#ayauhtli'
  },
  {
    id: 'ometochtli',
    name: 'Ometochtli Ramírez',
    status: 'available',
    variety: 'hairless',
    size: 'intermediate',
    gender: 'male',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.ometochtli,
    personalitySummary: 'En desarrollo. Comienza a descubrir el mundo bajo nuestro cuidado.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#ometochtli'
  },
  {
    id: 'xihuitl',
    name: 'Xihuitl Ramirez',
    status: 'reserved',
    variety: 'hairless',
    size: 'miniature',
    gender: 'male',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.xihuitl,
    personalitySummary: 'Su personalidad se irá conociendo conforme crezca.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#xihuitl'
  },
  {
    id: 'tlatoani',
    name: 'Tlatoani Ramirez',
    status: 'reserved',
    variety: 'pending_confirmation',
    size: 'intermediate',
    gender: 'male',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.tlatoani,
    personalitySummary: 'Gran porte y vitalidad desde sus primeros instantes.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#tlatoani'
  },
  {
    id: 'tlaxcalli',
    name: 'Tlaxcalli Ramirez',
    status: 'reserved',
    variety: 'pending_confirmation',
    size: 'standard',
    gender: 'female',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.tlaxcalli,
    personalitySummary: 'Curiosa y buscando cobijo, hija de Tabasqueña.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#tlaxcalli'
  },
  {
    id: 'yolotl',
    name: 'Yolotl Ramirez',
    status: 'reserved',
    variety: 'hairless',
    size: 'standard',
    gender: 'male',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.yolotl,
    personalitySummary: 'Su personalidad se irá conociendo conforme crezca.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#yolotl'
  },
  {
    id: 'iztac',
    name: 'Iztak Ramirez',
    status: 'available',
    variety: 'hairless',
    size: 'standard',
    gender: 'male',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.iztac,
    personalitySummary: 'Iztak es noble, sabio y calmado.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#iztac'
  },
  {
    id: 'nochtli',
    name: 'Nochtli Ramirez',
    status: 'reserved',
    variety: 'pending_confirmation',
    size: 'standard',
    gender: 'male',
    color: 'bermejo',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.nochtli,
    personalitySummary: 'Dócil y de tonalidad rojiza buscando calor.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#nochtli'
  },
  {
    id: 'chok',
    name: 'Chok Ramirez',
    status: 'reserved',
    variety: 'pending_confirmation',
    size: 'standard',
    gender: 'male',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.chok,
    personalitySummary: 'De piel muy tersa, dócil y buscando cobijo constantemente.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#chok'
  },
  {
    id: 'xolotlquetzalli',
    name: 'XolotlQuetzalli Ramirez',
    status: 'available',
    variety: 'hairless',
    size: 'standard',
    gender: 'female',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.xolotlquetzalli,
    personalitySummary: 'XolotlQuetzalli es alegre, amigable y tierna.',
    careConsiderations: [],
    lineageReference: 'Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#xolotlquetzalli'
  },
  {
    id: 'tlilxochitl',
    name: 'Tlilxóchitl Ramirez',
    status: 'available',
    variety: 'hairless',
    size: 'intermediate',
    gender: 'female',
    color: 'black',
    birthDate: CANONICAL_PUBLIC_BIRTH_DATES.tlilxochitl,
    personalitySummary: 'Tranquila, cariñosa y observadora. Tlilxóchitl es una bebé curiosa y confiada, disfruta el contacto humano y explora su entorno con una energía dulce y serena.',
    careConsiderations: [
      'Protección solar e hidratación cutánea periódica',
      'Temperatura templada en interiores',
      'Sociabilización temprana continua'
    ],
    lineageReference: 'Linaje ancestral Xolos Ramírez con registro genealógico FCM / FCI',
    publicUrl: 'https://xolosramirez.com/xolos-disponibles.html#tlilxochitl'
  },
  {
    id: 'xilonen',
    name: 'Xilonen Ramirez',
    status: 'delivered',
    variety: 'hairless',
    size: 'miniature',
    gender: 'female',
    color: 'black',
    birthDate: '2026-07-16',
    ageDescription: 'Entregada el 3 de noviembre de 2026 · nacida el 16 de julio de 2026',
    personalitySummary: 'Curiosa, despierta y exploradora. Xilonen es una cachorrita observadora que investiga su entorno con confianza y disfruta acercarse a las personas.',
    careConsiderations: [
      'Cuidado dérmico suave libre de fragancias sintéticas',
      'Ropa térmica ligera para temporadas frías',
      'Alimentación balanceada de alta digestibilidad'
    ],
    lineageReference: 'Linaje ancestral Xolos Ramírez con pedigree internacional',
    publicUrl: 'https://xolosramirez.com/blog/entrega-xoloitzcuintle-xilonen-ramirez.html'
  },
  {
    id: 'xochitl',
    name: 'Xóchitl Ramirez',
    status: 'delivered',
    variety: 'hairless',
    size: 'intermediate',
    gender: 'female',
    color: 'bermejo',
    birthDate: '2026-07-04',
    ageDescription: 'Entregada el 13 de noviembre de 2026 · nacida el 4 de julio de 2026',
    personalitySummary: 'Cachorra xoloitzcuintle de tonalidad bermeja y carácter sereno, en etapa de crecimiento protegida.',
    careConsiderations: [
      'Protección dérmica especializada para xoloitzcuintles bermejos',
      'Alimentación equilibrada de alta calidad'
    ],
    lineageReference: 'Linaje Xolos Ramírez: madre Axia Ramírez, padre Aztlán Ramírez. https://explorer.xolosarmy.xyz/linaje/xochitl-ramirez',
    publicUrl: 'https://xolosramirez.com/blog/13-11-2026-entrega-xoloitzcuintle-xochitl-ramirez.html'
  },
  {
    id: 'iztli',
    name: 'Iztli Ramirez',
    status: 'delivered',
    variety: 'pending_confirmation',
    size: 'small_intermediate',
    gender: 'male',
    color: 'black',
    birthDate: '2026-07-14',
    ageDescription: '2 meses · nacido el 14 de julio de 2026',
    personalitySummary: 'Cachorro curioso, juguetón y de gran afinidad con niños y otros caninos.',
    careConsiderations: [
      'Cuidados generales de cachorro y seguimiento de piel según evolución individual'
    ],
    lineageReference: 'Linaje Tonalli Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/30-09-2026-entrega-xoloitzcuintle-iztli-ramirez.html'
  },
  {
    id: 'yohualli',
    name: 'Yohualli Ramirez',
    status: 'delivered',
    variety: 'hairless',
    size: 'intermediate',
    gender: 'female',
    color: 'black',
    ageDescription: 'Entregada el 17 de octubre de 2026',
    personalitySummary: 'Hembra intermedia de temperamento equilibrado, cariñosa y atenta a su entorno.',
    careConsiderations: [
      'Ejercicio diario moderado',
      'Estimulación cognitiva y entrenamiento positivo'
    ],
    lineageReference: 'Linaje Tonalli Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/blog/2026-10-17-entrega-xoloitzcuintle-yohualli-ramirez.html'
  },
  {
    id: 'tonalli',
    name: 'Tonalli Ramírez',
    status: 'delivered',
    variety: 'hairless',
    size: 'standard',
    gender: 'female',
    color: 'black',
    birthDate: '2026-07-06',
    ageDescription: 'Entregada el 11 de octubre de 2026',
    personalitySummary: 'Cachorra xoloitzcuintle sin pelo de temperamento dulce y equilibrado. Entregada exitosamente a su nueva familia.',
    careConsiderations: [
      'Cuidado dérmico ancestral e hidratación periódica',
      'Protección contra cambios de temperatura'
    ],
    lineageReference: 'Linaje Tonalli Xolos Ramírez',
    publicUrl: 'https://xolosramirez.com/blog/2026-10-11-entrega-xoloitzcuintle-tonalli-ramirez.html'
  }
].map((profile) => {
  // Keep historical and approximate descriptions intact. Read ages at query time.
  if (profile.status === 'delivered' || !profile.birthDate) return profile;
  const born = profile.gender === 'female' ? 'nacida el ' : 'nacido el ';
  const date = birthDateFormat.format(new Date(profile.birthDate + 'T00:00:00Z'));
  return {
    ...profile,
    get ageDescription() {
      const age = profileAge(profile.birthDate);
      return age ? age + ' · ' + born + date : born + date;
    }
  };
});

const OFFICIAL_CONTACT_CHANNELS = {
  kennelName: 'Xolos Ramírez',
  location: 'Ciudad de México, México (CDMX)',
  officialWebsite: 'https://xolosramirez.com',
  primaryChannel: 'email',
  officialEmail: 'fernando@xolosramirez.com',
  videoCallBookingUrl: 'https://calendar.app.google/1PXNvJM42iZ3JMHC8',
  calendarBookingNotice: 'Las videollamadas de presentación y asesoría personalizada pueden agendarse en el calendario; el correo y el formulario oficial en https://xolosramirez.com/contacto.html son las vías de seguimiento.',
  socialChannels: [
    { platform: 'YouTube', url: 'https://www.youtube.com/@xolosramirez' },
    { platform: 'Facebook', url: 'https://www.facebook.com/share/1DYZWxYmqp/' },
    { platform: 'X / Twitter', url: 'https://x.com/xolosramirez1' },
    { platform: 'TikTok', url: 'https://www.tiktok.com/@xolosramirezoficial' },
    { platform: 'Snapchat', url: 'https://www.snapchat.com/add/xolos_ramirez?share_id=UFcVV_Fb_l8&locale=es-US' }
  ]
};

const OFFICIAL_DELIVERY_INFO = {
  kennelOrigin: 'Ciudad de México (CDMX)',
  zones: {
    cdmx_metropolitan: {
      zoneName: 'Ciudad de México y Área Metropolitana',
      method: 'Entrega personal directa y presencial con Fernando Ramírez en punto acordado o clínica veterinaria colaboradora.',
      requirements: 'Confirmación previa de esquema de vacunación y firma de compromiso de tutela responsable.'
    },
    national_mexico: {
      zoneName: 'República Mexicana (Nacional)',
      method: 'Acompañamiento personalizado en cabina aérea o transporte terrestre especializado.',
      welfareGuarantee: 'Nunca se documentan cachorros en áreas de carga comercial desatendida. Siempre viajan con acompañante humano o transportista certificado.'
    },
    international: {
      zoneName: 'Internacional (Estados Unidos, Europa, Latinoamérica)',
      method: 'Coordinación con servicios certificados de pet-travel en cabina (flight nanny) o entrega personal internacional.',
      documentation: [
        'Certificado Zoosanitario de Exportación emitido por SENASICA',
        'Microchip de identificación ISO 11784/11785 de 15 dígitos',
        'Cartilla de vacunación internacional con vacuna antirrábica y desparasitación vigente',
        'Pedigree de exportación FCM / FCI (según el país de destino)'
      ]
    }
  },
  animalWelfareProtocol: 'El bienestar del xoloitzcuintle es la prioridad absoluta. Las fechas de entrega se determinan por madurez física, destete natural y evaluación veterinaria individual.'
};

const ETHICAL_PRICING_PROCESS = {
  kennelPhilosophy: 'Crianza ética familiar y preservación biocultural del Xoloitzcuintle como Patrimonio Cultural y Vivo de México.',
  privatePricingNotice: 'El adaptador WebMCP no expone cotizaciones numéricas. Para el precio público vigente y sus condiciones, consulta https://xolosramirez.com/blog/cuanto-cuesta-xoloitzcuintle-xolos-ramirez.html. La asignación de cada cachorro también considera compatibilidad con la familia adoptante.',
  whatIsIncluded: [
    'Esquema de vacunación y desparasitación completo y certificado por médico veterinario zootecnista',
    'Microchip de identificación subcutáneo ISO homologado internacionalmente',
    'Certificado de pedigree FCM / FCI de pureza racial (cuando aplique según registro)',
    'Asesoría y acompañamiento vitalicio en nutrición, cuidados de la piel y conducta',
    'Acceso al ecosistema Tonalli y trazabilidad digital comunitaria en xolosArmy Network'
  ],
  inquiryProcess: [
    '1. Explora los perfiles públicos de cachorros disponibles en https://xolosramirez.com/xolos-disponibles.html',
    '2. Inicia contacto directo por correo en fernando@xolosramirez.com o mediante el formulario oficial',
    '3. Conversación personalizada para entender tu estilo de vida, espacio y experiencia con la raza',
    '4. Confirmación formal de disponibilidad, condiciones particulares y reserva acordada directamente con Fernando Ramírez'
  ],
  contactWarning: 'Desconfía de intermediarios o cuentas no verificadas. Todo proceso oficial se realiza a través de los canales directos del criadero.'
};

/**
 * Public Xolos Data Adapter object.
 */
export const PublicXolosDataAdapter = {
  /**
   * List available xolos from public catalogue.
   * @param {Object} [filter]
   * @param {string} [filter.status] 'available' | 'reserved' | 'all'
   * @param {string} [filter.variety] 'hairless' | 'coated' | 'all'
   * @param {string} [filter.size] 'miniature' | 'intermediate' | 'standard' | 'all'
   */
  async listAvailableXolos(filter = {}) {
    const { status = 'all', variety = 'all', size = 'all' } = filter;
    // Historical profiles remain retrievable, but never enter the active catalogue.
    let results = CANONICAL_PUBLIC_XOLOS.filter((x) => ['available', 'reserved'].includes(x.status));

    if (status && status !== 'all') {
      results = results.filter((x) => x.status.toLowerCase() === status.toLowerCase());
    }
    if (variety && variety !== 'all') {
      results = results.filter((x) => x.variety.toLowerCase() === variety.toLowerCase());
    }
    if (size && size !== 'all') {
      const normalizedSize = size.toLowerCase();
      results = results.filter((x) => {
        const profileSize = x.size.toLowerCase();
        return profileSize === normalizedSize ||
          (normalizedSize === 'intermediate' && profileSize === 'small_intermediate');
      });
    }

    return {
      total: results.length,
      filterApplied: { status, variety, size },
      xolos: results.map((x) => ({
        id: x.id,
        name: x.name,
        status: x.status,
        variety: x.variety,
        size: x.size,
        gender: x.gender,
        color: x.color,
        ageDescription: x.ageDescription,
        publicUrl: x.publicUrl
      }))
    };
  },

  /**
   * Retrieve full public profile by ID.
   * @param {Object} params
   * @param {string} params.id
   */
  async getXoloProfile(params = {}) {
    const { id } = params;
    if (!id || typeof id !== 'string') {
      return {
        found: false,
        error: 'INVALID_ID',
        message: 'Debe proporcionar un identificador de ejemplar válido (e.g. "tlilxochitl", "xilonen").'
      };
    }

    const cleanId = id.trim().toLowerCase();
    const canonicalId = LEGACY_PUBLIC_PROFILE_ALIASES[cleanId] || cleanId;
    const xolo = CANONICAL_PUBLIC_XOLOS.find((x) => x.id.toLowerCase() === canonicalId);

    if (!xolo) {
      return {
        found: false,
        error: 'NOT_FOUND',
        message: `No se encontró un ejemplar público con el identificador "${cleanId}". Consulta list_available_xolos para ver los disponibles.`
      };
    }

    const xoloData = {
      id: xolo.id,
      name: xolo.name,
      status: xolo.status,
      variety: xolo.variety,
      size: xolo.size,
      gender: xolo.gender,
      color: xolo.color,
      ageDescription: xolo.ageDescription,
      personalitySummary: xolo.personalitySummary,
      careConsiderations: xolo.careConsiderations,
      lineageReference: xolo.lineageReference,
      publicUrl: xolo.publicUrl,
      directContactNotice: xolo.status === 'delivered'
        ? 'Perfil histórico de un ejemplar entregado. Consulta su crónica de entrega en publicUrl.'
        : 'Para consultar disponibilidad vigente o iniciar el proceso de adopción, escribe a fernando@xolosramirez.com.'
    };

    if (xolo.birthDate) {
      xoloData.birthDate = xolo.birthDate;
    }

    return {
      found: true,
      xolo: xoloData
    };
  },

  /**
   * Retrieve official animal delivery protocols.
   * @param {Object} [params]
   * @param {string} [params.zone] 'cdmx' | 'national' | 'international' | 'all'
   */
  async getDeliveryInformation(params = {}) {
    const { zone = 'all' } = params;
    const cleanZone = (zone || 'all').toLowerCase();

    let details;
    if (cleanZone.includes('cdmx') || cleanZone.includes('local')) {
      details = { cdmx_metropolitan: OFFICIAL_DELIVERY_INFO.zones.cdmx_metropolitan };
    } else if (cleanZone.includes('national') || cleanZone.includes('nacional') || cleanZone.includes('mexico')) {
      details = { national_mexico: OFFICIAL_DELIVERY_INFO.zones.national_mexico };
    } else if (cleanZone.includes('inter') || cleanZone.includes('usa') || cleanZone.includes('eu')) {
      details = { international: OFFICIAL_DELIVERY_INFO.zones.international };
    } else {
      details = OFFICIAL_DELIVERY_INFO.zones;
    }

    return {
      kennelOrigin: OFFICIAL_DELIVERY_INFO.kennelOrigin,
      animalWelfareProtocol: OFFICIAL_DELIVERY_INFO.animalWelfareProtocol,
      zones: details
    };
  },

  /**
   * Retrieve verified contact channels.
   */
  async getContactOptions() {
    return OFFICIAL_CONTACT_CHANNELS;
  },

  /**
   * Retrieve ethical breeding and pricing inquiry process information.
   * Strictly enforces absence of numerical price figures.
   */
  async getPriceProcessInformation() {
    return ETHICAL_PRICING_PROCESS;
  }
};

if (typeof window !== 'undefined') {
  window.PublicXolosDataAdapter = PublicXolosDataAdapter;
}
