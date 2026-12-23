// Lógica principal: búsqueda, filtros, lista, ficha, exportación y estado en la URL.
// Los datos vienen de datos.js (window.BIB), generado por construir_datos.py.

const REFS = BIB.refs;
const POR_ID = {};

const estado = {
  q: "",            // texto de búsqueda: es la única fuente de verdad de los filtros
  vista: "lista",   // lista | grafo | mapa
  ficha: null,      // id de la referencia mostrada en la ficha
  semilla: null,    // id de la semilla del grafo
  orden: "rel",
  limite: 100,      // cuántos resultados se dibujan en la lista
  abiertos: {},     // filtros con "Ver más" abierto
};
let resultados = [];

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

function fold(s) {
  return (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Las comillas delimitan el valor en la búsqueda: si trae comillas dentro, se usa su fragmento más largo.
function sinComillas(s) { return String(s).split('"').sort((a, b) => b.length - a.length)[0].trim(); }

// Igual que clave_autor() en construir_datos.py: "Chambers, Robert" y "Chambers, R." -> "chambers r"
function claveAutor(nombre) {
  const coma = nombre.indexOf(",");
  if (coma < 0) return fold(nombre);
  return (fold(nombre.slice(0, coma)) + " " + fold(nombre.slice(coma + 1)).slice(0, 1)).trim();
}

const AUTORES = new Map();     // clave de autor o editor -> nombre que se muestra
const CONCEPTOS = new Set();   // conceptos y palabras clave que existen

function $(sel) { return document.querySelector(sel); }

function etiquetaTipo(tipo) { return t("tipo_" + (tipo || "")); }

function anioTexto(r) { return r.an ? r.an + (r.suf || "") : t("sin_anio"); }

// "Chambers, Robert | Abbot, Jo | Dunn, C." -> "Chambers, Abbot, Dunn"  (máx. 3 + et al.)
function autoresCortos(r) {
  const ap = r.au.map(a => a.split(",")[0]);
  return ap.length > 3 ? ap.slice(0, 3).join(", ") + " et al." : ap.join(", ");
}

// Etiqueta corta para el grafo: "Chambers 2006"
function etiquetaCorta(r) {
  const ap = r.au.length ? r.au[0].split(",")[0] : (r.ti || r.id).slice(0, 18);
  return ap.slice(0, 22) + " " + (r.an || "");
}

function prepararDatos() {
  for (const a of BIB.autores) AUTORES.set(claveAutor(a), a);
  for (const r of REFS) {
    POR_ID[r.id] = r;
    const conceptos = r.c.map(([i]) => BIB.conceptos[i]);
    const autores = r.a.map(i => BIB.autores[i]);
    r._ti = fold(r.ti);
    r._au = fold([...r.au, ...(r.ed || []), ...autores].join(" | "));
    r._kw = fold([...r.kw, ...conceptos].join(" ; "));
    r._autores = new Set([...r.au, ...(r.ed || [])].map(a => {
      const k = claveAutor(a);
      if (!AUTORES.has(k)) AUTORES.set(k, a);
      return k;
    }));
    r._conceptos = new Set([...r.kw.map(k => k.replace(/^\(|\)$/g, "")), ...conceptos].map(k => fold(sinComillas(k))));
    r._conceptos.forEach(k => CONCEPTOS.add(k));
    r._geo = r.geo.map(g => g.split(">").map(fold));
    r._paises = [...new Set(r.geo.map(g => g.split(">")[0].trim()))];
    r._todo = fold([r.id, r.ti, r.au.join(" "), (r.ed || []).join(" "), r.kw.join(" "), conceptos.join(" "),
      r.geo.join(" "), r.pub, r.ab, r.cont, r.ver, r.fuente, (r.nota || []).join(" "), r.doi, r.isbn]
      .filter(Boolean).join(" "));
  }
}

// ---------------------------------------------------------------------------
// Búsqueda "tipo SQL": palabras sueltas + campo:valor + "frases" + -exclusiones
// ---------------------------------------------------------------------------

const CAMPOS = {
  autor: "au", author: "au", au: "au",
  titulo: "ti", "título": "ti", title: "ti", ti: "ti",
  kw: "kw", concepto: "kw", concept: "kw", keyword: "kw",
  pais: "geo", "país": "geo", country: "geo", geo: "geo", lugar: "geo", place: "geo",
  "año": "an", anio: "an", ano: "an", year: "an",
  tipo: "tipo", type: "tipo",
  id: "id",
};

function parsear(q) {
  const tokens = [];
  const re = /(-?)(?:([^\s:"]+):)?(?:"([^"]*)"?|(\S+))/g;
  let m;
  while ((m = re.exec(q))) {
    if (!m[0].trim()) { re.lastIndex++; continue; }
    let campo = m[2] ? (CAMPOS[m[2].toLowerCase()] || CAMPOS[fold(m[2])]) : null;
    let valor = m[3] ?? m[4] ?? "";
    const exacto = m[3] !== undefined;
    if (m[2] && !campo) { valor = m[2] + ":" + valor; }     // p. ej. una URL: se busca tal cual
    if (!valor) continue;
    tokens.push({ neg: m[1] === "-", campo, valor, exacto, texto: m[0] });
  }
  return tokens;
}

function coincideAnio(an, valor) {
  if (!an) return false;
  const m = valor.match(/^(\d{4})?\s*(-)?\s*(\d{4})?$/);
  if (!m) return false;
  const desde = m[1] ? +m[1] : -Infinity;
  const hasta = m[3] ? +m[3] : (m[2] ? Infinity : desde);
  return an >= desde && an <= hasta;
}

function cumple(r, tk) {
  const v = fold(tk.valor);
  switch (tk.campo) {
    // Con comillas (así escriben los filtros): autor o concepto exacto, si existe; si no, se busca la frase.
    case "au": {
      const k = claveAutor(tk.valor);
      return tk.exacto && AUTORES.has(k) ? r._autores.has(k) : r._au.includes(v);
    }
    case "ti": return r._ti.includes(v);
    case "kw": return tk.exacto && CONCEPTOS.has(v) ? r._conceptos.has(v) : r._kw.includes(v);
    case "id": return fold(r.id) === v;
    case "an": return coincideAnio(r.an, tk.valor);
    case "tipo":
      return [r.tipo || "", fold(TEXTOS.es["tipo_" + r.tipo]), fold(TEXTOS.en["tipo_" + r.tipo])]
        .some(x => x && x.startsWith(v));
    case "geo":   // con comillas: lugar exacto; sin comillas: lugares que empiezan así
      return r._geo.some(partes => partes.some(p => tk.exacto ? p === v : p.startsWith(v)));
    default:
      return r._todo.includes(v);
  }
}

function puntaje(r, tokens) {
  let s = 0;
  for (const tk of tokens) {
    if (tk.neg || tk.campo) continue;
    const v = fold(tk.valor);
    s += r._ti.includes(v) ? 3 : r._au.includes(v) ? 2 : r._kw.includes(v) ? 2 : 1;
  }
  return s;
}

function buscar() {
  const tokens = parsear(estado.q);
  resultados = REFS.filter(r => tokens.every(tk => cumple(r, tk) !== tk.neg));
  const libres = tokens.some(tk => !tk.campo && !tk.neg);
  const porAutor = (a, b) => fold(a.au[0] || a.ti).localeCompare(fold(b.au[0] || b.ti));
  if (estado.orden === "anio_d") resultados.sort((a, b) => (b.an || 0) - (a.an || 0));
  else if (estado.orden === "anio_a") resultados.sort((a, b) => (a.an || 9999) - (b.an || 9999));
  else if (estado.orden === "autor") resultados.sort(porAutor);
  else if (libres) {
    const p = new Map(resultados.map(r => [r, puntaje(r, tokens)]));
    resultados.sort((a, b) => p.get(b) - p.get(a) || (b.an || 0) - (a.an || 0));
  }
  return tokens;
}

// Agrega o quita una condición de la búsqueda (lo usan filtros, ficha y mapa)
function alternarCondicion(texto) {
  const tokens = parsear(estado.q);
  const existe = tokens.find(tk => tk.texto === texto);
  estado.q = existe ? tokens.filter(tk => tk !== existe).map(tk => tk.texto).join(" ")
                    : (estado.q.trim() + " " + texto).trim();
  $("#busqueda").value = estado.q;
  estado.limite = 100;
  redibujarTodo();
}

function condicion(campo, valor) {
  const nombre = { au: IDIOMA === "es" ? "autor" : "author", kw: "kw", geo: IDIOMA === "es" ? "pais" : "country",
                   an: IDIOMA === "es" ? "año" : "year", tipo: IDIOMA === "es" ? "tipo" : "type" }[campo];
  valor = sinComillas(valor);
  return /\s/.test(valor) || campo === "geo" || campo === "au" || campo === "kw"
    ? `${nombre}:"${valor}"` : `${nombre}:${valor}`;
}

// ---------------------------------------------------------------------------
// Dibujo: chips, contador, filtros, lista
// ---------------------------------------------------------------------------

function dibujarChips(tokens) {
  const nombres = { au: t("f_autor"), ti: IDIOMA === "es" ? "Título" : "Title", kw: t("campo_kw"),
                    geo: t("f_pais"), an: t("campo_an"), tipo: t("campo_tipo"), id: "ID" };
  $("#chips").innerHTML = tokens.map((tk, i) =>
    `<span class="chip ${tk.neg ? "neg" : ""}">${tk.neg ? "NO " : ""}${tk.campo ? esc(nombres[tk.campo]) + ": " : ""}` +
    `${esc(tk.valor)}<button data-quitar="${i}" title="×">×</button></span>`).join("") +
    (tokens.length ? `<button class="enlace" id="limpiar">${t("limpiar")}</button>` : "");
  $("#chips").querySelectorAll("[data-quitar]").forEach(b => b.onclick = () => alternarCondicion(tokens[+b.dataset.quitar].texto));
  if (tokens.length) $("#limpiar").onclick = () => { estado.q = ""; $("#busqueda").value = ""; redibujarTodo(); };
  $("#contador").textContent = resultados.length === 1 ? t("n_refs_1") : t("n_refs", { n: resultados.length.toLocaleString() });
}

function contar(claves) {
  const c = new Map();
  for (const k of claves) c.set(k, (c.get(k) || 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
}

function bloqueFiltro(id, titulo, pares, aCondicion, etiqueta = x => x) {
  const activos = new Set(parsear(estado.q).map(tk => tk.texto));
  const max = estado.abiertos[id] ? 60 : 8;
  const filas = pares.slice(0, max).map(([valor, n]) => {
    const cond = aCondicion(valor);
    return `<li class="${activos.has(cond) ? "activo" : ""}" data-cond="${esc(cond)}">
      <span>${esc(etiqueta(valor))}</span><span class="n">${n}</span></li>`;
  }).join("");
  const boton = pares.length > 8
    ? `<button class="enlace" data-abrir="${id}">${estado.abiertos[id] ? t("menos") : t("mas")}</button>` : "";
  return pares.length ? `<div class="filtro"><h3>${titulo}</h3><ul>${filas}</ul>${boton}</div>` : "";
}

function dibujarFiltros() {
  const decadas = contar(resultados.filter(r => r.an).map(r => Math.floor(r.an / 10) * 10))
    .sort((a, b) => b[0] - a[0]);
  const html =
    bloqueFiltro("anio", t("f_anio"), decadas, d => condicion("an", `${d}-${d + 9}`), d => `${d}s`) +
    bloqueFiltro("tipo", t("f_tipo"), contar(resultados.map(r => r.tipo).filter(Boolean)), v => condicion("tipo", v), etiquetaTipo) +
    bloqueFiltro("pais", t("f_pais"), contar(resultados.flatMap(r => r._paises)), v => condicion("geo", v)) +
    bloqueFiltro("concepto", t("f_concepto"), contar(resultados.flatMap(r => r.c.map(([i]) => BIB.conceptos[i]))), v => condicion("kw", v)) +
    bloqueFiltro("autor", t("f_autor"), contar(resultados.flatMap(r => [...r._autores])).filter(([, n]) => n > 1),
      k => condicion("au", AUTORES.get(k)), k => AUTORES.get(k));
  const izq = $("#izquierda");
  izq.innerHTML = html;
  izq.querySelectorAll("li[data-cond]").forEach(li => li.onclick = () => alternarCondicion(li.dataset.cond));
  izq.querySelectorAll("[data-abrir]").forEach(b => b.onclick = () => {
    estado.abiertos[b.dataset.abrir] = !estado.abiertos[b.dataset.abrir];
    dibujarFiltros();
  });
}

function tarjeta(r) {
  return `<article class="tarjeta ${estado.ficha === r.id ? "elegida" : ""}" data-id="${r.id}">
    <div class="t-titulo">${esc(r.ti || "—")}</div>
    <div class="t-autores">${esc(autoresCortos(r))}${r.rol ? " " + t("rol_editor") : ""}</div>
    <div class="t-meta"><span class="anio">${anioTexto(r)}</span>
      ${r.tipo ? `<span class="tipo tipo-${r.tipo}">${esc(etiquetaTipo(r.tipo))}</span>` : ""}
      <span class="pub">${esc((r.pub || "").slice(0, 110))}</span></div>
  </article>`;
}

function dibujarLista() {
  const barra = `<div class="herramientas">
      <label>${t("orden")} <select id="orden">
        ${["rel", "anio_d", "anio_a", "autor"].map(o => `<option value="${o}" ${estado.orden === o ? "selected" : ""}>${t("orden_" + o)}</option>`).join("")}
      </select></label>
      <span>${t("exportar")}: <button class="enlace" id="exp-ris">${t("exportar_ris")}</button> ·
      <button class="enlace" id="exp-csv">${t("exportar_csv")}</button></span>
    </div>`;
  const cuerpo = resultados.length
    ? resultados.slice(0, estado.limite).map(tarjeta).join("") +
      (resultados.length > estado.limite ? `<button class="mas-resultados" id="mas">${t("mostrar_mas")}</button>` : "")
    : `<p class="vacio">${t("sin_resultados")}</p>`;
  const cont = $("#vista-lista");
  cont.innerHTML = barra + cuerpo;
  $("#orden").onchange = e => { estado.orden = e.target.value; redibujarTodo(); };
  $("#exp-ris").onclick = () => descargar("bibliografia.ris", aRIS(resultados), "application/x-research-info-systems");
  $("#exp-csv").onclick = () => descargar("bibliografia.csv", aCSV(resultados), "text/csv");
  if ($("#mas")) $("#mas").onclick = () => { estado.limite += 200; dibujarLista(); };
  cont.querySelectorAll(".tarjeta").forEach(el => el.onclick = () => mostrarFicha(el.dataset.id));
}

// ---------------------------------------------------------------------------
// Ficha
// ---------------------------------------------------------------------------

function mostrarFicha(id) {
  estado.ficha = id;
  const r = POR_ID[id];
  const f = $("#ficha");
  if (!r) { f.innerHTML = `<p class="vacio">${t("ficha_vacia")}</p>`; f.classList.remove("abierta"); return; }
  const enlaceQ = (campo, v, texto) => `<a href="#" data-cond="${esc(condicion(campo, v))}">${esc(texto ?? v)}</a>`;
  const fila = (clave, html) => html ? `<dt>${t(clave)}</dt><dd>${html}</dd>` : "";
  const lista = v => Array.isArray(v) ? v : (v ? [v] : []);
  f.innerHTML = `
    <button class="cerrar" id="cerrar-ficha" title="${t("cerrar")}">×</button>
    <h2>${esc(r.ti || "—")}</h2>
    ${r.mkm ? `<p class="mkm">★ ${t("mkm")}</p>` : ""}
    <button class="boton" id="ficha-grafo">${t("ver_grafo")}</button>
    <dl>
      ${fila("campo_au", r.au.map(a => enlaceQ("au", a)).join("; ") + (r.rol ? " " + t("rol_editor") : ""))}
      ${fila("campo_ed", (r.ed || []).map(a => enlaceQ("au", a)).join("; "))}
      ${fila("campo_an", esc(anioTexto(r)))}
      ${fila("campo_tipo", r.tipo ? enlaceQ("tipo", r.tipo, etiquetaTipo(r.tipo)) : "")}
      ${fila("campo_pub", esc(r.pub))}
      ${fila("campo_doi", r.doi ? `<a href="https://doi.org/${esc(r.doi)}" target="_blank" rel="noopener">${esc(r.doi)}</a>` : "")}
      ${fila("campo_url", lista(r.url).map(u => `<a href="${esc(/^(https?|mailto):/.test(u) ? u : "http://" + u)}" target="_blank" rel="noopener">${esc(u)}</a>`).join("<br>"))}
      ${fila("campo_isbn", esc(r.isbn))}
      ${fila("campo_issn", esc(r.issn))}
      ${fila("campo_kw", r.kw.map(k => `<span class="etq">${enlaceQ("kw", k.replace(/^\(|\)$/g, ""), k)}</span>`).join(" "))}
      ${fila("campo_geo", r.geo.map(g => `<span class="etq lugar">${enlaceQ("geo", g.split(">").pop().trim(), g)}</span>`).join(" "))}
      ${fila("campo_ab", esc(r.ab))}
      ${fila("campo_cont", esc(r.cont))}
      ${fila("campo_ver", esc(r.ver))}
      ${fila("campo_fuente", esc(r.fuente))}
      ${fila("campo_nota", lista(r.nota).map(esc).join("<br>"))}
      ${fila("campo_id", r.id)}
    </dl>`;
  f.classList.add("abierta");
  f.scrollTop = 0;
  $("#cerrar-ficha").onclick = () => { estado.ficha = null; mostrarFicha(null); guardarEnURL(); };
  $("#ficha-grafo").onclick = () => { estado.semilla = r.id; cambiarVista("grafo"); };
  f.querySelectorAll("a[data-cond]").forEach(a => a.onclick = e => {
    e.preventDefault();
    if (estado.vista !== "lista") estado.vista = "lista";
    alternarCondicion(a.dataset.cond);
  });
  document.querySelectorAll(".tarjeta.elegida").forEach(el => el.classList.remove("elegida"));
  const tj = document.querySelector(`.tarjeta[data-id="${id}"]`);
  if (tj) tj.classList.add("elegida");
  guardarEnURL();
}

// ---------------------------------------------------------------------------
// Exportar
// ---------------------------------------------------------------------------

const TIPO_RIS = { articulo: "JOUR", capitulo: "CHAP", libro: "BOOK", informe: "RPRT", tesis: "THES",
                   ponencia: "CONF", video: "VIDEO", web: "ELEC" };

function aRIS(lista) {
  const L = [];
  for (const r of lista) {
    const linea = (tag, v) => { if (v) L.push(`${tag}  - ${v}`); };
    linea("TY", TIPO_RIS[r.tipo] || "GEN");
    linea("ID", r.id);
    r.au.forEach(a => linea(r.rol ? "A2" : "AU", a));
    (r.ed || []).forEach(a => linea("A2", a));
    linea("PY", r.an);
    linea("TI", r.ti);
    linea(["libro", "informe", "tesis"].includes(r.tipo) ? "PB" : "T2", r.pub);
    linea("DO", r.doi);
    [].concat(r.url || []).forEach(u => linea("UR", u));
    linea("SN", r.isbn || r.issn);
    r.kw.forEach(k => linea("KW", k));
    linea("AB", r.ab);
    linea("N1", [r.geo.length ? "GEO: " + r.geo.join("; ") : "", ...[].concat(r.nota || [])].filter(Boolean).join(" | "));
    L.push("ER  - ", "");
  }
  return L.join("\r\n");
}

function aCSV(lista) {
  const c = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = [["id", "autores", "año", "título", "publicación", "tipo", "doi", "url", "palabras_clave", "lugares"]];
  for (const r of lista)
    filas.push([r.id, r.au.join("; "), r.an, r.ti, r.pub, r.tipo, r.doi, [].concat(r.url || []).join(" "), r.kw.join("; "), r.geo.join("; ")]);
  return "﻿" + filas.map(f => f.map(c).join(",")).join("\r\n");
}

function descargar(nombre, texto, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo + ";charset=utf-8" }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------------------
// Vistas, URL y arranque
// ---------------------------------------------------------------------------

function cambiarVista(v) {
  estado.vista = v;
  redibujarTodo();
}

function redibujarTodo() {
  const tokens = buscar();
  dibujarChips(tokens);
  document.querySelectorAll(".pestanas button").forEach(b => b.classList.toggle("activa", b.dataset.vista === estado.vista));
  document.querySelectorAll(".vista").forEach(el => el.classList.toggle("activa", el.id === "vista-" + estado.vista));
  if (estado.vista === "lista") { dibujarFiltros(); dibujarLista(); }
  if (estado.vista === "grafo") Grafo.mostrar();
  if (estado.vista === "mapa") Mapa.mostrar();
  mostrarFicha(estado.ficha);
  guardarEnURL();
}

function guardarEnURL() {
  const p = new URLSearchParams();
  if (estado.vista !== "lista") p.set("v", estado.vista);
  if (estado.q) p.set("q", estado.q);
  if (estado.ficha) p.set("id", estado.ficha);
  if (estado.semilla) p.set("s", estado.semilla);
  try { history.replaceState(null, "", location.pathname + location.search + "#" + p.toString()); }
  catch (e) { /* algunos navegadores lo impiden en archivos locales; no es grave */ }
}

function leerURL() {
  const p = new URLSearchParams(location.hash.slice(1));
  estado.vista = ["lista", "grafo", "mapa"].includes(p.get("v")) ? p.get("v") : "lista";
  estado.q = p.get("q") || "";
  estado.ficha = POR_ID[p.get("id")] ? p.get("id") : null;
  estado.semilla = POR_ID[p.get("s")] ? p.get("s") : null;
}

function iniciar() {
  prepararDatos();
  leerURL();
  aplicarIdioma();
  const caja = $("#busqueda");
  caja.value = estado.q;
  let espera;
  caja.addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(() => { estado.q = caja.value; estado.limite = 100; redibujarTodo(); }, 180);
  });
  $("#boton-ayuda").onclick = () => $("#ayuda").classList.toggle("oculto");
  document.querySelectorAll(".pestanas button").forEach(b => b.onclick = () => cambiarVista(b.dataset.vista));
  redibujarTodo();
}
