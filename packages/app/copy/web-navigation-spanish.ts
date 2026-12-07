import type { NavigationLocale } from './web-navigation.ts';

const spanishLabels: Readonly<Record<string, string>> = {
  shop: 'Tienda',
  showroom: 'Sala de exposición',
  spaces: 'Estudio',
  journal: 'Revista',
  consultations: 'Reservar',
  search: 'Buscar',
  wishlist: 'Guardados',
  account: 'Cuenta',
  bag: 'Bolsa',
  inbox: 'Mensajes',
  orders: 'Mis pedidos',
  'order-tracking': 'Seguir mi entrega',
  returns: 'Cambios y devoluciones',
  'account-privacy': 'Estadísticas y privacidad',
  'account-membership-plans': 'Studio+',
};

const spanishGroups: Readonly<Record<string, string>> = {
  Explore: 'Explorar',
  'ATELIER Studio': 'ATELIER Studio',
  'Customer services': 'Atención al cliente',
};

export const spanishNavigation = {
  language: 'es',
  copy: {
    brand: 'ATELIER',
    brandLink: 'ATELIER, ir al inicio',
    skipToContent: 'Ir al contenido',
    strapline: 'Muebles e interiores',
    footerLine: 'Sofás, sillas, mesas y lámparas hechos a pedido en la tela, el cuero o la madera que elijas.',
    footerMark: 'ATELIER Studio+',
    backToTop: 'Volver arriba',
    primaryNav: 'Navegación principal',
    actionsNav: 'Tienda',
    openMenu: 'Abrir el menú',
    hideMenu: 'Ocultar el menú',
    closeMenu: 'Cerrar el menú',
    menuTitle: 'Menú',
    pinMenu: 'Mantener abierto el menú',
    unpinMenu: 'Dejar de fijar el menú',
    bagEmpty: 'Bolsa de compras vacía',
    bagOne: 'Bolsa de compras, 1 artículo',
    bagMany: (n) => `Bolsa de compras, ${n} artículos`,
    mainNavigation: 'Navegación principal',
    shoppingTools: 'Herramientas de compra',
    search: 'Buscar',
    drawer: 'Navegación de ATELIER',
    terms: 'Condiciones de uso',
    privacy: 'Política de privacidad',
    language: 'Idioma',
    automatic: 'Automático',
  },
  entryLabel: (id, englishLabel) => spanishLabels[id] ?? englishLabel,
  footerGroup: (title) => spanishGroups[title] ?? title,
} satisfies NavigationLocale;
