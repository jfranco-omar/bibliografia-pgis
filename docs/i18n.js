// Textos de la interfaz en español e inglés.
// Para agregar un texto: añade la misma clave en "es" y en "en", y úsala con t("clave")
// o en el HTML con data-i18n="clave" (texto) / data-i18n-ph="clave" (placeholder).

const TEXTOS = {
  es: {
    titulo: "Bibliografía PGIS y Mapeo Participativo",
    subtitulo: "Conocimiento espacial local en el espacio rural · Compilada por Michael K. McCall (CIGA-UNAM)",
    buscar_ph: "Buscar…  ej.  autor:chambers  pais:kenya  año:2010-  -video",
    vista_lista: "Lista", vista_grafo: "Grafo", vista_mapa: "Mapa",
    n_refs: "{n} referencias", n_refs_1: "1 referencia",
    limpiar: "Limpiar", ayuda: "Ayuda de búsqueda",
    ayuda_texto: "Escribe palabras para buscar en todo el texto. Para buscar en un campo usa campo:valor. " +
      "Usa comillas para frases y un guion para excluir. Todas las condiciones se combinan con Y.",
    ayuda_ejemplos: "autor:chambers · titulo:\"land claims\" · kw:p3dm · pais:mexico · año:2000-2010 · tipo:tesis · -video",
    f_anio: "Década", f_tipo: "Tipo", f_pais: "País / región", f_concepto: "Concepto", f_autor: "Autor",
    mas: "Ver más", menos: "Ver menos", mostrar_mas: "Mostrar más resultados",
    exportar: "Exportar", exportar_ris: "RIS (Zotero)", exportar_csv: "CSV (Excel)",
    orden: "Orden", orden_rel: "Relevancia", orden_anio_d: "Más recientes", orden_anio_a: "Más antiguas", orden_autor: "Autor",
    sin_resultados: "No hay referencias con esas condiciones.",
    ficha_vacia: "Elige una referencia para ver su ficha.",
    ver_grafo: "Ver grafo de similitud", cerrar: "Cerrar",
    campo_au: "Autores", campo_ed: "Editores", campo_rol: "Rol", campo_an: "Año", campo_pub: "Publicación",
    campo_tipo: "Tipo", campo_url: "Enlaces", campo_doi: "DOI", campo_isbn: "ISBN", campo_issn: "ISSN",
    campo_kw: "Palabras clave", campo_geo: "Lugares", campo_ab: "Resumen", campo_cont: "Contenido",
    campo_ver: "Véase", campo_fuente: "Fuente", campo_nota: "Notas", campo_id: "Identificador",
    rol_editor: "(eds.)", mkm: "Destacada por el compilador",
    tipo_articulo: "Artículo", tipo_capitulo: "Capítulo", tipo_libro: "Libro", tipo_informe: "Informe",
    tipo_tesis: "Tesis", tipo_ponencia: "Ponencia", tipo_video: "Video", tipo_web: "Web", tipo_: "Sin tipo",
    sin_anio: "s.f.",
    // Grafo
    g_semilla: "Referencia semilla", g_sin_semilla: "Elige una referencia (en la lista o la ficha) y pulsa «Ver grafo de similitud».",
    g_pesos: "Pesos de la similitud", g_conceptos: "Conceptos compartidos", g_autores: "Autores compartidos",
    g_lugares: "Lugares compartidos", g_nodos: "Número de referencias", g_umbral: "Similitud mínima para unir",
    g_lista: "Referencias del grafo", g_comparten: "Comparten", g_similitud: "similitud",
    g_sin_vecinos: "Esta referencia no comparte conceptos, autores ni lugares con otras.",
    g_como: "¿Cómo se calcula?",
    g_como_texto: "Cada referencia se describe por sus conceptos (palabras clave), autores y lugares. " +
      "Lo poco común pesa más: compartir un concepto raro une más que compartir «PGIS», que aparece en cientos. " +
      "Para cada tipo se calcula una similitud de 0 a 1 (coseno) y se combinan con los pesos de arriba. " +
      "Color: año (más oscuro = más reciente). Tamaño: número de conexiones. Doble clic en un nodo para usarlo como semilla.",
    g_leyenda_anio: "Año",
    // Mapa
    m_leyenda: "Referencias por país (según la búsqueda actual)",
    m_regiones: "Regiones y lugares sin contorno en el mapa",
    m_clic: "Haz clic en un país para filtrar la lista.",
    pie: "Datos: McCall, Michael K. (2026). pgis for lsk: PGIS and Participatory Mapping/Cartography in Understanding and Use of (Rural) Space, Utilising Local People’s Local Spatial Knowledge: A Bibliography. Morelia: UNAM, CIGA. Publicado con autorización del autor.",
  },
  en: {
    titulo: "PGIS & Participatory Mapping Bibliography",
    subtitulo: "Local spatial knowledge in rural space · Compiled by Michael K. McCall (CIGA-UNAM)",
    buscar_ph: "Search…  e.g.  author:chambers  country:kenya  year:2010-  -video",
    vista_lista: "List", vista_grafo: "Graph", vista_mapa: "Map",
    n_refs: "{n} references", n_refs_1: "1 reference",
    limpiar: "Clear", ayuda: "Search help",
    ayuda_texto: "Type words to search all the text. To search a field use field:value. " +
      "Use quotes for phrases and a minus sign to exclude. All conditions are combined with AND.",
    ayuda_ejemplos: "author:chambers · title:\"land claims\" · kw:p3dm · country:mexico · year:2000-2010 · type:thesis · -video",
    f_anio: "Decade", f_tipo: "Type", f_pais: "Country / region", f_concepto: "Concept", f_autor: "Author",
    mas: "Show more", menos: "Show less", mostrar_mas: "Show more results",
    exportar: "Export", exportar_ris: "RIS (Zotero)", exportar_csv: "CSV (Excel)",
    orden: "Sort", orden_rel: "Relevance", orden_anio_d: "Newest", orden_anio_a: "Oldest", orden_autor: "Author",
    sin_resultados: "No references match those conditions.",
    ficha_vacia: "Choose a reference to see its details.",
    ver_grafo: "Show similarity graph", cerrar: "Close",
    campo_au: "Authors", campo_ed: "Editors", campo_rol: "Role", campo_an: "Year", campo_pub: "Published in",
    campo_tipo: "Type", campo_url: "Links", campo_doi: "DOI", campo_isbn: "ISBN", campo_issn: "ISSN",
    campo_kw: "Keywords", campo_geo: "Places", campo_ab: "Abstract", campo_cont: "Contents",
    campo_ver: "See also", campo_fuente: "Source", campo_nota: "Notes", campo_id: "Identifier",
    rol_editor: "(eds.)", mkm: "Highlighted by the compiler",
    tipo_articulo: "Article", tipo_capitulo: "Chapter", tipo_libro: "Book", tipo_informe: "Report",
    tipo_tesis: "Thesis", tipo_ponencia: "Conference paper", tipo_video: "Video", tipo_web: "Web", tipo_: "No type",
    sin_anio: "n.d.",
    g_semilla: "Seed reference", g_sin_semilla: "Choose a reference (in the list or details) and press “Show similarity graph”.",
    g_pesos: "Similarity weights", g_conceptos: "Shared concepts", g_autores: "Shared authors",
    g_lugares: "Shared places", g_nodos: "Number of references", g_umbral: "Minimum similarity to link",
    g_lista: "References in the graph", g_comparten: "Shared", g_similitud: "similarity",
    g_sin_vecinos: "This reference shares no concepts, authors or places with others.",
    g_como: "How is it computed?",
    g_como_texto: "Each reference is described by its concepts (keywords), authors and places. " +
      "Rare things weigh more: sharing an uncommon concept links more than sharing “PGIS”, which appears in hundreds. " +
      "A 0–1 similarity (cosine) is computed for each kind and combined with the weights above. " +
      "Colour: year (darker = newer). Size: number of links. Double-click a node to make it the seed.",
    g_leyenda_anio: "Year",
    m_leyenda: "References per country (current search)",
    m_regiones: "Regions and places without an outline on the map",
    m_clic: "Click a country to filter the list.",
    pie: "Data: McCall, Michael K. (2026). pgis for lsk: PGIS and Participatory Mapping/Cartography in Understanding and Use of (Rural) Space, Utilising Local People’s Local Spatial Knowledge: A Bibliography. Morelia: UNAM, CIGA. Published with the author’s permission.",
  },
};

let IDIOMA = localStorage.getItem("idioma") || ((navigator.language || "es").startsWith("es") ? "es" : "en");

// t("n_refs", {n: 5}) -> "5 referencias"
function t(clave, vars) {
  let s = (TEXTOS[IDIOMA] && TEXTOS[IDIOMA][clave]) ?? TEXTOS.es[clave] ?? clave;
  for (const k in vars || {}) s = s.replace("{" + k + "}", vars[k]);
  return s;
}

function aplicarIdioma() {
  document.documentElement.lang = IDIOMA;
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  document.getElementById("boton-idioma").textContent = IDIOMA === "es" ? "EN" : "ES";
  document.title = t("titulo");
}

function cambiarIdioma() {
  IDIOMA = IDIOMA === "es" ? "en" : "es";
  localStorage.setItem("idioma", IDIOMA);
  aplicarIdioma();
  if (window.redibujarTodo) redibujarTodo();
}
