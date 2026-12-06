/**
 * Ponte Pilas data, ported as is from the reference design (local JSON with real Santa Cruz
 * neighborhoods). Campaigns can carry promotional images, shown under each campaign.
 */

export type WasteKey = "pilas" | "electronicos" | "focos" | "aceite";

/** A promotional picture: a file under /public or an https/data URL. */
export type CampaignImage = { src: string; alt: string };

export type Campaign = {
  id: string;
  type: "campaign";
  title: string;
  barrio: string;
  date: string;
  time: string;
  place: string;
  summary: string;
  details: string;
  accepted: WasteKey[];
  requirements: string[];
  images: CampaignImage[];
};

export type CollectionPoint = {
  id: string;
  name: string;
  barrio: string;
  address: string;
  reference: string;
  hours: string;
  status: "open" | "closed";
  statusText: string;
  wastes: WasteKey[];
  /** Approximate location in Santa Cruz de la Sierra (example points, not official ones). */
  location: { lat: number; lng: number };
};

export const WASTE_META: Record<WasteKey, { label: string; short: string; svg: string }> = {
  pilas: {
    label: 'Pilas y baterías',
    short: 'Pilas',
    svg: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="16" height="10" rx="2"/><line x1="22" y1="11" x2="22" y2="13"/><line x1="6" y1="11" x2="6" y2="13"/><line x1="10" y1="11" x2="10" y2="13"/></svg>`
  },
  electronicos: {
    label: 'Electrónicos',
    short: 'Electrónicos',
    svg: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`
  },
  focos: {
    label: 'Focos y tubos',
    short: 'Focos',
    svg: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`
  },
  aceite: {
    label: 'Aceite usado',
    short: 'Aceite',
    svg: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`
  }
};

/* =====================================================================
   3. DATOS SIMULADOS (JSON LOCAL) CON BARRIOS REALES DE SANTA CRUZ
====================================================================== */
export const APP_DATA: { campaigns: Campaign[]; points: CollectionPoint[] } = {
  campaigns: [
    {
      id: 'camp-plan3000',
      type: 'campaign',
      title: 'Jornada de recolección de electrónicos en Plan 3000',
      barrio: 'Plan 3000',
      date: 'Sábado 12 de Diciembre, 2026',
      time: '08:30 a 15:00 hrs',
      place: 'Plaza El Mechero, Av. Paurito - Plan 3000',
      summary: 'Trae celulares en desuso, cargadores, teclados, monitores pequeños y pilas domésticas. Entrega directa con técnicos ambientales.',
      details: 'Esta jornada ciudadana busca evitar que metales pesados como plomo, litio y mercurio terminen en canales de drenaje del Distrito 8. Todo aparato electrónico recibido será catalogado para desensamble seguro y recuperación de componentes.',
      accepted: ['pilas', 'electronicos', 'focos'],
      requirements: [
        'Llevar los aparatos secos y sin bolsas rotas.',
        'Si traes baterías de celular hinchadas, avisa al personal en la mesa naranja.',
        'Por cada 2 kg de electrónicos recibes un plantín nativo de tajibo o toborochi.'
      ],
      images: [
        { src: '/campaigns/jornada-electronicos.svg', alt: 'Afiche de la jornada de recolección de electrónicos en Plan 3000' },
        { src: '/campaigns/que-llevar.svg', alt: 'Afiche: qué llevar a la jornada' }
      ]
    },
    {
      id: 'camp-centro',
      type: 'campaign',
      title: 'Reciclatón de Aceite Usado y Focos en el Centro',
      barrio: 'Centro',
      date: 'Domingo 13 de Diciembre, 2026',
      time: '09:00 a 14:00 hrs',
      place: 'Manzana Uno Espacio de Arte, Calle Independencia',
      summary: 'Acopio especial de aceite vegetal usado en botellas plásticas bien cerradas y focos ahorradores o tubos LED quemados.',
      details: 'Un solo litro de aceite de cocina vertido al alcantarillado puede contaminar hasta 1.000 litros de agua. En esta campaña transformamos el aceite recolectado en biocombustible y jabón ecológico.',
      accepted: ['aceite', 'focos', 'pilas'],
      requirements: [
        'El aceite usado debe estar frío, filtrado de restos de comida y en botella PET con tapa rosca.',
        'Envolver los focos fluorescentes en papel periódico o cartón para evitar roturas.'
      ],
      images: [
        { src: '/campaigns/reciclaton-aceite.svg', alt: 'Afiche del reciclatón de aceite usado y focos en el Centro' }
      ]
    }
  ],
  points: [
    {
      id: 'pt-equipetrol',
      name: 'EcoPunto Ventura / Equipetrol',
      barrio: 'Equipetrol',
      address: '4to Anillo esq. Av. San Martín, ingreso lateral',
      reference: 'A pasos de la rotonda del 4to Anillo, contenedor verde lima.',
      hours: '08:30 - 19:30',
      status: 'open',
      statusText: 'Abierto ahora',
      wastes: ['pilas', 'electronicos', 'focos', 'aceite'],
      location: { lat: -17.7598, lng: -63.1972 }
    },
    {
      id: 'pt-centro',
      name: 'Punto Verde Plaza 24 de Septiembre',
      barrio: 'Centro',
      address: 'Calle Sucre esq. Beni, acera Casa de la Cultura',
      reference: 'Caseta municipal frente a la plaza principal.',
      hours: '08:00 - 18:00',
      status: 'open',
      statusText: 'Abierto ahora',
      wastes: ['pilas', 'electronicos', 'focos'],
      location: { lat: -17.7834, lng: -63.1821 }
    },
    {
      id: 'pt-plan3000',
      name: 'Centro de Acopio Subalcaldía D-8',
      barrio: 'Plan 3000',
      address: 'Av. Principal Plan 3000, a dos cuadras de La Campana',
      reference: 'Patio frontal de la Subalcaldía Distrito 8.',
      hours: '08:00 - 16:30',
      status: 'open',
      statusText: 'Abierto ahora',
      wastes: ['pilas', 'electronicos', 'aceite'],
      location: { lat: -17.8050, lng: -63.1190 }
    },
    {
      id: 'pt-pampa',
      name: 'Estación Ambiental Pampa de la Isla',
      barrio: 'Pampa de la Isla',
      address: 'Av. Virgen de Cotoca, Km 6 (entre 5to y 6to Anillo)',
      reference: 'Al lado del Mercado Modelo Pampa de la Isla.',
      hours: '08:30 - 17:00',
      status: 'open',
      statusText: 'Abierto ahora',
      wastes: ['pilas', 'focos', 'aceite'],
      location: { lat: -17.7700, lng: -63.1080 }
    },
    {
      id: 'pt-villa1mayo',
      name: 'Punto Vecinal Plaza Villa 1ro de Mayo',
      barrio: 'Villa 1ro de Mayo',
      address: 'Calle 16 Oeste, Plaza Principal Villa 1ro de Mayo',
      reference: 'Frente al módulo policial y biblioteca municipal.',
      hours: '08:00 - 13:00',
      status: 'closed',
      statusText: 'Cerrado hoy (abre lunes)',
      wastes: ['pilas', 'electronicos'],
      location: { lat: -17.7565, lng: -63.1420 }
    }
  ]
};

/* Avatares ilustrados SVG para perfil */
export const PRESET_AVATARS: { id: string; label: string; svg: string }[] = [
  {
    id: 'av-camba-1',
    label: 'Ciudadana',
    svg: `<svg viewBox="0 0 80 80" class="w-full h-full"><rect width="80" height="80" fill="#f5fdcd"/><circle cx="40" cy="34" r="15" fill="#14301a"/><path d="M16 74c2-14 12-22 24-22s22 8 24 22" fill="#265820"/><path d="M22 24c8-6 28-6 36 0" stroke="#87b92a" stroke-width="6" stroke-linecap="round"/></svg>`
  },
  {
    id: 'av-camba-2',
    label: 'Ciudadano',
    svg: `<svg viewBox="0 0 80 80" class="w-full h-full"><rect width="80" height="80" fill="#e4f1c5"/><circle cx="40" cy="34" r="15" fill="#265820"/><path d="M16 74c2-14 12-22 24-22s22 8 24 22" fill="#14301a"/><rect x="24" y="18" width="32" height="6" rx="3" fill="#b6de44"/></svg>`
  },
  {
    id: 'av-pila',
    label: 'Mascota',
    svg: `<svg viewBox="0 0 80 80" class="w-full h-full"><rect width="80" height="80" fill="#f5fdcd"/><rect x="18" y="28" width="44" height="30" rx="8" fill="#d7f36f" stroke="#14301a" stroke-width="4"/><circle cx="33" cy="41" r="3" fill="#14301a"/><circle cx="47" cy="41" r="3" fill="#14301a"/><path d="M35 48c2 3 8 3 10 0" stroke="#14301a" stroke-width="3" stroke-linecap="round"/><path d="M22 26l12-10 22 4 6 10z" fill="#87b92a"/></svg>`
  },
  {
    id: 'av-tajibo',
    label: 'Naturaleza',
    svg: `<svg viewBox="0 0 80 80" class="w-full h-full"><rect width="80" height="80" fill="#e4f1c5"/><path d="M40 62V36" stroke="#14301a" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="28" r="14" fill="#87b92a"/><circle cx="28" cy="36" r="10" fill="#b6de44"/><circle cx="52" cy="36" r="10" fill="#d7f36f"/></svg>`
  }
];

/** Ponte Pilas isologo (camba hat battery), exactly as drawn in the reference. */
export const BRAND_LOGO_SPLASH = `<div class="flex flex-col items-center">
  <svg width="240" height="150" viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Logotipo oficial Ponte Pilas">
    <!-- Sombra suelo -->
    <ellipse cx="110" cy="176" rx="68" ry="8" fill="#d7f36f" opacity="0.85"/>
    <!-- Destellos verdes arriba a la izquierda -->
    <g class="animate-sparks">
      <rect x="26" y="45" width="9" height="26" rx="4.5" transform="rotate(-32 26 45)" fill="#87b92a"/>
      <rect x="46" y="34" width="9" height="24" rx="4.5" transform="rotate(-14 46 34)" fill="#87b92a"/>
    </g>
    <!-- Polo positivo izquierdo de la batería -->
    <rect x="24" y="96" width="22" height="44" rx="9" fill="#b6de44" stroke="#14301a" stroke-width="8"/>
    <!-- Cuerpo principal de la batería verde lima -->
    <rect x="42" y="74" width="128" height="88" rx="22" fill="#d7f36f" stroke="#14301a" stroke-width="9"/>
    <!-- Brillo interior superior izquierdo -->
    <path d="M58 104V94C58 88.5 62.5 84 68 84H86" stroke="#f5fdcd" stroke-width="6" stroke-linecap="round"/>
    <!-- Sombra inferior derecha dentro de la batería -->
    <path d="M158 112V138C158 146 151 153 143 153H66" stroke="#b6de44" stroke-width="7" stroke-linecap="round"/>
    <!-- Carita sonriente -->
    <rect x="82" y="103" width="11" height="19" rx="5.5" fill="#14301a"/>
    <rect x="122" y="103" width="11" height="19" rx="5.5" fill="#14301a"/>
    <path d="M94 128C99 136 116 136 121 128" stroke="#14301a" stroke-width="6.5" stroke-linecap="round"/>
    <!-- Sombrero Camba verde lima con cinta verde oscura -->
    <g transform="rotate(14 128 66)">
      <!-- Ala trasera -->
      <ellipse cx="128" cy="76" rx="68" ry="20" fill="#87b92a"/>
      <!-- Copa del sombrero -->
      <path d="M84 72L95 32C98 23 107 19 116 22L127 26L140 21C149 18 158 23 160 32L169 72H84Z" fill="#b6de44"/>
      <!-- Reflejo en copa -->
      <path d="M138 23C146 21 153 25 155 33L161 56H144L138 23Z" fill="#d7f36f" opacity="0.65"/>
      <!-- Cinta verde oscura del sombrero -->
      <path d="M87 57H166L169 71H84L87 57Z" fill="#14301a"/>
      <!-- Ala delantera curva -->
      <path d="M60 75C60 64 90 61 128 61C166 61 196 64 196 75C196 86 166 91 128 91C90 91 60 86 60 75Z" fill="#b6de44"/>
      <path d="M63 77C83 84 173 84 193 77C186 87 160 92 128 92C96 92 70 87 63 77Z" fill="#87b92a"/>
    </g>
    <!-- Línea separadora vertical -->
    <line x1="200" y1="54" x2="200" y2="162" stroke="#14301a" stroke-width="3" stroke-linecap="round"/>
    <!-- Tipografía Ponte Pilas -->
    <text x="214" y="105" fill="#14301a" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="38" letter-spacing="-1.2">Ponte</text>
    <text x="214" y="152" fill="#87b92a" font-family="'Plus Jakarta Sans', sans-serif" font-weight="800" font-size="42" letter-spacing="-1.2">Pilas</text>
  </svg>
</div>`;

export const BRAND_LOGO_HEADER = `<div class="flex items-center gap-2">
  <svg width="46" height="36" viewBox="0 0 200 165" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="14" y="84" width="22" height="44" rx="9" fill="#b6de44" stroke="#14301a" stroke-width="9"/>
    <rect x="32" y="62" width="128" height="88" rx="22" fill="#d7f36f" stroke="#14301a" stroke-width="10"/>
    <rect x="72" y="92" width="12" height="20" rx="6" fill="#14301a"/>
    <rect x="112" y="92" width="12" height="20" rx="6" fill="#14301a"/>
    <path d="M84 118C89 126 106 126 111 118" stroke="#14301a" stroke-width="7" stroke-linecap="round"/>
    <g transform="rotate(14 118 54)">
      <ellipse cx="118" cy="64" rx="68" ry="20" fill="#87b92a"/>
      <path d="M74 60L85 20C88 11 97 7 106 10L117 14L130 9C139 6 148 11 150 20L159 60H74Z" fill="#b6de44"/>
      <path d="M77 45H156L159 59H74L77 45Z" fill="#14301a"/>
      <path d="M50 63C50 52 80 49 118 49C156 49 186 52 186 63C186 74 156 79 118 79C80 79 50 74 50 63Z" fill="#b6de44"/>
    </g>
  </svg>
  <div class="leading-none flex items-baseline gap-1">
    <span class="text-lg font-extrabold tracking-tight text-[#14301a] dark:text-[#f2f7f0]">Ponte</span>
    <span class="text-lg font-extrabold tracking-tight text-[#265820] dark:text-[#b6de44]">Pilas</span>
  </div>
</div>`;
