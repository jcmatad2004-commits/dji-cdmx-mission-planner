/**
 * ============================================================================
 * MOTOR GIS INTERACTIVO EN TIEMPO REAL — DRONEMAP CDMX (LEAFLET + SIN API KEY)
 * Archivo: app.js
 * Perfil predeterminado: DJI Mini 3 (DJI O2, < 249 g, 38 min) calibrado a CDMX
 * con escalado vivo por % de Batería (20–100%), Viento y selector FCC / CE.
 * ============================================================================
 */

"use strict";

(() => {
  const DATA = window.MISSION_DATA;
  if (!DATA || typeof window.L === "undefined") {
    console.error("Error crítico: Verifica que Leaflet.js y zones_data.js se hayan cargado correctamente.");
    return;
  }

  const EARTH_RADIUS_M = 6371008.8;

  /**
   * Definición visual y descriptiva de los 4 anillos concéntricos estilo NUKEMAP
   */
  const RING_DEFINITIONS = [
    {
      key: "r1",
      num: 1,
      name: "Anillo 1 — VLOS / Norma AFAC",
      color: "#22c55e",
      fillColor: "#22c55e",
      fillOpacity: 0.25,
      weight: 2.2,
      dashArray: null,
      getDescription: () =>
        "Límite visual horizontal NOM-107-SCT3 (457 m base). Recordatorio obligatorio: techo máximo permitido 122 m AGL."
    },
    {
      key: "r2",
      num: 2,
      name: "Anillo 2 — Alcance Urbano Realista",
      color: "#eab308",
      fillColor: "#eab308",
      fillOpacity: 0.18,
      weight: 2.0,
      dashArray: null,
      getDescription: (profile, st, wind) =>
        `Operación urbana confiable (${profile.linkSystem}) con edificios e interferencia Wi-Fi, ajustado a ${st.batteryPct}% de batería y viento ${wind.label.toLowerCase()}.`
    },
    {
      key: "r3",
      num: 3,
      name: "Anillo 3 — Límite Prudente RTH",
      color: "#f97316",
      fillColor: "#f97316",
      fillOpacity: 0.13,
      weight: 2.0,
      dashArray: null,
      getDescription: (profile, st, wind) =>
        `Retorno seguro en zonas despejadas a 2,240 m s. n. m. (${st.batteryPct}% bat. • Viento ${wind.label}: ${wind.speedDesc} • Resistencia ${profile.windResistance}).`
    },
    {
      key: "r4",
      num: 4,
      name: "Anillo 4 — Máximo Teórico RF",
      color: "#ef4444",
      fillColor: "#ef4444",
      fillOpacity: 0.08,
      weight: 1.8,
      dashArray: "7, 6",
      getDescription: (profile, st) =>
        `Alcance máximo teórico de transmisión ${profile.linkSystem} en modo ${st.rfStandard.toUpperCase()}. Referencia de enlace de radio (excede batería de ida y vuelta).`
    }
  ];

  /**
   * Estado reactivo principal (Predeterminado: DJI Mini 3 calibrado a CDMX)
   */
  const defaultProfile = DATA.aircraftProfiles.dji_mini_3;
  const state = {
    homeCoords: { ...DATA.homePoints[0].coords },
    selectedPresetId: DATA.homePoints[0].id,
    selectedProfileId: defaultProfile.id,

    batteryPct: 100,    // 20% a 100%
    windLevel: "calm",  // "calm" | "moderate" | "strong"
    rfStandard: "fcc",  // "fcc" (10 km) | "ce" (6 km)

    radii: {
      r1: defaultProfile.vlosMeters,          // 457 m
      r2: defaultProfile.urbanOptMeters,      // 1,500 m
      r3: defaultProfile.rthSafeMeters,       // 3,000 m
      r4: defaultProfile.maxTheoryFccMeters   // 10,000 m
    },

    activeBasemap: "dark",
    showRings: true,
    showProhibited: true,
    showCaution: true,
    showSatLabels: true,

    hasManualPoint: false,
    isFollowingGps: false,
    gpsWatchId: null,
    gpsAccuracyMeters: null,

    map: null,
    baseLayers: {},
    satLabelsLayer: null,
    homeMarker: null,
    ringCircles: {},
    prohibitedGroup: null,
    cautionGroup: null,
    postflightGroup: null,
    postflightSummary: null
  };

  /**
   * Referencias al DOM
   */
  const dom = {
    layout: document.getElementById("app-layout"),
    btnToggleSidebar: document.getElementById("btn-toggle-sidebar"),
    collapseArrow: document.getElementById("collapse-arrow"),

    hudStatusDot: document.getElementById("hud-status-dot"),
    hudLiveStatus: document.getElementById("hud-live-status"),
    hudCursorTelemetry: document.getElementById("hud-cursor-telemetry"),

    presetSelect: document.getElementById("preset-select"),
    btnMyGps: document.getElementById("btn-my-gps"),
    chkFollowGps: document.getElementById("chk-follow-gps"),
    gpsAccuracyBadge: document.getElementById("gps-accuracy-badge"),
    gpsLiveStatus: document.getElementById("gps-live-status"),
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    searchBtn: document.getElementById("search-btn"),
    searchFeedback: document.getElementById("search-feedback"),

    aircraftSelect: document.getElementById("aircraft-select"),
    aircraftNote: document.getElementById("aircraft-note"),

    sliderBattery: document.getElementById("slider-battery"),
    valBattery: document.getElementById("val-battery"),
    windBtns: document.querySelectorAll(".wind-btn[data-wind]"),
    rfBtns: document.querySelectorAll(".rf-btn[data-rf]"),
    btnRfFcc: document.getElementById("btn-rf-fcc"),
    btnRfCe: document.getElementById("btn-rf-ce"),

    sliderR1: document.getElementById("slider-r1"),
    valR1: document.getElementById("val-r1"),
    sliderR2: document.getElementById("slider-r2"),
    valR2: document.getElementById("val-r2"),
    sliderR3: document.getElementById("slider-r3"),
    valR3: document.getElementById("val-r3"),
    sliderR4: document.getElementById("slider-r4"),
    valR4: document.getElementById("val-r4"),

    basemapBtns: document.querySelectorAll(".basemap-btn[data-basemap]"),
    chkRings: document.getElementById("chk-rings"),
    chkProhibited: document.getElementById("chk-prohibited"),
    chkCaution: document.getElementById("chk-caution"),
    chkSatLabels: document.getElementById("chk-sat-labels"),

    btnFitRings: document.getElementById("btn-fit-rings"),
    btnCenterHome: document.getElementById("btn-center-home"),
    btnFitUrban: document.getElementById("btn-fit-urban"),
    btnResetSliders: document.getElementById("btn-reset-sliders"),

    resGpsDecimal: document.getElementById("res-gps-decimal"),
    resGpsDms: document.getElementById("res-gps-dms"),
    btnCopyGps: document.getElementById("btn-copy-gps"),
    resAutonomyEst: document.getElementById("res-autonomy-est"),
    resNearestNfz: document.getElementById("res-nearest-nfz"),

    airspaceAlertBox: document.getElementById("airspace-alert-box"),
    alertIcon: document.getElementById("alert-icon"),
    alertHeadline: document.getElementById("alert-headline"),
    alertDetailsList: document.getElementById("alert-details-list"),
    ringsResultsList: document.getElementById("rings-results-list"),

    postflightFileInput: document.getElementById("postflight-file-input"),
    btnLoadPostflight: document.getElementById("btn-load-postflight"),
    btnClearPostflight: document.getElementById("btn-clear-postflight"),
    postflightStatus: document.getElementById("postflight-status"),
    postflightMetrics: document.getElementById("postflight-metrics"),
    pfMaxHomeDist: document.getElementById("pf-max-home-dist"),
    pfRingBadge: document.getElementById("pf-ring-badge"),
    pfTotalDist: document.getElementById("pf-total-dist"),
    pfMaxAlt: document.getElementById("pf-max-alt"),
    pfAltAlert: document.getElementById("pf-alt-alert"),
    pfBattery: document.getElementById("pf-battery"),
    pfDuration: document.getElementById("pf-duration")
  };

  /* ==========================================================================
     MATEMÁTICA GEODÉSICA, ESCALADO DE BATERÍA/VIENTO E INTERSECCIÓN AÉREA
     ========================================================================== */

  const toRad = (deg) => (deg * Math.PI) / 180;

  function haversineMeters(a, b) {
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sLat = Math.sin(dLat / 2);
    const sLng = Math.sin(dLng / 2);
    const h =
      sLat * sLat +
      Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sLng * sLng;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function computeAreaKm2(radiusMeters) {
    const rKm = radiusMeters / 1000;
    return Math.PI * rKm * rKm;
  }

  function formatAreaKm2(areaKm2) {
    if (areaKm2 < 100) return `${areaKm2.toFixed(2)} km²`;
    return `${areaKm2.toFixed(1)} km²`;
  }

  function formatRadius(meters) {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(2)} km`;
  }

  function toDmsString(lat, lng) {
    const convert = (val, posChar, negChar) => {
      const hemi = val >= 0 ? posChar : negChar;
      const abs = Math.abs(val);
      const deg = Math.floor(abs);
      const minFloat = (abs - deg) * 60;
      const min = Math.floor(minFloat);
      const sec = ((minFloat - min) * 60).toFixed(1);
      const degPad =
        posChar === "E" ? String(deg).padStart(3, "0") : String(deg).padStart(2, "0");
      return `${degPad}°${String(min).padStart(2, "0")}'${String(sec).padStart(
        4,
        "0"
      )}"${hemi}`;
    };
    return `${convert(lat, "N", "S")} ${convert(lng, "E", "W")}`;
  }

  function pointToSegmentDistMeters(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(ax, ay);
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
    return Math.hypot(ax + t * dx, ay + t * dy);
  }

  /**
   * Calcula si `origin` está dentro de `zone` y la distancia mínima al perímetro
   */
  function computeZoneProximity(origin, zone) {
    if (zone.shape === "circle") {
      const centerDist = haversineMeters(origin, zone.center);
      const inside = centerDist <= zone.radiusMeters;
      return {
        inside,
        distanceMeters: inside ? 0 : centerDist - zone.radiusMeters
      };
    }

    const metersPerDegLat = 110574;
    const metersPerDegLng = 111320 * Math.cos(toRad(origin.lat));
    const pts = zone.paths.map((p) => ({
      x: (p.lng - origin.lng) * metersPerDegLng,
      y: (p.lat - origin.lat) * metersPerDegLat
    }));

    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x;
      const yi = pts[i].y;
      const xj = pts[j].x;
      const yj = pts[j].y;
      const intersect =
        yi > 0 !== yj > 0 && 0 < ((xj - xi) * -yi) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }

    if (inside) {
      return { inside: true, distanceMeters: 0 };
    }

    let minEdgeDist = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const d = pointToSegmentDistMeters(a.x, a.y, b.x, b.y);
      if (d < minEdgeDist) minEdgeDist = d;
    }

    return { inside: false, distanceMeters: minEdgeDist };
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getActiveProfile() {
    return DATA.aircraftProfiles[state.selectedProfileId];
  }

  function getActiveWind() {
    return DATA.windProfiles[state.windLevel] || DATA.windProfiles.calm;
  }

  /**
   * Escala dinámicamente los radios seguros de retorno (Anillos 2 y 3)
   * considerando el % de batería actual (20% a 100%, con reserva crítica del 20%)
   * y la condición de viento en CDMX (Calma / Moderado / Fuerte).
   */
  function computeScaledOperationalRadii(profile, batteryPct, wind) {
    const reserve = profile.criticalBatteryPct || 20;
    const span = Math.max(1, 100 - reserve);

    // Al 100% de batería ambos factores valen exactamente 1.00; al 20% descienden a perímetro mínimo de aterrizaje
    const battFactorR3 = Math.max(0.08, (batteryPct - reserve) / span);
    const battFactorR2 = Math.max(0.1, (batteryPct - (reserve - 5)) / (span + 5));

    const rawR3 = profile.rthSafeMeters * battFactorR3 * wind.factorR3;
    const scaledR3 = Math.max(200, Math.round(rawR3 / 25) * 25);

    const rawR2 = profile.urbanOptMeters * battFactorR2 * wind.factorR2;
    const scaledR2 = Math.min(
      scaledR3,
      Math.max(150, Math.round(rawR2 / 10) * 10)
    );

    return { r2: scaledR2, r3: scaledR3 };
  }

  function getProfileMaxRfMeters(profile, rfStandard) {
    return rfStandard === "ce"
      ? profile.maxTheoryCeMeters
      : profile.maxTheoryFccMeters;
  }

  /* ==========================================================================
     INICIALIZACIÓN DE LEAFLET Y CAPAS CARTOGRÁFICAS GRATUITAS
     ========================================================================== */

  function initLeafletMap() {
    state.map = L.map("map", {
      center: [state.homeCoords.lat, state.homeCoords.lng],
      zoom: DATA.mapDefaults.zoom,
      zoomControl: false,
      preferCanvas: false
    });

    L.control.scale({ imperial: false, metric: true, position: "topright" }).addTo(state.map);
    L.control.zoom({ position: "bottomright" }).addTo(state.map);

    state.map.createPane("satLabelsPane");
    state.map.getPane("satLabelsPane").style.zIndex = 350;
    state.map.getPane("satLabelsPane").style.pointerEvents = "none";

    state.map.createPane("ringsPane");
    state.map.getPane("ringsPane").style.zIndex = 390;
    state.map.getPane("ringsPane").style.pointerEvents = "none";

    state.map.createPane("prohibitedPane");
    state.map.getPane("prohibitedPane").style.zIndex = 420;

    state.map.createPane("cautionPane");
    state.map.getPane("cautionPane").style.zIndex = 435;

    state.map.createPane("postflightPane");
    state.map.getPane("postflightPane").style.zIndex = 460;

    state.baseLayers = {
      osm: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }),
      satellite: L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 19,
          attribution: "Tiles &copy; Esri &mdash; World Imagery"
        }
      ),
      dark: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        className: "osm-dark-tiles",
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (Modo Oscuro)'
      })
    };

    state.satLabelsLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 19,
        pane: "satLabelsPane",
        opacity: 0.9
      }
    );

    state.baseLayers[state.activeBasemap].addTo(state.map);

    initRestrictedAirspaceLayers();
    initConcentricRings();
    initDraggableHomeMarker();
    state.postflightGroup = L.layerGroup().addTo(state.map);

    state.map.on("click", (e) => {
      setHomePoint({ lat: e.latlng.lat, lng: e.latlng.lng }, "custom", false);
    });

    state.map.on("mousemove", (e) => {
      const dist = haversineMeters(state.homeCoords, {
        lat: e.latlng.lat,
        lng: e.latlng.lng
      });
      dom.hudCursorTelemetry.textContent = `CURSOR: ${e.latlng.lat.toFixed(
        4
      )}, ${e.latlng.lng.toFixed(4)} (${formatRadius(dist)})`;
    });
  }

  function initRestrictedAirspaceLayers() {
    state.prohibitedGroup = L.layerGroup().addTo(state.map);
    state.cautionGroup = L.layerGroup().addTo(state.map);

    DATA.restrictedZones.forEach((zone) => {
      const isProhibited = zone.category === "prohibited";
      const pane = isProhibited ? "prohibitedPane" : "cautionPane";
      const style = isProhibited
        ? {
            pane,
            color: "#ef4444",
            weight: zone.shape === "polygon" ? 2.2 : 1.8,
            opacity: 0.9,
            fillColor: "#dc2626",
            fillOpacity: zone.shape === "polygon" ? 0.26 : 0.12,
            dashArray: zone.shape === "circle" ? "8, 5" : null
          }
        : {
            pane,
            color: "#f59e0b",
            weight: 1.8,
            opacity: 0.9,
            fillColor: "#f59e0b",
            fillOpacity: 0.22
          };

      let layer;
      if (zone.shape === "circle") {
        layer = L.circle([zone.center.lat, zone.center.lng], {
          ...style,
          radius: zone.radiusMeters
        });
      } else {
        layer = L.polygon(
          zone.paths.map((p) => [p.lat, p.lng]),
          style
        );
      }

      const badgeCls = isProhibited ? "prohibited" : "caution";
      layer.bindPopup(
        `
        <div>
          <span class="popup-badge ${badgeCls}">${escapeHtml(zone.code)} &bull; ${escapeHtml(
          zone.restrictionType
        )}</span>
          <h3 class="popup-title">${escapeHtml(zone.name)}</h3>
          <div class="popup-meta"><strong>Límite vertical:</strong> ${escapeHtml(
            zone.verticalLimit
          )}</div>
          <div class="popup-meta"><strong>Autoridad:</strong> ${escapeHtml(
            zone.authority
          )}</div>
          <div class="popup-rec">${escapeHtml(zone.recommendation)}</div>
        </div>
      `,
        { maxWidth: 295 }
      );

      if (zone.shape === "polygon") {
        layer.bindTooltip(zone.code, {
          permanent: true,
          direction: "center",
          className: "zone-code-tooltip"
        });
      } else {
        layer.bindTooltip(`${zone.code}: ${zone.name}`, { sticky: true });
      }

      layer.on("click", (e) => {
        if (e.originalEvent && e.originalEvent.shiftKey) {
          layer.closePopup();
          setHomePoint({ lat: e.latlng.lat, lng: e.latlng.lng }, "custom", false);
        }
      });

      if (isProhibited) state.prohibitedGroup.addLayer(layer);
      else state.cautionGroup.addLayer(layer);
    });
  }

  function initConcentricRings() {
    [...RING_DEFINITIONS].reverse().forEach((def) => {
      const circle = L.circle([state.homeCoords.lat, state.homeCoords.lng], {
        pane: "ringsPane",
        radius: state.radii[def.key],
        color: def.color,
        weight: def.weight,
        opacity: 0.92,
        fillColor: def.fillColor,
        fillOpacity: def.fillOpacity,
        dashArray: def.dashArray,
        interactive: false
      });
      if (state.showRings) circle.addTo(state.map);
      state.ringCircles[def.key] = circle;
    });
  }

  function syncRingsGeometryAndOrder() {
    const latlng = [state.homeCoords.lat, state.homeCoords.lng];
    RING_DEFINITIONS.forEach((def) => {
      const c = state.ringCircles[def.key];
      if (!c) return;
      c.setLatLng(latlng);
      c.setRadius(state.radii[def.key]);
    });

    if (!state.showRings) return;

    [...RING_DEFINITIONS]
      .sort((a, b) => state.radii[b.key] - state.radii[a.key])
      .forEach((def) => {
        const c = state.ringCircles[def.key];
        if (c && state.map.hasLayer(c)) c.bringToFront();
      });
  }

  function initDraggableHomeMarker() {
    const pinIcon = L.divIcon({
      className: "home-pin-wrapper",
      iconSize: [36, 46],
      iconAnchor: [18, 44],
      html: `
        <svg class="home-pin-svg" width="36" height="46" viewBox="0 0 36 46" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 1.5C9.44 1.5 2.5 8.44 2.5 17c0 11.25 15.5 27 15.5 27s15.5-15.75 15.5-27c0-8.56-6.94-15.5-15.5-15.5z"
                fill="#dc2626" stroke="#111827" stroke-width="2.2"/>
          <circle cx="18" cy="17" r="9.2" fill="#facc15" stroke="#111827" stroke-width="1.8"/>
          <circle cx="18" cy="17" r="2.6" fill="#111827"/>
          <line x1="18" y1="8.5" x2="18" y2="12.5" stroke="#111827" stroke-width="1.6"/>
          <line x1="18" y1="21.5" x2="18" y2="25.5" stroke="#111827" stroke-width="1.6"/>
          <line x1="9.5" y1="17" x2="13.5" y2="17" stroke="#111827" stroke-width="1.6"/>
          <line x1="22.5" y1="17" x2="26.5" y2="17" stroke="#111827" stroke-width="1.6"/>
        </svg>
      `
    });

    state.homeMarker = L.marker([state.homeCoords.lat, state.homeCoords.lng], {
      icon: pinIcon,
      draggable: true,
      zIndexOffset: 1000,
      title: "Home Point H (Arrastra en tiempo real por CDMX)"
    }).addTo(state.map);

    state.homeMarker.on("dragstart", () => {
      state.hasManualPoint = true;
      disableFollowGps("Seguimiento pausado: moviste el pin H manualmente.");
    });

    state.homeMarker.on("drag", (e) => {
      const pos = e.target.getLatLng();
      state.homeCoords = { lat: pos.lat, lng: pos.lng };
      state.hasManualPoint = true;
      if (state.selectedPresetId !== "custom") {
        state.selectedPresetId = "custom";
        dom.presetSelect.value = "custom";
      }
      syncRingsGeometryAndOrder();
      renderLiveTelemetryAndIntersections();
    });
  }

  /* ==========================================================================
     TELEMETRÍA EN VIVO, SUPERFICIE (km²) Y ALERTAS AUTOMÁTICAS
     ========================================================================== */

  function renderLiveTelemetryAndIntersections() {
    const profile = getActiveProfile();
    const wind = getActiveWind();
    const { lat, lng } = state.homeCoords;

    dom.resGpsDecimal.textContent = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    dom.resGpsDms.textContent = toDmsString(lat, lng);

    const effectiveMinutes = Math.max(
      1,
      Math.round(
        profile.realAutonomyCdmxMin * (state.batteryPct / 100) * wind.autonomyFactor
      )
    );
    dom.resAutonomyEst.textContent = `Tiempo útil (${state.batteryPct}% • ${wind.label}): ~${effectiveMinutes} min`;

    const zoneProximities = DATA.restrictedZones.map((zone) => ({
      zone,
      ...computeZoneProximity(state.homeCoords, zone)
    }));

    const prohibitedProximities = zoneProximities.filter(
      (zp) => zp.zone.category === "prohibited"
    );
    const nearestProhibited = prohibitedProximities.reduce(
      (min, cur) => (cur.distanceMeters < min.distanceMeters ? cur : min),
      prohibitedProximities[0]
    );

    if (nearestProhibited.inside) {
      dom.resNearestNfz.textContent = `NFZ: DENTRO DE ${nearestProhibited.zone.code}`;
    } else {
      dom.resNearestNfz.textContent = `NFZ más cercana (${
        nearestProhibited.zone.code
      }): ${formatRadius(nearestProhibited.distanceMeters)}`;
    }

    const homeProhibited = zoneProximities
      .filter((zp) => zp.inside && zp.zone.category === "prohibited")
      .map((zp) => zp.zone);

    const homeCaution = zoneProximities
      .filter((zp) => zp.inside && zp.zone.category === "caution")
      .map((zp) => zp.zone);

    const ringEvaluations = RING_DEFINITIONS.map((def) => {
      const radius = state.radii[def.key];
      const areaKm2 = computeAreaKm2(radius);

      const hitProhibited = zoneProximities
        .filter(
          (zp) => zp.zone.category === "prohibited" && zp.distanceMeters <= radius
        )
        .map((zp) => zp.zone);

      const hitCaution = zoneProximities
        .filter(
          (zp) => zp.zone.category === "caution" && zp.distanceMeters <= radius
        )
        .map((zp) => zp.zone);

      return {
        def,
        radius,
        areaKm2,
        hitProhibited,
        hitCaution
      };
    });

    // Alertas jerarquizadas (espacio aéreo + batería + viento)
    const alertMessages = [];
    let severity = "ok";

    const escalate = (lvl) => {
      if (lvl === "danger") severity = "danger";
      else if (lvl === "warn" && severity === "ok") severity = "warn";
    };

    const r1Eval = ringEvaluations[0];
    const r2Eval = ringEvaluations[1];
    const r3Eval = ringEvaluations[2];
    const r4Eval = ringEvaluations[3];

    if (homeProhibited.length > 0) {
      escalate("danger");
      alertMessages.push(
        `DESPEGUE PROHIBIDO: El punto de despegue está dentro de ${homeProhibited
          .map((z) => z.name)
          .join(", ")}.`
      );
    } else if (r1Eval.hitProhibited.length > 0) {
      escalate("danger");
      alertMessages.push(
        `INVASIÓN EN VLOS (Anillo 1 — ${formatRadius(
          r1Eval.radius
        )}): Intersecta ${r1Eval.hitProhibited.map((z) => z.name).join(", ")}.`
      );
    } else if (r2Eval.hitProhibited.length > 0 || r3Eval.hitProhibited.length > 0) {
      escalate("warn");
      const combined = [
        ...new Map(
          [...r2Eval.hitProhibited, ...r3Eval.hitProhibited].map((z) => [z.id, z])
        ).values()
      ];
      alertMessages.push(
        `Anillos operativos (Urbano / RTH) alcanzan zona prohibida: ${combined
          .map((z) => z.code)
          .join(", ")}. Mantén vuelo dentro de VLOS (${formatRadius(
          r1Eval.radius
        )}) y <= 122 m AGL.`
      );
    }

    if (homeCaution.length > 0) {
      escalate("warn");
      alertMessages.push(
        `PRECAUCIÓN HELIPUERTO: Punto de despegue dentro de 900 m de ${homeCaution
          .map((z) => z.name)
          .join(", ")}.`
      );
    } else if (r1Eval.hitCaution.length > 0) {
      escalate("warn");
      alertMessages.push(
        `Anillo 1 (VLOS) solapa con ${r1Eval.hitCaution
          .map((z) => z.name)
          .join(", ")}. Extrema vigilancia ante helicópteros EMS.`
      );
    }

    // Alertas dinámicas por batería crítica y viento en CDMX
    if (state.batteryPct <= 25) {
      escalate("danger");
      alertMessages.push(
        `BATERÍA CRÍTICA (${state.batteryPct}%): Reserva mínima RTH alcanzada. Inicia descenso/aterrizaje inmediato.`
      );
    } else if (state.batteryPct <= 40) {
      escalate("warn");
      alertMessages.push(
        `Batería baja (${state.batteryPct}%): Anillos 2 y 3 contraídos dinámicamente a ${formatRadius(
          state.radii.r2
        )} y ${formatRadius(state.radii.r3)}.`
      );
    }

    if (wind.advisory) {
      escalate(state.windLevel === "strong" ? "warn" : severity);
      alertMessages.push(wind.advisory);
    }

    if (alertMessages.length === 0 && r4Eval.hitProhibited.length > 0) {
      alertMessages.push(
        `Despegue y anillos operativos (1–3) despejados. Solo el Anillo 4 teórico (${state.rfStandard.toUpperCase()} ${formatRadius(
          r4Eval.radius
        )}) toca ${r4Eval.hitProhibited.map((z) => z.code).join(", ")}.`
      );
    } else if (alertMessages.length === 0) {
      alertMessages.push(
        "Punto de despegue y los 4 anillos están libres de zonas restringidas. Respeta VLOS (457 m) y techo máximo de 122 m AGL."
      );
    }

    dom.airspaceAlertBox.classList.remove("alert-ok", "alert-warn", "alert-danger");
    dom.hudStatusDot.classList.remove("warn", "danger");

    if (severity === "danger") {
      dom.airspaceAlertBox.classList.add("alert-danger");
      dom.alertIcon.innerHTML = "&#9888;";
      dom.alertHeadline.textContent = "ALERTA CRÍTICA DE OPERACIÓN / NFZ";
      dom.hudStatusDot.classList.add("danger");
      dom.hudLiveStatus.textContent =
        homeProhibited.length > 0 || r1Eval.hitProhibited.length > 0
          ? "ZONA PROHIBIDA (NFZ)"
          : "BATERÍA CRÍTICA";
    } else if (severity === "warn") {
      dom.airspaceAlertBox.classList.add("alert-warn");
      dom.alertIcon.innerHTML = "&#9888;";
      dom.alertHeadline.textContent = "PRECAUCIÓN OPERATIVA EN ANILLOS";
      dom.hudStatusDot.classList.add("warn");
      dom.hudLiveStatus.textContent = "PRECAUCIÓN";
    } else {
      dom.airspaceAlertBox.classList.add("alert-ok");
      dom.alertIcon.innerHTML = "&#10004;";
      dom.alertHeadline.textContent = "DESPEGUE Y VLOS DESPEJADOS (<= 122 m AGL)";
      dom.hudLiveStatus.textContent = "VLOS LIBRE";
    }

    dom.alertDetailsList.innerHTML = alertMessages
      .map((m) => `<li>${escapeHtml(m)}</li>`)
      .join("");

    // Renderizar tarjetas de los 4 anillos con radio + área en km² + chips de intersección
    dom.ringsResultsList.innerHTML = ringEvaluations
      .map(({ def, radius, areaKm2, hitProhibited, hitCaution }) => {
        const chips = [];
        hitProhibited.forEach((z) => {
          chips.push(
            `<span class="zone-chip chip-prohibited" title="${escapeHtml(
              z.name
            )}">&#9888; ${escapeHtml(z.code)}</span>`
          );
        });
        hitCaution.forEach((z) => {
          chips.push(
            `<span class="zone-chip chip-caution" title="${escapeHtml(
              z.name
            )}">&#9888; ${escapeHtml(z.code)}</span>`
          );
        });
        if (chips.length === 0) {
          chips.push(`<span class="zone-chip chip-clear">&#10003; Sin intersección</span>`);
        }

        return `
          <div class="effect-item">
            <div class="effect-head">
              <span class="effect-title">
                <span class="effect-circle-icon" style="background:${def.color}"></span>
                ${escapeHtml(def.name)}
              </span>
              <span class="effect-metrics">
                ${formatRadius(radius)} (${formatAreaKm2(areaKm2)})
              </span>
            </div>
            <p class="effect-desc">${escapeHtml(
              def.getDescription(profile, state, wind)
            )}</p>
            <div class="effect-zones-row">${chips.join("")}</div>
          </div>
        `;
      })
      .join("");

    updatePostflightRingComparison();
  }

  /* ==========================================================================
     ANÁLISIS POSTVUELO (IMPORTADOR NATIVO .CSV / .KML DE DJI / AIRDATA)
     ========================================================================== */

  function showPostflightStatus(message, tone = "info") {
    dom.postflightStatus.textContent = message;
    dom.postflightStatus.classList.remove("hidden", "pf-ok", "pf-error");
    if (tone === "ok") dom.postflightStatus.classList.add("pf-ok");
    else if (tone === "error") dom.postflightStatus.classList.add("pf-error");
  }

  function formatDurationMinSec(totalSeconds) {
    if (typeof totalSeconds !== "number" || !Number.isFinite(totalSeconds) || totalSeconds < 0) {
      return "No disponible";
    }
    const rounded = Math.round(totalSeconds);
    const mins = Math.floor(rounded / 60);
    const secs = rounded % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} min`;
  }

  function isValidCoordPair(lat, lng) {
    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180 &&
      !(Math.abs(lat) < 1e-6 && Math.abs(lng) < 1e-6)
    );
  }

  /**
   * Parsea archivos .KML (Airdata UAV / PhantomHelp) buscando <LineString> o <gx:Track>
   */
  function parseKmlFlightLog(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, "application/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
      throw new Error("El archivo .KML no tiene formato XML válido.");
    }

    const points = [];

    // 1. Buscar <LineString><coordinates>
    const lineStrings = doc.getElementsByTagName("LineString");
    for (let i = 0; i < lineStrings.length; i++) {
      const coordsNodes = lineStrings[i].getElementsByTagName("coordinates");
      for (let j = 0; j < coordsNodes.length; j++) {
        const raw = (coordsNodes[j].textContent || "").trim();
        if (!raw) continue;
        const tokens = raw.split(/\s+/);
        tokens.forEach((tok) => {
          const parts = tok.split(",");
          if (parts.length < 2) return;
          const lng = parseFloat(parts[0]);
          const lat = parseFloat(parts[1]);
          const alt = parts.length >= 3 ? parseFloat(parts[2]) : null;
          if (isValidCoordPair(lat, lng)) {
            points.push({
              lat,
              lng,
              altM: Number.isFinite(alt) ? alt : null,
              battPct: null,
              timeSec: null
            });
          }
        });
      }
    }

    // 2. Fallback: <gx:Track> (<gx:coord> o coord con <when>)
    if (points.length === 0) {
      const tracks = doc.getElementsByTagNameNS("*", "Track");
      for (let i = 0; i < tracks.length; i++) {
        const whenNodes = tracks[i].getElementsByTagName("when");
        const coordNodes = tracks[i].getElementsByTagNameNS("*", "coord");
        for (let j = 0; j < coordNodes.length; j++) {
          const parts = (coordNodes[j].textContent || "").trim().split(/\s+/);
          if (parts.length < 2) continue;
          const lng = parseFloat(parts[0]);
          const lat = parseFloat(parts[1]);
          const alt = parts.length >= 3 ? parseFloat(parts[2]) : null;
          let timeSec = null;
          if (whenNodes[j] && whenNodes[j].textContent) {
            const ms = Date.parse(whenNodes[j].textContent.trim());
            if (Number.isFinite(ms)) timeSec = ms / 1000;
          }
          if (isValidCoordPair(lat, lng)) {
            points.push({
              lat,
              lng,
              altM: Number.isFinite(alt) ? alt : null,
              battPct: null,
              timeSec
            });
          }
        }
      }
    }

    return points;
  }

  /**
   * Divide una línea CSV respetando comillas dobles
   */
  function splitCsvLine(line, delimiter) {
    const out = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  }

  /**
   * Parsea archivos .CSV exportados desde PhantomHelp / Airdata UAV
   */
  function parseCsvFlightLog(csvText) {
    const rawLines = csvText
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);

    if (rawLines.length < 2) return [];

    let delimiter = ",";
    let headerIdx = 0;

    if (/^sep=./i.test(rawLines[0].trim())) {
      delimiter = rawLines[0].trim().slice(4, 5) || ",";
      headerIdx = 1;
    }

    if (headerIdx >= rawLines.length - 1) return [];

    const headerLine = rawLines[headerIdx];
    if (delimiter === "," && !headerLine.includes(",") && headerLine.includes(";")) {
      delimiter = ";";
    }

    const headers = splitCsvLine(headerLine, delimiter).map((h) => h.toLowerCase());

    const findCol = (candidates) => {
      for (const cand of candidates) {
        const exact = headers.indexOf(cand);
        if (exact !== -1) return exact;
      }
      for (const cand of candidates) {
        const partial = headers.findIndex((h) => h.includes(cand));
        if (partial !== -1) return partial;
      }
      return -1;
    };

    const latIdx = findCol(["osd.latitude", "latitude", "lat"]);
    const lngIdx = findCol(["osd.longitude", "longitude", "lng", "lon"]);
    if (latIdx === -1 || lngIdx === -1) {
      throw new Error(
        "El CSV no contiene columnas de latitud/longitud reconocidas (ej. OSD.latitude / latitude)."
      );
    }

    const altIdx = findCol([
      "osd.height [m]",
      "osd.height",
      "height_above_takeoff(feet)",
      "height_above_takeoff(m)",
      "altitude(m)",
      "altitude [m]",
      "altitude"
    ]);
    const altInFeet = altIdx !== -1 && /feet|\[ft\]|\(ft\)/i.test(headers[altIdx]);

    const battIdx = findCol([
      "battery.chargelevel",
      "battery_percent",
      "battery(%)",
      "chargelevel",
      "battery"
    ]);

    const timeIdx = findCol([
      "osd.flytime [s]",
      "osd.flytime",
      "time(millisecond)",
      "time(ms)",
      "time(seconds)",
      "datetime(utc)",
      "datetime",
      "time"
    ]);
    const timeInMs =
      timeIdx !== -1 && /millisecond|\(ms\)|\[ms\]/i.test(headers[timeIdx]);

    const points = [];
    for (let i = headerIdx + 1; i < rawLines.length; i++) {
      const cols = splitCsvLine(rawLines[i], delimiter);
      if (cols.length <= Math.max(latIdx, lngIdx)) continue;

      const lat = parseFloat(cols[latIdx]);
      const lng = parseFloat(cols[lngIdx]);
      if (!isValidCoordPair(lat, lng)) continue;

      let altM = null;
      if (altIdx !== -1 && cols[altIdx] !== "") {
        const rawAlt = parseFloat(cols[altIdx]);
        if (Number.isFinite(rawAlt)) {
          altM = altInFeet ? rawAlt * 0.3048 : rawAlt;
        }
      }

      let battPct = null;
      if (battIdx !== -1 && cols[battIdx] !== "") {
        const rawBatt = parseFloat(cols[battIdx]);
        if (Number.isFinite(rawBatt) && rawBatt >= 0 && rawBatt <= 100) {
          battPct = rawBatt;
        }
      }

      let timeSec = null;
      if (timeIdx !== -1 && cols[timeIdx] !== "") {
        const rawTime = cols[timeIdx];
        const numTime = Number(rawTime);
        if (Number.isFinite(numTime)) {
          timeSec = timeInMs ? numTime / 1000 : numTime;
        } else {
          const parsedMs = Date.parse(rawTime);
          if (Number.isFinite(parsedMs)) timeSec = parsedMs / 1000;
        }
      }

      points.push({ lat, lng, altM, battPct, timeSec });
    }

    return points;
  }

  function analyzeFlightTrack(points) {
    const takeoff = points[0];
    let totalDistMeters = 0;
    let maxDistFromHomeMeters = 0;
    let maxAltMeters = null;

    let firstBatt = null;
    let lastBatt = null;
    let minTime = null;
    let maxTime = null;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (i > 0) {
        totalDistMeters += haversineMeters(points[i - 1], p);
      }
      const dHome = haversineMeters(takeoff, p);
      if (dHome > maxDistFromHomeMeters) {
        maxDistFromHomeMeters = dHome;
      }

      if (p.altM !== null && (maxAltMeters === null || p.altM > maxAltMeters)) {
        maxAltMeters = p.altM;
      }

      if (p.battPct !== null) {
        if (firstBatt === null) firstBatt = p.battPct;
        lastBatt = p.battPct;
      }

      if (p.timeSec !== null) {
        if (minTime === null || p.timeSec < minTime) minTime = p.timeSec;
        if (maxTime === null || p.timeSec > maxTime) maxTime = p.timeSec;
      }
    }

    // Normalizar altitud relativa si KML trae altitud MSL (> 1,500 m en CDMX)
    let isRelativeAlt = true;
    if (maxAltMeters !== null && points[0].altM !== null && points[0].altM > 600) {
      const baseAlt = points[0].altM;
      let maxAgl = 0;
      points.forEach((p) => {
        if (p.altM !== null) {
          const agl = p.altM - baseAlt;
          if (agl > maxAgl) maxAgl = agl;
        }
      });
      maxAltMeters = maxAgl;
      isRelativeAlt = false;
    }

    const durationSec =
      minTime !== null && maxTime !== null && maxTime >= minTime
        ? maxTime - minTime
        : null;

    return {
      pointCount: points.length,
      takeoff,
      landing: points[points.length - 1],
      totalDistMeters,
      maxDistFromHomeMeters,
      maxAltMeters,
      isRelativeAlt,
      firstBatt,
      lastBatt,
      durationSec
    };
  }

  function updatePostflightRingComparison() {
    const summary = state.postflightSummary;
    if (!summary) return;

    const d = summary.maxDistFromHomeMeters;
    dom.pfRingBadge.classList.remove("chip-clear", "chip-caution", "chip-prohibited");

    if (d <= state.radii.r1) {
      dom.pfRingBadge.classList.add("chip-clear");
      dom.pfRingBadge.textContent = "Dentro de VLOS";
    } else if (d <= state.radii.r2) {
      dom.pfRingBadge.classList.add("chip-caution");
      dom.pfRingBadge.textContent = "Dentro de Urbano";
    } else if (d <= state.radii.r3) {
      dom.pfRingBadge.classList.add("chip-caution");
      dom.pfRingBadge.textContent = "Zona RTH";
    } else {
      dom.pfRingBadge.classList.add("chip-prohibited");
      dom.pfRingBadge.textContent = "Excedió límite RTH";
    }
  }

  function renderPostflightTrack(points, fileName) {
    state.postflightGroup.clearLayers();

    const latlngs = points.map((p) => [p.lat, p.lng]);
    const trackLine = L.polyline(latlngs, {
      pane: "postflightPane",
      color: "#00f5d4",
      weight: 3.2,
      opacity: 0.95
    }).addTo(state.postflightGroup);

    const startPt = points[0];
    const endPt = points[points.length - 1];

    L.circleMarker([startPt.lat, startPt.lng], {
      pane: "postflightPane",
      radius: 7,
      color: "#052e2b",
      weight: 2,
      fillColor: "#22c55e",
      fillOpacity: 1
    })
      .bindPopup(`<strong>Inicio de vuelo</strong><br/>${startPt.lat.toFixed(6)}, ${startPt.lng.toFixed(6)}`)
      .bindTooltip("Inicio", { direction: "top" })
      .addTo(state.postflightGroup);

    L.circleMarker([endPt.lat, endPt.lng], {
      pane: "postflightPane",
      radius: 7,
      color: "#052e2b",
      weight: 2,
      fillColor: "#00f5d4",
      fillOpacity: 1
    })
      .bindPopup(`<strong>Aterrizaje</strong><br/>${endPt.lat.toFixed(6)}, ${endPt.lng.toFixed(6)}`)
      .bindTooltip("Aterrizaje", { direction: "top" })
      .addTo(state.postflightGroup);

    const summary = analyzeFlightTrack(points);
    state.postflightSummary = summary;

    dom.pfMaxHomeDist.textContent = formatRadius(summary.maxDistFromHomeMeters);
    dom.pfTotalDist.textContent = `${(summary.totalDistMeters / 1000).toFixed(2)} km`;

    if (summary.maxAltMeters !== null) {
      dom.pfMaxAlt.textContent = `${Math.round(summary.maxAltMeters)} m AGL`;
      const overCeiling = summary.maxAltMeters > 122;
      dom.pfMaxAlt.classList.toggle("pf-alt-danger", overCeiling);
      dom.pfAltAlert.classList.toggle("hidden", !overCeiling);
    } else {
      dom.pfMaxAlt.textContent = "No disponible";
      dom.pfMaxAlt.classList.remove("pf-alt-danger");
      dom.pfAltAlert.classList.add("hidden");
    }

    if (summary.firstBatt !== null && summary.lastBatt !== null) {
      const used = Math.max(0, Math.round(summary.firstBatt - summary.lastBatt));
      dom.pfBattery.textContent = `${Math.round(summary.firstBatt)}% → ${Math.round(
        summary.lastBatt
      )}% (-${used}%)`;
    } else {
      dom.pfBattery.textContent = "N/D en archivo";
    }

    dom.pfDuration.textContent = formatDurationMinSec(summary.durationSec);

    updatePostflightRingComparison();
    dom.postflightMetrics.classList.remove("hidden");
    dom.btnClearPostflight.disabled = false;
    showPostflightStatus(
      `Ruta cargada: ${fileName} (${summary.pointCount.toLocaleString("es-MX")} puntos GPS).`,
      "ok"
    );

    state.map.fitBounds(trackLine.getBounds(), { padding: [36, 36] });
  }

  function clearPostflightTrack() {
    if (state.postflightGroup) {
      state.postflightGroup.clearLayers();
    }
    state.postflightSummary = null;
    dom.postflightFileInput.value = "";
    dom.postflightMetrics.classList.add("hidden");
    dom.postflightStatus.classList.add("hidden");
    dom.btnClearPostflight.disabled = true;
  }

  function handlePostflightFileSelected(file) {
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    if (ext !== "csv" && ext !== "kml") {
      showPostflightStatus("Formato no soportado. Selecciona un archivo .CSV o .KML.", "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "").trim();
        if (!text) {
          throw new Error("El archivo seleccionado está vacío.");
        }
        const points =
          ext === "kml" ? parseKmlFlightLog(text) : parseCsvFlightLog(text);
        if (!points || points.length < 2) {
          throw new Error(
            "No se encontraron suficientes coordenadas GPS válidas (mínimo 2 puntos)."
          );
        }
        renderPostflightTrack(points, file.name);
      } catch (err) {
        clearPostflightTrack();
        showPostflightStatus(
          err && err.message ? err.message : "No fue posible procesar el registro de vuelo.",
          "error"
        );
      }
    };
    reader.onerror = () => {
      showPostflightStatus("Error al leer el archivo local.", "error");
    };
    reader.readAsText(file);
  }

  /* ==========================================================================
     SINCRONIZACIÓN DE CONTROLES, PERFILES, BATERÍA, VIENTO Y FCC/CE
     ========================================================================== */

  function populateSelects() {
    dom.presetSelect.innerHTML = "";
    DATA.homePoints.forEach((hp) => {
      const opt = document.createElement("option");
      opt.value = hp.id;
      opt.textContent = hp.name;
      dom.presetSelect.appendChild(opt);
    });
    const customPreset = document.createElement("option");
    customPreset.value = "custom";
    customPreset.textContent = "Ubicación personalizada (arrastrada / buscada)";
    dom.presetSelect.appendChild(customPreset);
    dom.presetSelect.value = state.selectedPresetId;

    dom.aircraftSelect.innerHTML = "";
    Object.values(DATA.aircraftProfiles).forEach((prof) => {
      const opt = document.createElement("option");
      opt.value = prof.id;
      opt.textContent = prof.name;
      dom.aircraftSelect.appendChild(opt);
    });
    dom.aircraftSelect.value = state.selectedProfileId;
  }

  function syncControlsUI() {
    const profile = getActiveProfile();
    dom.aircraftNote.textContent = profile.note;

    // Actualizar etiquetas dinámicas del selector FCC vs CE según el dron activo
    const fccKm = (profile.maxTheoryFccMeters / 1000).toFixed(0);
    const ceKm = (profile.maxTheoryCeMeters / 1000).toFixed(0);
    dom.btnRfFcc.textContent = `FCC (${fccKm} km)`;
    dom.btnRfCe.textContent = `CE (${ceKm} km)`;

    dom.rfBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.rf === state.rfStandard);
    });

    dom.windBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.wind === state.windLevel);
    });

    dom.sliderBattery.value = state.batteryPct;
    dom.valBattery.textContent = `${state.batteryPct}%`;
    dom.valBattery.classList.toggle("batt-critical", state.batteryPct <= 30);

    dom.sliderR1.value = state.radii.r1;
    dom.valR1.textContent = formatRadius(state.radii.r1);

    dom.sliderR2.value = state.radii.r2;
    dom.valR2.textContent = formatRadius(state.radii.r2);

    dom.sliderR3.value = state.radii.r3;
    dom.valR3.textContent = formatRadius(state.radii.r3);

    dom.sliderR4.value = state.radii.r4;
    dom.valR4.textContent = `${formatRadius(state.radii.r4)} (${state.rfStandard.toUpperCase()})`;
  }

  /**
   * Recalcula Anillos 2 y 3 con base en el perfil, % de batería y viento actuales
   */
  function recalculateDynamicReturnRings() {
    const profile = getActiveProfile();
    const wind = getActiveWind();
    const scaled = computeScaledOperationalRadii(profile, state.batteryPct, wind);
    state.radii.r2 = scaled.r2;
    state.radii.r3 = scaled.r3;
  }

  function applyAircraftProfile(profileId) {
    const profile = DATA.aircraftProfiles[profileId];
    if (!profile) return;
    state.selectedProfileId = profileId;
    dom.aircraftSelect.value = profileId;

    state.radii.r1 = profile.vlosMeters;
    recalculateDynamicReturnRings();
    state.radii.r4 = getProfileMaxRfMeters(profile, state.rfStandard);

    syncControlsUI();
    syncRingsGeometryAndOrder();
    renderLiveTelemetryAndIntersections();
  }

  function setHomePoint(
    coords,
    presetId = "custom",
    panMap = true,
    options = { manual: true }
  ) {
    if (options.manual) {
      state.hasManualPoint = true;
      disableFollowGps();
    }

    state.homeCoords = { lat: coords.lat, lng: coords.lng };
    state.selectedPresetId = presetId;
    dom.presetSelect.value = presetId;

    if (state.homeMarker) {
      state.homeMarker.setLatLng([coords.lat, coords.lng]);
    }
    syncRingsGeometryAndOrder();
    renderLiveTelemetryAndIntersections();

    if (panMap && state.map) {
      state.map.panTo([coords.lat, coords.lng], { animate: true });
    }
  }

  /* ==========================================================================
     GEOLOCALIZACIÓN NATIVA (navigator.geolocation con enableHighAccuracy)
     ========================================================================== */

  const GPS_OPTIONS = {
    enableHighAccuracy: true,
    timeout: 12000,
    maximumAge: 5000
  };

  function showGpsStatus(message, tone = "info") {
    dom.gpsLiveStatus.textContent = message;
    dom.gpsLiveStatus.classList.remove("hidden", "gps-ok", "gps-error");
    if (tone === "ok") dom.gpsLiveStatus.classList.add("gps-ok");
    else if (tone === "error") dom.gpsLiveStatus.classList.add("gps-error");
  }

  function updateGpsAccuracyBadge(accuracyMeters) {
    if (typeof accuracyMeters !== "number" || !Number.isFinite(accuracyMeters)) return;
    state.gpsAccuracyMeters = Math.round(accuracyMeters);
    dom.gpsAccuracyBadge.textContent = `±${state.gpsAccuracyMeters} m`;
    dom.gpsAccuracyBadge.classList.remove("hidden");
  }

  function formatGeolocationError(err) {
    if (!err) return "No fue posible obtener la ubicación GPS.";
    if (err.code === 1) {
      return "Permiso GPS denegado. Habilita la ubicación en tu navegador o mueve el pin H manualmente.";
    }
    if (err.code === 2) {
      return "Señal GPS no disponible en este dispositivo o entorno.";
    }
    if (err.code === 3) {
      return "Tiempo de espera agotado al adquirir señal GPS de alta precisión.";
    }
    return "Error de geolocalización; puedes fijar el punto H manualmente en el mapa.";
  }

  function applyGpsPosition(position, { centerZoom = false, sourceLabel = "GPS" } = {}) {
    const { latitude, longitude, accuracy } = position.coords;
    updateGpsAccuracyBadge(accuracy);
    setHomePoint(
      { lat: latitude, lng: longitude },
      "custom",
      true,
      { manual: false }
    );
    if (centerZoom && state.map && state.map.getZoom() < 14) {
      state.map.setZoom(14);
    }
    showGpsStatus(
      `${sourceLabel} activo: Home Point H actualizado (precisión ±${Math.round(accuracy)} m).`,
      "ok"
    );
  }

  function requestGpsOnce({ isAutoInit = false } = {}) {
    if (!("geolocation" in navigator)) {
      showGpsStatus("Tu navegador no soporta geolocalización GPS.", "error");
      return;
    }

    dom.btnMyGps.disabled = true;
    if (!isAutoInit) {
      showGpsStatus("Adquiriendo señal GPS de alta precisión...", "info");
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        dom.btnMyGps.disabled = false;
        if (isAutoInit && state.hasManualPoint) return;
        applyGpsPosition(pos, { centerZoom: true, sourceLabel: "Mi GPS" });
      },
      (err) => {
        dom.btnMyGps.disabled = false;
        if (isAutoInit && state.hasManualPoint) return;
        showGpsStatus(formatGeolocationError(err), "error");
      },
      GPS_OPTIONS
    );
  }

  function disableFollowGps(customMsg = null) {
    const wasFollowing = state.isFollowingGps || state.gpsWatchId !== null;
    if (state.gpsWatchId !== null && "geolocation" in navigator) {
      navigator.geolocation.clearWatch(state.gpsWatchId);
      state.gpsWatchId = null;
    }
    state.isFollowingGps = false;
    dom.chkFollowGps.checked = false;
    if (wasFollowing && customMsg) {
      showGpsStatus(customMsg, "info");
    }
  }

  function startFollowGps() {
    if (!("geolocation" in navigator)) {
      dom.chkFollowGps.checked = false;
      showGpsStatus("Tu navegador no soporta geolocalización GPS.", "error");
      return;
    }
    if (state.gpsWatchId !== null) return;

    state.hasManualPoint = false;
    state.isFollowingGps = true;
    showGpsStatus("Siguiendo ubicación GPS en tiempo real...", "info");

    state.gpsWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        applyGpsPosition(pos, { centerZoom: false, sourceLabel: "Seguimiento GPS" });
      },
      (err) => {
        disableFollowGps();
        showGpsStatus(formatGeolocationError(err), "error");
      },
      GPS_OPTIONS
    );
  }

  function switchBasemap(basemapKey) {
    if (!state.baseLayers[basemapKey] || basemapKey === state.activeBasemap) return;

    state.map.removeLayer(state.baseLayers[state.activeBasemap]);
    state.baseLayers[basemapKey].addTo(state.map);
    state.activeBasemap = basemapKey;

    if (basemapKey === "satellite" && state.showSatLabels) {
      state.satLabelsLayer.addTo(state.map);
    } else if (state.map.hasLayer(state.satLabelsLayer)) {
      state.map.removeLayer(state.satLabelsLayer);
    }

    dom.basemapBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.basemap === basemapKey);
    });
  }

  function showSearchFeedback(msg) {
    dom.searchFeedback.textContent = msg;
    dom.searchFeedback.classList.remove("hidden");
  }

  async function handleLocationSearch(query) {
    const clean = query.trim();
    if (!clean) return;

    const coordMatch = clean.match(
      /^([+-]?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/
    );
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lng = parseFloat(coordMatch[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        setHomePoint({ lat, lng }, "custom", true);
        showSearchFeedback(`Coordenada GPS fijada: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        return;
      }
    }

    dom.searchBtn.disabled = true;
    showSearchFeedback("Buscando ubicación en OpenStreetMap...");

    try {
      const qWithContext = /cdmx|ciudad de m[eé]xico|mexico/i.test(clean)
        ? clean
        : `${clean}, Ciudad de México`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=${encodeURIComponent(
        qWithContext
      )}`;

      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const results = await res.json();
      if (!Array.isArray(results) || results.length === 0) {
        showSearchFeedback("Sin resultados. Prueba otra dirección o escribe lat, lng.");
        return;
      }

      const top = results[0];
      setHomePoint({ lat: parseFloat(top.lat), lng: parseFloat(top.lon) }, "custom", true);
      if (state.map.getZoom() < 13) state.map.setZoom(13);

      const shortLabel = String(top.display_name || clean).split(",").slice(0, 3).join(",");
      showSearchFeedback(`Ubicado: ${shortLabel}`);
    } catch (_) {
      showSearchFeedback(
        "Búsqueda por red no disponible; ingresa coordenadas lat, lng directamente."
      );
    } finally {
      dom.searchBtn.disabled = false;
    }
  }

  /* ==========================================================================
     EVENTOS DE INTERFAZ
     ========================================================================== */

  function bindEvents() {
    dom.btnToggleSidebar.addEventListener("click", () => {
      const collapsed = dom.layout.classList.toggle("sidebar-collapsed");
      dom.btnToggleSidebar.setAttribute("aria-expanded", String(!collapsed));
      dom.collapseArrow.innerHTML = collapsed ? "&#9664;" : "&#9654;";
      setTimeout(() => state.map.invalidateSize(), 260);
    });

    dom.btnMyGps.addEventListener("click", () => {
      state.hasManualPoint = false;
      requestGpsOnce({ isAutoInit: false });
    });

    dom.chkFollowGps.addEventListener("change", (e) => {
      if (e.target.checked) startFollowGps();
      else disableFollowGps("Seguimiento GPS desactivado.");
    });

    dom.presetSelect.addEventListener("change", (e) => {
      const found = DATA.homePoints.find((hp) => hp.id === e.target.value);
      if (found) setHomePoint(found.coords, found.id, true);
    });

    dom.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleLocationSearch(dom.searchInput.value);
    });

    dom.aircraftSelect.addEventListener("change", (e) => {
      applyAircraftProfile(e.target.value);
    });

    // Slider de % de Batería actual (20% a 100%) -> escala Anillos 2 y 3 en vivo
    dom.sliderBattery.addEventListener("input", (e) => {
      state.batteryPct = Number(e.target.value);
      recalculateDynamicReturnRings();
      syncControlsUI();
      syncRingsGeometryAndOrder();
      renderLiveTelemetryAndIntersections();
    });

    // Selector de Viento (Calma / Moderado / Fuerte) -> escala Anillos 2 y 3 en vivo
    dom.windBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextWind = btn.dataset.wind;
        if (!DATA.windProfiles[nextWind] || nextWind === state.windLevel) return;
        state.windLevel = nextWind;
        recalculateDynamicReturnRings();
        syncControlsUI();
        syncRingsGeometryAndOrder();
        renderLiveTelemetryAndIntersections();
      });
    });

    // Selector FCC (10 km) vs CE (6 km) -> actualiza Anillo 4 al instante
    dom.rfBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextRf = btn.dataset.rf;
        if (nextRf === state.rfStandard) return;
        state.rfStandard = nextRf;
        state.radii.r4 = getProfileMaxRfMeters(getActiveProfile(), state.rfStandard);
        syncControlsUI();
        syncRingsGeometryAndOrder();
        renderLiveTelemetryAndIntersections();
      });
    });

    // Sliders manuales individuales para ajuste fino de cualquiera de los 4 anillos
    const bindRingSlider = (sliderEl, ringKey) => {
      sliderEl.addEventListener("input", (e) => {
        state.radii[ringKey] = Number(e.target.value);
        syncControlsUI();
        syncRingsGeometryAndOrder();
        renderLiveTelemetryAndIntersections();
      });
    };

    bindRingSlider(dom.sliderR1, "r1");
    bindRingSlider(dom.sliderR2, "r2");
    bindRingSlider(dom.sliderR3, "r3");
    bindRingSlider(dom.sliderR4, "r4");

    dom.basemapBtns.forEach((btn) => {
      btn.addEventListener("click", () => switchBasemap(btn.dataset.basemap));
    });

    dom.chkRings.addEventListener("change", (e) => {
      state.showRings = e.target.checked;
      RING_DEFINITIONS.forEach((def) => {
        const c = state.ringCircles[def.key];
        if (!c) return;
        if (state.showRings) c.addTo(state.map);
        else state.map.removeLayer(c);
      });
      if (state.showRings) syncRingsGeometryAndOrder();
    });

    dom.chkProhibited.addEventListener("change", (e) => {
      state.showProhibited = e.target.checked;
      if (state.showProhibited) state.prohibitedGroup.addTo(state.map);
      else state.map.removeLayer(state.prohibitedGroup);
    });

    dom.chkCaution.addEventListener("change", (e) => {
      state.showCaution = e.target.checked;
      if (state.showCaution) state.cautionGroup.addTo(state.map);
      else state.map.removeLayer(state.cautionGroup);
    });

    dom.chkSatLabels.addEventListener("change", (e) => {
      state.showSatLabels = e.target.checked;
      if (state.activeBasemap === "satellite") {
        if (state.showSatLabels) state.satLabelsLayer.addTo(state.map);
        else state.map.removeLayer(state.satLabelsLayer);
      }
    });

    dom.btnFitRings.addEventListener("click", () => {
      const maxRadiusKey = RING_DEFINITIONS.reduce(
        (maxK, cur) => (state.radii[cur.key] > state.radii[maxK] ? cur.key : maxK),
        "r1"
      );
      const outerCircle = state.ringCircles[maxRadiusKey];
      if (outerCircle) {
        const bounds = state.map.hasLayer(outerCircle)
          ? outerCircle.getBounds()
          : L.latLng(state.homeCoords.lat, state.homeCoords.lng).toBounds(
              state.radii[maxRadiusKey] * 2
            );
        state.map.fitBounds(bounds, { padding: [28, 28] });
      }
    });

    dom.btnCenterHome.addEventListener("click", () => {
      state.map.panTo([state.homeCoords.lat, state.homeCoords.lng], { animate: true });
    });

    dom.btnFitUrban.addEventListener("click", () => {
      const bounds = L.latLng(state.homeCoords.lat, state.homeCoords.lng).toBounds(
        Math.max(state.radii.r2, 1500) * 2.2
      );
      state.map.fitBounds(bounds, { padding: [24, 24] });
    });

    dom.btnResetSliders.addEventListener("click", () => {
      state.batteryPct = 100;
      state.windLevel = "calm";
      state.rfStandard = "fcc";
      applyAircraftProfile("dji_mini_3");
    });

    dom.btnCopyGps.addEventListener("click", async () => {
      const text = `${state.homeCoords.lat.toFixed(6)}, ${state.homeCoords.lng.toFixed(6)}`;
      try {
        await navigator.clipboard.writeText(text);
        const prev = dom.btnCopyGps.textContent;
        dom.btnCopyGps.textContent = "¡Copiado!";
        setTimeout(() => {
          dom.btnCopyGps.textContent = prev;
        }, 1400);
      } catch (_) {
        dom.searchInput.value = text;
        dom.searchInput.select();
      }
    });

    // Importador Postvuelo (.CSV / .KML)
    dom.btnLoadPostflight.addEventListener("click", () => {
      dom.postflightFileInput.click();
    });

    dom.postflightFileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handlePostflightFileSelected(file);
    });

    dom.btnClearPostflight.addEventListener("click", clearPostflightTrack);
  }

  /* ==========================================================================
     ARRANQUE
     ========================================================================== */

  function bootstrap() {
    populateSelects();
    syncControlsUI();
    initLeafletMap();
    bindEvents();
    syncRingsGeometryAndOrder();
    renderLiveTelemetryAndIntersections();
    requestGpsOnce({ isAutoInit: true });
  }

  bootstrap();
})();
