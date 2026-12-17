// Traducciones al español de las etiquetas que vienen en inglés de la API.
// Los datos no se tocan: solo se traduce al mostrar. Si algo no está aquí, se ve en inglés.
// Los nombres de los objetos se dejan en inglés (son los del juego).
export const CATEGORIA = {
  weapons: 'Armas', 'ammo-grenades': 'Munición y granadas', 'armor-bags': 'Blindaje y bolsas', medicine: 'Medicina',
  'keys-tools': 'Llaves y herramientas', drugs: 'Drogas', valuables: 'Objetos de valor', vehicles: 'Vehículos',
  'car-upgrades': 'Mejoras de coche', base: 'Construcción de base',
};
export const TIPO = {
  'Assault Rifle': 'Fusil de asalto', SMG: 'Subfusil', 'Submachine Gun': 'Subfusil', Shotgun: 'Escopeta', Pistol: 'Pistola', Bag: 'Bolsa', Armor: 'Blindaje',
  Medicine: 'Medicina', Ammo: 'Munición', Electronics: 'Electrónica', Jewellery: 'Joyería', 'Alcohol & Tobacco': 'Alcohol y tabaco',
  Goods: 'Mercancía', Collectible: 'Coleccionable', 'Medical Goods': 'Material médico', Cash: 'Dinero', Key: 'Llave', Tool: 'Herramienta',
  Drugs: 'Drogas', Gear: 'Equipo', Grenade: 'Granada', Car: 'Coche', Helicopter: 'Helicóptero', Structure: 'Estructura',
  Furniture: 'Mobiliario', 'Workbench Upgrade': 'Mejora de mesa', 'Car Upgrade': 'Mejora de coche', 'Cargo Sheet': 'Hoja de cargo',
  'Security & Raids': 'Seguridad y asaltos', 'Car Parts': 'Piezas de coche', Evidence: 'Pruebas', 'Casino Chip': 'Ficha de casino',
};
export const STAT = {
  Damage: 'Daño', Headshot: 'Tiro a la cabeza', 'Rate of fire': 'Cadencia', Magazine: 'Cargador', 'Full damage range': 'Alcance de daño completo',
  Reload: 'Recarga', Aiming: 'Apuntar', Draw: 'Desenfundar', 'Inventory rows': 'Filas de inventario', 'Armor segments': 'Segmentos de blindaje',
  'Block rate': 'Bloqueo', Segments: 'Segmentos', Pockets: 'Bolsillos', 'Reuse delay': 'Espera para reutilizar', Use: 'Uso', 'After use': 'Tras usarlo',
  'Usable on the move': 'Se usa en movimiento', 'Interrupted by jumping': 'Se interrumpe al saltar', 'Effect period': 'Duración del efecto',
  'Effect ticks': 'Pulsos del efecto', 'Healing amount': 'Curación', 'Fuse timer': 'Mecha', 'Max damage': 'Daño máximo', 'Top speed': 'Velocidad máxima',
  Acceleration: 'Aceleración', Handling: 'Manejo', 'Row upgrade slots': 'Huecos de mejora de filas', 'Cargo slots': 'Huecos de cargo',
  'Cargo upgrade slots': 'Huecos de mejora de cargo', 'Top speed (config)': 'Velocidad máxima (config.)', 'Climb speed': 'Velocidad de subida',
  'Descent speed': 'Velocidad de bajada', Mass: 'Masa', 'Ceiling (soft / hard)': 'Techo (suave / máximo)', 'Dirty cash limit': 'Límite de dinero sucio',
  'Laundering speedup slots': 'Huecos de blanqueo rápido', Slots: 'Huecos', Capacity: 'Capacidad', 'Hacking without a key': 'Hackeo sin llave',
  'Hacking time': 'Tiempo de hackeo', Protected: 'Protegido', Speedup: 'Aceleración del trabajo', 'Extra cargo slots': 'Huecos de cargo extra',
  Affects: 'Afecta a', 'Points needed to fill': 'Puntos para llenarlo', 'Extra trunk rows': 'Filas de maletero extra', 'Defense points': 'Puntos de defensa',
  'Decoders to cancel it': 'Decodificadores para anularlo', 'Base slots': 'Huecos base', 'Speedup slots': 'Huecos de aceleración',
  'Extra space slots': 'Huecos de espacio extra', 'Cycle length': 'Duración del ciclo', Cycles: 'Ciclos', 'Tick period': 'Intervalo',
  'Collecting the result': 'Recoger el resultado',
};
export const VALOR = { Yes: 'Sí', No: 'No', cells: 'casillas', rows: 'filas', rounds: 'balas', 'rounds/min': 'disparos/min', Legendary: 'legendarios', Epic: 'épicos', Uncommon: 'poco comunes', 'Top speed': 'Velocidad máxima', Acceleration: 'Aceleración', Handling: 'Manejo' };
export const ENVIO_CAT = {
  custom_node_documents: 'Documentos', custom_node_cars: 'Vehículos', custom_node_houses: 'Construcción', custom_node_furniture: 'Mobiliario',
  custom_node_ammo: 'Armas', custom_node_farm: 'Producción', custom_node_gears: 'Equipo', custom_node_gadjets: 'Gadgets',
};
export const es = (map, v) => (v == null ? v : map[v] ?? v);
// Valores de estadísticas: traduce palabras sueltas conocidas (Yes/No, cells…), deja números y el resto igual.
export const esValor = (v) => (typeof v === 'string' ? (VALOR[v] ?? v.replace(/\brounds\/min\b|\b(Yes|cells|rows|rounds|Legendary|Epic|Uncommon)\b/g, (w) => VALOR[w] ?? w)) : v);
