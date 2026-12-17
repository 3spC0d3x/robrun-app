// Datos que la API de MetaForge no trae. Vienen del bot RobRunBot (src/data/cargo.js y .env.example),
// que los recogió de guías de la comunidad (ssegold.com y la página de cargo de metaforge.app, dic. 2026).
// Todo es editable en la app: si Kefir cambia algo, se corrige ahí sin tocar código.

/** Cajas de la mesa de cargamento: minutos sin mejoras y valor aproximado de venta. */
export const CARGO = [
  { key: 'unique_collection', es: 'Caja de colección única', en: 'Unique Collection Crate', min: 15, value: 500000 },
  { key: 'expensive_safe', es: 'Caja fuerte cara', en: 'Expensive Safe', min: 60, value: 200000 },
  { key: 'rare_collection', es: 'Caja de colección rara', en: 'Rare Collection Crate', min: 15, value: 150000 },
  { key: 'valuable_cargo', es: 'Cargamento valioso', en: 'Valuable Cargo', min: 30, value: 150000 },
  { key: 'weapon_parts', es: 'Caja de piezas de armas', en: 'Weapon Parts Box', min: 30, value: 120000 },
  { key: 'portable_safe', es: 'Caja fuerte portátil', en: 'Portable Safe', min: 60, value: 100000 },
  { key: 'money_bag', es: 'Bolsa de dinero cerrada', en: 'Closed Money Bag', min: 30, value: 60000 },
  { key: 'perfect_powder', es: 'Bolsa de polvo perfecto', en: 'Perfect Powder Bag', min: 30, value: 60000 },
  { key: 'collection', es: 'Caja de colección', en: 'Collection Crate', min: 15, value: 50000 },
  { key: 'alcohol', es: 'Caja de alcohol', en: 'Alcohol Crate', min: 30, value: 40000 },
  { key: 'electronics', es: 'Caja de electrónica', en: 'Electronics Crate', min: 30, value: 40000 },
  { key: 'equipment', es: 'Caja de equipo', en: 'Equipment Crate', min: 30, value: 40000 },
  { key: 'jewelry', es: 'Joyero', en: 'Jewelry Box', min: 30, value: 40000 },
  { key: 'medications', es: 'Caja de medicamentos', en: 'Medications Crate', min: 30, value: 40000 },
  { key: 'pure_powder', es: 'Bolsa de polvo puro', en: 'Pure Powder Bag', min: 30, value: 40000 },
  { key: 'rarity', es: 'Cargamento de rarezas', en: 'Rarity Cargo', min: 30, value: 40000 },
  { key: 'sealed', es: 'Caja sellada', en: 'Sealed Crate', min: 30, value: 40000 },
  { key: 'spare_parts', es: 'Caja de recambios', en: 'Spare Parts Crate', min: 30, value: 40000 },
  { key: 'premium', es: 'Cargamento premium', en: 'Premium Cargo', min: 30, value: 35000 },
  { key: 'blue_suitcase', es: 'Maleta azul', en: 'Blue Suitcase', min: 30, value: 25000 },
  { key: 'red_suitcase', es: 'Maleta roja', en: 'Red Suitcase', min: 30, value: 25000 },
  { key: 'white_suitcase', es: 'Maleta blanca', en: 'White Suitcase', min: 30, value: 25000 },
  { key: 'powder', es: 'Bolsa de polvo', en: 'Powder Bag', min: 30, value: 25000 },
  { key: 'contraband', es: 'Cargamento de contrabando', en: 'Contraband Cargo', min: 30, value: 10000 },
];

/** Cárcel: años al día y meta para entrar en servidores restringidos (datos de la comunidad). */
export const CARCEL = { daily: 40, goal: 500 };

/** Ruleta: plantilla de ruleta europea (37 casillas). No está confirmado que el juego pague igual. */
export const RULETA = {
  slots: 37,
  bets: [
    { name: 'Pleno (1 número)', covers: 1, pays: 35 },
    { name: 'Caballo (2 números)', covers: 2, pays: 17 },
    { name: 'Transversal (3 números)', covers: 3, pays: 11 },
    { name: 'Cuadro (4 números)', covers: 4, pays: 8 },
    { name: 'Seisena (6 números)', covers: 6, pays: 5 },
    { name: 'Docena', covers: 12, pays: 2 },
    { name: 'Columna', covers: 12, pays: 2 },
    { name: 'Rojo / Negro', covers: 18, pays: 1 },
    { name: 'Par / Impar', covers: 18, pays: 1 },
    { name: 'Falta / Pasa (1-18 / 19-36)', covers: 18, pays: 1 },
  ],
};
