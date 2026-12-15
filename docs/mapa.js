// Mapa de coropletas: cuántas referencias (de la búsqueda actual) hay por país.
// Usa solo los contornos de paises.js (sin teselas de internet), así funciona sin conexión.

const Mapa = (() => {
  let mapa = null;
  let capa = null;
  const COLORES = ["#eef3f8", "#c6dbef", "#9ecae1", "#6baed6", "#3182bd", "#08519c"];
  const CORTES = [1, 3, 10, 30, 100];      // 0 | 1-2 | 3-9 | 10-29 | 30-99 | 100+

  function color(n) {
    let k = 0;
    while (k < CORTES.length && n >= CORTES[k]) k++;
    return COLORES[k];
  }

  // Conteos: nombre del país en el mapa -> nº de referencias; y lugares sin contorno
  function contar() {
    const enMapa = new Map(), sinMapa = new Map(), nombreGeo = new Map();
    for (const r of resultados) {
      const vistos = new Set();
      for (const p of r._paises) {
        const destino = BIB.mapa[p];
        if (destino) {
          if (vistos.has(destino)) continue;
          vistos.add(destino);
          enMapa.set(destino, (enMapa.get(destino) || 0) + 1);
          if (!nombreGeo.has(destino)) nombreGeo.set(destino, p);
        } else {
          sinMapa.set(p, (sinMapa.get(p) || 0) + 1);
        }
      }
    }
    return { enMapa, sinMapa, nombreGeo };
  }

  function mostrar() {
    const { enMapa, sinMapa, nombreGeo } = contar();
    if (!mapa) {
      mapa = L.map("mapa", { worldCopyJump: true, attributionControl: true }).setView([15, 0], 2);
      mapa.attributionControl.setPrefix("Leaflet · Natural Earth");
    }
    if (capa) capa.remove();
    capa = L.geoJSON(PAISES, {
      style: f => ({ fillColor: color(enMapa.get(f.properties.n) || 0), fillOpacity: 1,
                     color: "#8a9aab", weight: 0.6 }),
      onEachFeature: (f, capaPais) => {
        const n = enMapa.get(f.properties.n) || 0;
        capaPais.bindTooltip(`${esc(nombreGeo.get(f.properties.n) || f.properties.n)}: ${n}`, { sticky: true });
        if (n) capaPais.on("click", () => {
          estado.vista = "lista";
          alternarCondicion(condicion("geo", nombreGeo.get(f.properties.n)));
        });
      },
    }).addTo(mapa);
    setTimeout(() => mapa.invalidateSize(), 0);

    // Panel izquierdo: leyenda y lugares sin contorno
    const rangos = ["0", "1–2", "3–9", "10–29", "30–99", "100+"];
    const regiones = [...sinMapa.entries()].sort((a, b) => b[1] - a[1]);
    const izq = document.getElementById("izquierda");
    izq.innerHTML = `
      <div class="filtro"><h3>${t("m_leyenda")}</h3>
        <ul class="leyenda">${COLORES.map((c, i) => `<li><span class="cuadro" style="background:${c}"></span>${rangos[i]}</li>`).join("")}</ul>
        <p class="nota">${t("m_clic")}</p></div>
      <div class="filtro"><h3>${t("m_regiones")}</h3>
        <ul>${regiones.map(([p, n]) => `<li data-cond="${esc(condicion("geo", p))}"><span>${esc(p)}</span><span class="n">${n}</span></li>`).join("")}</ul></div>`;
    izq.querySelectorAll("li[data-cond]").forEach(li => li.onclick = () => {
      estado.vista = "lista";
      alternarCondicion(li.dataset.cond);
    });
  }

  return { mostrar };
})();
