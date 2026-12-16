/**
 * ============================================================================
 * BASE DE DATOS GEOGRÁFICA Y AERONÁUTICA — DRONEMAP CDMX (LEAFLET EDITION)
 * Archivo: zones_data.js
 * Referencia normativa: PIA / AIP México (SENEAM) y NOM-107-SCT3-2019 (AFAC)
 * ============================================================================
 *
 * ESTRUCTURA DE COORDENADAS { lat, lng } (WGS84):
 * ----------------------------------------------------------------------------
 * - `lat`: Latitud decimal (Norte positivo; CDMX ≈ 19.15 a 19.85)
 * - `lng`: Longitud decimal (Oeste negativo; CDMX ≈ -99.35 a -98.90)
 *
 * Conversión desde cartas aeronáuticas VFR / AIP (Grados° Minutos' Segundos"):
 *   Decimal = Grados + (Minutos / 60) + (Segundos / 3600)   [Negativo si es W o S]
 *   Ejemplo ARP AICM (19°26'10"N, 099°04'19"W) -> { lat: 19.4361, lng: -99.0719 }
 * ============================================================================
 */

window.MISSION_DATA = {
  mapDefaults: {
    center: { lat: 19.3321, lng: -99.1870 },
    zoom: 12,
    elevationMeters: 2240
  },

  /**
   * 1. PUNTOS DE DESPEGUE PRECARGADOS (PRESETS CDMX)
   */
  homePoints: [
    {
      id: "cu_unam",
      name: "Ciudad Universitaria — Las Islas / Ingeniería (UNAM)",
      coords: { lat: 19.3321, lng: -99.1870 },
      notes: "Sur CDMX • Fuera del CTR AICM (9.2 km) y de zonas MMP-9/10/11."
    },
    {
      id: "gam_norte",
      name: "Zona Norte CDMX — Gustavo A. Madero (Parque Lindavista)",
      coords: { lat: 19.4839, lng: -99.1135 },
      notes: "Norte CDMX • Dentro del radio de exclusión de 9.2 km (5 NM) del AICM."
    },
    {
      id: "parque_mexicana",
      name: "Parque La Mexicana — Santa Fe (Poniente)",
      coords: { lat: 19.3563, lng: -99.2689 },
      notes: "Poniente CDMX (~2,550 m s. n. m.) • Fuera de CTR AICM; verificar reglamento local del parque."
    },
    {
      id: "cuemanco_xochimilco",
      name: "Pista Olímpica Virgilio Uribe — Cuemanco / Xochimilco",
      coords: { lat: 19.2869, lng: -99.1024 },
      notes: "Sureste CDMX • Zona abierta ideal para evaluar el Límite Prudente RTH."
    },
    {
      id: "chapultepec_lago",
      name: "Bosque de Chapultepec — 2ª Sección (Colindante MMP-9)",
      coords: { lat: 19.4158, lng: -99.2042 },
      notes: "Poniente central • Adyacente a la zona prohibida MMP-9 (Campo Marte / Los Pinos)."
    },
    {
      id: "zocalo_centro",
      name: "Zócalo Capitalino — Centro Histórico (Interior MMP-10)",
      coords: { lat: 19.4326, lng: -99.1332 },
      notes: "Centro de la zona prohibida MMP-10 y dentro del CTR AICM."
    }
  ],

  /**
   * 2. NIVELES DE VIENTO PARA ESCALADO DINÁMICO DE RETORNO SEGURO (ANILLOS 2 Y 3)
   * Calibrados para densidad del aire a 2,240 m s. n. m. y resistencia Nivel 5 (10.7 m/s).
   */
  windProfiles: {
    calm: {
      id: "calm",
      label: "Calma",
      speedDesc: "0–12 km/h (Nivel 0–2)",
      factorR2: 1.0,
      factorR3: 1.0,
      autonomyFactor: 1.0,
      advisory: null
    },
    moderate: {
      id: "moderate",
      label: "Moderado",
      speedDesc: "13–25 km/h (Nivel 3–4)",
      factorR2: 0.82,
      factorR3: 0.75,
      autonomyFactor: 0.85,
      advisory: "Viento moderado en altura: radios de alcance urbano (Anillo 2) y retorno RTH (Anillo 3) reducidos preventivamente por viento de frente al regreso."
    },
    strong: {
      id: "strong",
      label: "Fuerte",
      speedDesc: "26–38 km/h (Nivel 5 máx.)",
      factorR2: 0.6,
      factorR3: 0.5,
      autonomyFactor: 0.68,
      advisory: "ALERTA DE VIENTO FUERTE (Nivel 5 • hasta 10.7 m/s): A 2,240 m s. n. m. los motores operan a mayores RPM. Anillos 2 y 3 reducidos al 60% y 50% para garantizar retorno RTH contra viento."
    }
  },

  /**
   * 3. PERFILES DE AERONAVES (PREDETERMINADO: DJI MINI 3 CALIBRADO A CDMX)
   * - `vlosMeters`:     Anillo 1 (Verde) — 457 m (límite VLOS NOM-107-SCT3 / techo máx. 122 m AGL).
   * - `urbanOptMeters`: Anillo 2 (Amarillo) — Alcance urbano realista al 100% batería en calma.
   * - `rthSafeMeters`:  Anillo 3 (Naranja) — Límite prudente RTH al 100% batería en calma.
   * - `maxTheoryFccMeters` / `maxTheoryCeMeters`: Anillo 4 (Rojo tenue) — FCC vs CE.
   */
  aircraftProfiles: {
    dji_mini_3: {
      id: "dji_mini_3",
      name: "DJI Mini 3 (DJI O2 • < 249 g • Batería estándar 38 min)",
      linkSystem: "DJI O2",
      weightSpec: "< 249 g (Micro RPAS)",
      maxCeiling: "122 m AGL (Norma AFAC NOM-107)",
      maxTakeoffAlt: "4,000 m s. n. m.",
      windResistance: "Nivel 5 (10.7 m/s / 38 km/h)",
      specAutonomyMin: 38,
      realAutonomyCdmxMin: 31,
      vlosMeters: 457,
      urbanOptMeters: 1500,
      rthSafeMeters: 3000,
      maxTheoryFccMeters: 10000,
      maxTheoryCeMeters: 6000,
      criticalBatteryPct: 20,
      note: "Perfil predeterminado calibrado a CDMX (2,240 m s. n. m.): < 249 g, transmisión DJI O2, autonomía estándar 38 min (~31 min reales en altitud CDMX) y techo máximo legal 122 m AGL."
    },
    dji_neo: {
      id: "dji_neo",
      name: "DJI Neo + RC-N3 (DJI O4 • 135 g • Batería 18 min)",
      linkSystem: "DJI O4 (RC-N3)",
      weightSpec: "135 g (Micro RPAS)",
      maxCeiling: "122 m AGL (Norma AFAC NOM-107)",
      maxTakeoffAlt: "2,000 m s. n. m. (oficial)",
      windResistance: "Nivel 4 (8.0 m/s / 28 km/h)",
      specAutonomyMin: 18,
      realAutonomyCdmxMin: 13,
      vlosMeters: 457,
      urbanOptMeters: 800,
      rthSafeMeters: 1500,
      maxTheoryFccMeters: 10000,
      maxTheoryCeMeters: 6000,
      criticalBatteryPct: 20,
      note: "Atención CDMX (2,240 m s. n. m.): Excede la altitud oficial de despegue de 2,000 m del Neo; autonomía real ~12–14 min y menor reserva contra viento."
    },
    dji_air_3: {
      id: "dji_air_3",
      name: "DJI Air 3 / Mavic 3 (DJI O4 • > 250 g • Batería 46 min)",
      linkSystem: "DJI O4 HD",
      weightSpec: "720 g (Requiere registro AFAC)",
      maxCeiling: "122 m AGL (Norma AFAC NOM-107)",
      maxTakeoffAlt: "6,000 m s. n. m.",
      windResistance: "Nivel 6 (12.0 m/s / 43 km/h)",
      specAutonomyMin: 46,
      realAutonomyCdmxMin: 38,
      vlosMeters: 457,
      urbanOptMeters: 2500,
      rthSafeMeters: 4800,
      maxTheoryFccMeters: 20000,
      maxTheoryCeMeters: 10000,
      criticalBatteryPct: 20,
      note: "RPAS > 250 g: Requiere registro ante AFAC bajo NOM-107-SCT3 y mantener operación dentro de línea de vista VLOS (457 m / 122 m AGL)."
    }
  },

  /**
   * 4. ZONAS AÉREAS PROHIBIDAS Y RESTRINGIDAS DE CDMX (PIA / AIP SENEAM & NOM-107)
   */
  restrictedZones: [
    {
      id: "mmp_9",
      code: "MMP-9",
      name: "MMP-9 — Chapultepec / Campo Marte / Los Pinos",
      category: "prohibited",
      restrictionType: "ZONA PROHIBIDA SENEAM (MM-P9)",
      shape: "polygon",
      paths: [
        { lat: 19.4282, lng: -99.2015 },
        { lat: 19.4282, lng: -99.1885 },
        { lat: 19.4125, lng: -99.1885 },
        { lat: 19.4125, lng: -99.1988 },
        { lat: 19.4198, lng: -99.2015 }
      ],
      verticalLimit: "GND a 5,500 ft / 450 m AGL",
      authority: "SEDENA / SENEAM (PIA ENR 5.1)",
      recommendation: "Prohibido el sobrevuelo sobre Campo Militar Marte, instalaciones de Estado Mayor y corredor Chapultepec-Reforma."
    },
    {
      id: "mmp_10",
      code: "MMP-10",
      name: "MMP-10 — Palacio Nacional y Zócalo Capitalino",
      category: "prohibited",
      restrictionType: "ZONA PROHIBIDA SENEAM (MM-P10)",
      shape: "polygon",
      paths: [
        { lat: 19.4375, lng: -99.1385 },
        { lat: 19.4375, lng: -99.1270 },
        { lat: 19.4280, lng: -99.1270 },
        { lat: 19.4280, lng: -99.1385 }
      ],
      verticalLimit: "GND a 600 m AGL",
      authority: "Presidencia / SEDENA / SENEAM",
      recommendation: "Restricción permanente sobre Palacio Nacional, Plaza de la Constitución y Suprema Corte. Sistemas de inhibición RF activos."
    },
    {
      id: "mmp_11",
      code: "MMP-11",
      name: "MMP-11 — Campo Militar No. 1-A / SEDENA (Lomas de Sotelo)",
      category: "prohibited",
      restrictionType: "ZONA PROHIBIDA SENEAM (MM-P11)",
      shape: "polygon",
      paths: [
        { lat: 19.4525, lng: -99.2315 },
        { lat: 19.4525, lng: -99.2095 },
        { lat: 19.4345, lng: -99.2095 },
        { lat: 19.4345, lng: -99.2315 }
      ],
      verticalLimit: "GND a 600 m AGL",
      authority: "SEDENA / SENEAM (PIA ENR 5.1)",
      recommendation: "Exclusión aérea absoluta sobre el Cuartel General de la SEDENA y Campo Militar No. 1-A."
    },
    {
      id: "mmp_hcm",
      code: "MIL-HCM",
      name: "Heroico Colegio Militar (Tlalpan Sur)",
      category: "prohibited",
      restrictionType: "ZONA PROHIBIDA — Recinto Militar Federal",
      shape: "polygon",
      paths: [
        { lat: 19.2615, lng: -99.1535 },
        { lat: 19.2615, lng: -99.1402 },
        { lat: 19.2468, lng: -99.1402 },
        { lat: 19.2468, lng: -99.1535 }
      ],
      verticalLimit: "GND a 450 m AGL",
      authority: "SEDENA",
      recommendation: "Prohibido operar o fotografiar sobre instalaciones militares y helipuertos tácticos en Tlalpan."
    },
    {
      id: "ctr_aicm",
      code: "AICM 5NM",
      name: "Aeropuerto Internacional Benito Juárez (AICM / MMMX)",
      category: "prohibited",
      restrictionType: "EXCLUSIÓN AERÓDROMO 9.2 km / 5 NM (NOM-107)",
      shape: "circle",
      center: { lat: 19.4361, lng: -99.0719 },
      radiusMeters: 9200,
      verticalLimit: "GND a UNL (Superficie a Ilimitado)",
      authority: "AFAC / SENEAM — CTR MMMX",
      recommendation: "NOM-107-SCT3 prohíbe todo vuelo recreativo dentro de 9.2 km (5 NM) del punto de referencia del AICM."
    },
    {
      id: "ctr_aifa",
      code: "AIFA 5NM",
      name: "Base Aérea Militar No. 1 Santa Lucía / AIFA (MMSM)",
      category: "prohibited",
      restrictionType: "EXCLUSIÓN AERÓDROMO MILITAR/CIVIL 9.2 km / 5 NM",
      shape: "circle",
      center: { lat: 19.7565, lng: -99.0153 },
      radiusMeters: 9200,
      verticalLimit: "GND a UNL (Superficie a Ilimitado)",
      authority: "SEDENA / FAM / AFAC — CTR MMSM",
      recommendation: "Zona de exclusión total de 9.2 km (5 NM) alrededor de pistas civiles y militares de Santa Lucía."
    },
    {
      id: "heli_siglo_xxi",
      code: "H-SXXI",
      name: "Helipuerto Centro Médico Nacional Siglo XXI",
      category: "caution",
      restrictionType: "PRECAUCIÓN HELIPUERTO 900 m (0.5 NM NOM-107)",
      shape: "circle",
      center: { lat: 19.4069, lng: -99.1553 },
      radiusMeters: 900,
      verticalLimit: "GND a 122 m AGL",
      authority: "IMSS / Cóndores SSC / EMS",
      recommendation: "Ambulancias aéreas frecuentes sin previo aviso. Mantener distancia >900 m o descenso inmediato ante tráfico de helicópteros."
    },
    {
      id: "heli_la_raza",
      code: "H-RAZA",
      name: "Helipuerto CMN Hospital La Raza",
      category: "caution",
      restrictionType: "PRECAUCIÓN HELIPUERTO 900 m (0.5 NM NOM-107)",
      shape: "circle",
      center: { lat: 19.4660, lng: -99.1444 },
      radiusMeters: 900,
      verticalLimit: "GND a 122 m AGL",
      authority: "IMSS / Operaciones EMS",
      recommendation: "Corredor crítico de traslados aeromédicos en el norte de CDMX. Extrema vigilancia VLOS."
    },
    {
      id: "heli_pemex",
      code: "H-PEMEX",
      name: "Helipuerto Torre Ejecutiva Pemex",
      category: "caution",
      restrictionType: "PRECAUCIÓN HELIPUERTO 900 m (0.5 NM NOM-107)",
      shape: "circle",
      center: { lat: 19.4392, lng: -99.1748 },
      radiusMeters: 900,
      verticalLimit: "GND a 250 m AGL",
      authority: "PEMEX / AFAC",
      recommendation: "Operaciones ejecutivas y oficiales en gran altura con fuerte interferencia RF urbana."
    },
    {
      id: "heli_polanco",
      code: "H-POL",
      name: "Corredor Helipuertos Polanco / Hospital Español",
      category: "caution",
      restrictionType: "PRECAUCIÓN HELIPUERTOS 900 m (0.5 NM NOM-107)",
      shape: "circle",
      center: { lat: 19.4385, lng: -99.2018 },
      radiusMeters: 900,
      verticalLimit: "GND a 150 m AGL",
      authority: "EMS / Corporativos Polanco",
      recommendation: "Alta concentración de helipuertos médicos y corporativos elevados. Mantener techo bajo (<45 m AGL) y VLOS."
    },
    {
      id: "heli_wtc",
      code: "H-WTC",
      name: "Corredor Helipuertos Insurgentes / WTC",
      category: "caution",
      restrictionType: "PRECAUCIÓN HELIPUERTOS 900 m (0.5 NM NOM-107)",
      shape: "circle",
      center: { lat: 19.3945, lng: -99.1738 },
      radiusMeters: 900,
      verticalLimit: "GND a 220 m AGL",
      authority: "AFAC / Helipuertos Privados",
      recommendation: "Múltiples plataformas elevadas en Av. Insurgentes. Evitar ingreso al radio de 900 m."
    },
    {
      id: "heli_pedregal",
      code: "H-SUR",
      name: "Helipuerto Hospital Ángeles Pedregal (Sur)",
      category: "caution",
      restrictionType: "PRECAUCIÓN HELIPUERTO 900 m (0.5 NM NOM-107)",
      shape: "circle",
      center: { lat: 19.3125, lng: -99.2208 },
      radiusMeters: 900,
      verticalLimit: "GND a 122 m AGL",
      authority: "EMS Sur CDMX",
      recommendation: "Helipuerto médico activo cercano al sector Pedregal / Periférico Sur. Vigilar aproximaciones bajas."
    }
  ]
};
