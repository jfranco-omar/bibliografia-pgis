// Grafo de similitud al estilo Connected Papers.
// Dos referencias se parecen si comparten conceptos (palabras clave), autores o lugares.
// La fórmula es la misma que similitud() en construir_datos.py (sirve para comprobarla).

const Grafo = (() => {
  const pesos = { c: 1.0, a: 1.0, l: 0.3 };   // conceptos, autores, lugares
  let nNodos = 30;
  let umbral = 0.15;
  const MAX_POR_NODO = 5;    // conexiones más fuertes que conserva cada nodo
  let cy = null;
  let dibujado = "";      // firma (semilla + parámetros) de lo que está dibujado
  let nodos = [];         // [{r, sim}] la semilla primero
  let indice = null;      // rasgo -> referencias que lo tienen (para no comparar contra todas)

  // --- Preparación: vectores con pesos idf y normas -------------------------
  function preparar() {
    if (indice) return;
    indice = { c: new Map(), a: new Map(), l: new Map() };
    const norma = m => Math.sqrt([...m.values()].reduce((s, x) => s + x * x, 0));
    for (const r of REFS) {
      r._vc = new Map(r.c.map(([i, w]) => [i, w * BIB.idf_c[i]]));
      r._va = new Map(r.a.map(i => [i, BIB.idf_a[i]]));
      r._vl = new Map(r.l.map(i => [i, BIB.idf_l[i]]));
      r._nc = norma(r._vc); r._na = norma(r._va); r._nl = norma(r._vl);
      for (const b of ["c", "a", "l"])
        for (const k of r["_v" + b].keys()) {
          if (!indice[b].has(k)) indice[b].set(k, []);
          indice[b].get(k).push(r);
        }
    }
  }

  function coseno(u, v, nu, nv) {
    const [chico, grande] = u.size < v.size ? [u, v] : [v, u];
    let s = 0;
    for (const [k, x] of chico) { const y = grande.get(k); if (y) s += x * y; }
    return s / (nu * nv);
  }

  // Coseno por bloque, promediado con los pesos; solo cuentan los bloques que ambas tienen.
  function similitud(x, y) {
    let num = 0, den = 0;
    for (const b of ["c", "a", "l"]) {
      const w = pesos[b], u = x["_v" + b], v = y["_v" + b];
      if (!w || !u.size || !v.size || !x["_n" + b] || !y["_n" + b]) continue;
      num += w * coseno(u, v, x["_n" + b], y["_n" + b]);
      den += w;
    }
    return den ? num / den : 0;
  }

  // Lo que comparten dos referencias (para explicar cada arista)
  function compartido(x, y) {
    const comunes = (b, nombres, idf) => [...x["_v" + b].keys()].filter(k => y["_v" + b].has(k))
      .sort((p, q) => idf[q] - idf[p]).map(k => nombres[k]);
    return {
      c: comunes("c", BIB.conceptos, BIB.idf_c),
      a: comunes("a", BIB.autores, BIB.idf_a),
      l: comunes("l", BIB.lugares, BIB.idf_l),
    };
  }

  // --- Construcción del conjunto de nodos y aristas ---------------------------
  function construir(semilla) {
    preparar();
    const candidatos = new Set();
    for (const b of ["c", "a", "l"]) {
      if (!pesos[b]) continue;
      for (const k of semilla["_v" + b].keys()) for (const r of indice[b].get(k)) candidatos.add(r);
    }
    candidatos.delete(semilla);
    const vecinos = [...candidatos].map(r => ({ r, sim: similitud(semilla, r) }))
      .filter(x => x.sim > 0).sort((p, q) => q.sim - p.sim).slice(0, nNodos);
    nodos = [{ r: semilla, sim: 1 }, ...vecinos];

    // Todas las parejas con similitud > 0
    const parejas = [];
    for (let i = 0; i < nodos.length; i++)
      for (let j = i + 1; j < nodos.length; j++) {
        const s = i === 0 ? nodos[j].sim : similitud(nodos[i].r, nodos[j].r);
        if (s > 0) parejas.push({ i, j, s });
      }
    // Cada nodo conserva solo sus K conexiones más fuertes (si superan el umbral).
    // Así el grafo no se vuelve una maraña; la más fuerte se conserva siempre para que nadie quede suelto.
    const porNodo = nodos.map(() => []);
    for (const a of parejas) { porNodo[a.i].push(a); porNodo[a.j].push(a); }
    const elegidas = new Set();
    porNodo.forEach(lista => {
      lista.sort((p, q) => q.s - p.s);
      lista.forEach((a, k) => { if (k === 0 || (k < MAX_POR_NODO && a.s >= umbral)) elegidas.add(a); });
    });
    const aristas = [...elegidas];
    const grado = new Array(nodos.length).fill(0);   // nº de conexiones de cada nodo
    aristas.forEach(a => { grado[a.i]++; grado[a.j]++; });
    return { aristas, grado };
  }

  // Año -> color (claro = antiguo, oscuro = reciente), como Connected Papers
  function colorAnio(an) {
    if (!an) return "#c8c8c8";
    const f = Math.min(1, Math.max(0, (an - 1985) / 41));
    const de = [214, 230, 245], a = [8, 48, 107];
    return `rgb(${de.map((c, i) => Math.round(c + (a[i] - c) * f)).join(",")})`;
  }

  function dibujar() {
    const semilla = POR_ID[estado.semilla];
    const firma = [estado.semilla, pesos.c, pesos.a, pesos.l, nNodos, umbral].join("|");
    if (cy && firma === dibujado) { cy.resize(); return; }
    dibujado = firma;
    const { aristas, grado } = construir(semilla);
    const maxGrado = Math.max(1, ...grado);
    const elementos = [
      ...nodos.map(({ r }, k) => ({
        data: { id: r.id, label: etiquetaCorta(r), color: colorAnio(r.an), tam: Math.round(14 + 26 * Math.sqrt(grado[k] / maxGrado)) },
        classes: k === 0 ? "semilla" : "",
      })),
      ...aristas.map(a => ({ data: { id: nodos[a.i].r.id + "-" + nodos[a.j].r.id,
        source: nodos[a.i].r.id, target: nodos[a.j].r.id, w: a.s } })),
    ];
    if (cy) cy.destroy();
    cy = cytoscape({
      container: document.getElementById("cy"),
      elements: elementos,
      minZoom: 0.2, maxZoom: 3,
      style: [
        { selector: "node", style: {
          "background-color": "data(color)", width: "data(tam)", height: "data(tam)",
          label: "data(label)", "font-size": 11, color: "#333", "text-valign": "bottom", "text-margin-y": 3,
          "border-width": 1, "border-color": "#fff" } },
        { selector: "node.semilla", style: { "border-width": 4, "border-color": "#e8590c", "font-weight": "bold" } },
        { selector: "node:selected", style: { "border-width": 4, "border-color": "#111" } },
        { selector: "edge", style: {
          "curve-style": "straight", width: "mapData(w, 0, 1, 0.6, 9)", "line-color": "#9fb0c2",
          opacity: "mapData(w, 0, 1, 0.3, 0.95)" } },
        { selector: "edge.resaltada", style: { "line-color": "#e8590c", opacity: 1 } },
      ],
      layout: {
        name: "cose", animate: false, randomize: true, fit: true, padding: 30,
        idealEdgeLength: e => 40 + 160 * (1 - e.data("w")),   // más similares = más cerca
        nodeRepulsion: () => 80000, nodeOverlap: 40, gravity: 0.6, numIter: 2500, componentSpacing: 60,
        nodeDimensionsIncludeLabels: true,
      },
    });

    const tip = document.getElementById("tooltip");
    const mostrarTip = (html, pos) => {
      tip.innerHTML = html; tip.classList.remove("oculto");
      tip.style.left = pos.x + 14 + "px"; tip.style.top = pos.y + 14 + "px";
    };
    cy.on("mouseover", "edge", e => {
      const ed = e.target; ed.addClass("resaltada");
      const x = POR_ID[ed.data("source")], y = POR_ID[ed.data("target")];
      const c = compartido(x, y);
      const partes = [
        c.a.length ? `<b>${t("g_autores")}:</b> ${esc(c.a.join("; "))}` : "",
        c.c.length ? `<b>${t("g_conceptos")}:</b> ${esc(c.c.slice(0, 8).join("; "))}${c.c.length > 8 ? "…" : ""}` : "",
        c.l.length ? `<b>${t("g_lugares")}:</b> ${esc(c.l.join("; "))}` : "",
      ].filter(Boolean);
      mostrarTip(`<div>${esc(etiquetaCorta(x))} ↔ ${esc(etiquetaCorta(y))}</div>${partes.join("<br>")}
        <div class="sim">${t("g_similitud")}: ${ed.data("w").toFixed(2)}</div>`, e.renderedPosition);
    });
    cy.on("mouseout", "edge", e => { e.target.removeClass("resaltada"); tip.classList.add("oculto"); });
    cy.on("mouseover", "node", e => {
      const r = POR_ID[e.target.id()];
      mostrarTip(`<b>${esc(r.ti)}</b><br>${esc(autoresCortos(r))} · ${anioTexto(r)}`, e.renderedPosition);
    });
    cy.on("mouseout", "node", () => tip.classList.add("oculto"));
    cy.on("tap", "node", e => { mostrarFicha(e.target.id()); marcarEnLista(e.target.id()); });
    cy.on("dbltap", "node", e => { estado.semilla = e.target.id(); mostrar(); guardarEnURL(); });
  }

  function marcarEnLista(id) {
    document.querySelectorAll(".lista-grafo li").forEach(li => li.classList.toggle("elegida", li.dataset.id === id));
  }

  // --- Panel izquierdo: semilla, deslizadores y lista de nodos ---------------
  function deslizador(clave, texto, valor, min, max, paso) {
    return `<label class="deslizador">${texto} <output>${valor}</output>
      <input type="range" data-clave="${clave}" min="${min}" max="${max}" step="${paso}" value="${valor}"></label>`;
  }

  function dibujarPanel() {
    const izq = document.getElementById("izquierda");
    const s = POR_ID[estado.semilla];
    izq.innerHTML = `
      <div class="filtro"><h3>${t("g_semilla")}</h3>
        <p class="semilla-titulo">${esc(s.ti)}</p><p class="t-autores">${esc(autoresCortos(s))} · ${anioTexto(s)}</p></div>
      <div class="filtro"><h3>${t("g_pesos")}</h3>
        ${deslizador("c", t("g_conceptos"), pesos.c, 0, 2, 0.1)}
        ${deslizador("a", t("g_autores"), pesos.a, 0, 2, 0.1)}
        ${deslizador("l", t("g_lugares"), pesos.l, 0, 2, 0.1)}
        ${deslizador("n", t("g_nodos"), nNodos, 10, 60, 5)}
        ${deslizador("u", t("g_umbral"), umbral, 0, 0.6, 0.02)}
        <details><summary>${t("g_como")}</summary><p class="nota">${t("g_como_texto")}</p></details>
        <div class="leyenda-anio"><span>${t("g_leyenda_anio")}</span><span>1985</span>
          <span class="degradado"></span><span>2026</span></div>
      </div>
      <div class="filtro"><h3>${t("g_lista")}</h3><ul class="lista-grafo"></ul></div>`;
    let espera;
    izq.querySelectorAll("input[type=range]").forEach(inp => inp.oninput = () => {
      inp.previousElementSibling.textContent = inp.value;
      clearTimeout(espera);
      espera = setTimeout(() => {
        const v = +inp.value, k = inp.dataset.clave;
        if (k === "n") nNodos = v; else if (k === "u") umbral = v; else pesos[k] = v;
        dibujar(); dibujarListaNodos();
      }, 250);
    });
    dibujarListaNodos();
  }

  function dibujarListaNodos() {
    const ul = document.querySelector(".lista-grafo");
    if (!ul) return;
    ul.innerHTML = nodos.slice(1).map(({ r, sim }) => `<li data-id="${r.id}">
        <span class="barra-sim" style="width:${Math.round(sim * 100)}%"></span>
        <b>${esc(etiquetaCorta(r))}</b> ${esc((r.ti || "").slice(0, 70))}</li>`).join("");
    activarLista();
  }

  function activarLista() {
    document.querySelectorAll(".lista-grafo li").forEach(li => li.onclick = () => {
      const n = cy && cy.getElementById(li.dataset.id);
      if (n) { cy.$(":selected").unselect(); n.select(); cy.animate({ center: { eles: n } }, { duration: 300 }); }
      mostrarFicha(li.dataset.id); marcarEnLista(li.dataset.id);
    });
  }

  // --- Entrada: se llama al abrir la pestaña Grafo ---------------------------
  function mostrar() {
    const vacio = document.getElementById("grafo-vacio");
    const s = POR_ID[estado.semilla];
    if (!s) {
      // Sin semilla: sugerir las primeras referencias de la búsqueda actual
      document.getElementById("izquierda").innerHTML = "";
      vacio.innerHTML = `<p>${t("g_sin_semilla")}</p><ul class="sugerencias">${resultados.slice(0, 8).map(r =>
        `<li data-id="${r.id}">${esc(etiquetaCorta(r))} — ${esc((r.ti || "").slice(0, 80))}</li>`).join("")}</ul>`;
      vacio.classList.remove("oculto");
      vacio.querySelectorAll("li").forEach(li => li.onclick = () => { estado.semilla = li.dataset.id; mostrar(); guardarEnURL(); });
      return;
    }
    vacio.classList.add("oculto");
    dibujar();
    dibujarPanel();
    if (nodos.length === 1) {
      vacio.innerHTML = `<p>${t("g_sin_vecinos")}</p>`;
      vacio.classList.remove("oculto");
    }
    if (estado.ficha) marcarEnLista(estado.ficha);
  }

  return { mostrar, similitud: (x, y) => { preparar(); return similitud(x, y); } };
})();
