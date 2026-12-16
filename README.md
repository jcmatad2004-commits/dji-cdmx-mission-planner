# DRONEMAP CDMX — Simulador GIS de Alcance y Espacio Aéreo (Leaflet • 100% Gratis)

Aplicación web GIS interactiva inspirada en **NUKEMAP** para planear misiones recreativas de drones en la Ciudad de México (`2,240 m s. n. m.`). Construida con **Leaflet.js + OpenStreetMap (Calles y Modo Oscuro vía filtro CSS) + Esri World Imagery (Satélite)**, funciona **100% gratis, sin API Key y sin tarjeta de crédito**.

---

## 1. Perfil Predeterminado: DJI Mini 3 (Calibrado a CDMX)

- **Especificación:** Transmisión **DJI O2**, peso **< 249 g** (Micro RPAS), batería estándar **38 min** (~31 min efectivos en altitud CDMX), resistencia a viento **Nivel 5 (`10.7 m/s`)**.
- **4 Anillos Concéntricos Predeterminados:**
  1. **Anillo 1 (Verde — VLOS / Norma AFAC):** `457 m` (`0.66 km²`) — Límite visual horizontal NOM-107-SCT3 con recordatorio permanente de **techo máximo `122 m AGL`**.
  2. **Anillo 2 (Amarillo — Alcance Urbano Realista DJI O2):** `1,500 m` (`7.07 km²`) — Operación confiable en ciudad con edificios e interferencia Wi-Fi.
  3. **Anillo 3 (Naranja — Límite Prudente RTH):** `3,000 m` (`28.27 km²`) — Zonas despejadas con reserva segura de batería y resistencia a viento Nivel 5.
  4. **Anillo 4 (Rojo tenue punteado — Máximo Teórico DJI O2):** Selector en vivo entre **`FCC (10,000 m / 10 km)`** y **`CE (6,000 m / 6 km)`**.

---

## 2. Escalado Dinámico en Tiempo Real

- **Slider de Batería Actual (`20%` a `100%`):** Contrae o expande automáticamente los **Anillos 2 y 3** respetando el umbral crítico del `20%` de reserva RTH.
- **Selector de Viento (`Calma` / `Moderado` / `Fuerte`):** Penaliza dinámicamente los **Anillos 2 y 3** para asegurar velocidad respecto al suelo en el regreso contra viento a `2,240 m s. n. m.`.
- **Arrastre del Pin a 60 FPS:** Al arrastrar el marcador central por CDMX (o hacer clic / buscar dirección), recalcula coordenadas GPS, áreas ($\text{km}^2$) e intersección con **MMP-9**, **MMP-10**, **MMP-11**, **AICM/AIFA (`9.2 km`)** y **Helipuertos (`900 m`)**.

---

## 3. Ejecución Local

Haz doble clic sobre `index.html` o ejecuta un servidor local opcional:

```powershell
cd "C:\Users\carlo\.gemini\antigravity\scratch\dji-cdmx-mission-planner"
python -m http.server 8080
```
Luego abre `http://localhost:8080`.
