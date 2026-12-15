# Bibliografía PGIS y Mapeo Participativo — buscador

Buscador público de la bibliografía *pgis for lsk: PGIS and Participatory Mapping/Cartography in
Understanding and Use of (Rural) Space, Utilising Local People’s Local Spatial Knowledge*, compilada por
**Michael K. McCall** (CIGA-UNAM). Publicado con autorización del autor.

*Public search interface for Michael K. McCall’s PGIS & participatory mapping bibliography (~2000 references),
with a similarity graph and a world map. Interface in Spanish and English.*

## Qué hay aquí

| Archivo | Para qué |
|---|---|
| `bibliografia_pgis_2026_reescrita.docx` | **La fuente de todo.** Una referencia por bloque, un campo por línea. |
| `construir_datos.py` | Convierte el docx en `docs/datos.js`, que es lo que lee la página. |
| `sinonimos.json` | Une variantes de palabras clave (`P-mapping`, `Pmapping` → `participatory mapping`). Editable. |
| `docs/` | La página: `index.html`, `app.js` (búsqueda, filtros, ficha), `grafo.js`, `mapa.js`, `i18n.js` (textos ES/EN), `estilo.css`, `paises.js` (contornos de países) y `datos.js` (generado). |
| `.github/workflows/pages.yml` | Publica la página en GitHub Pages cada vez que cambia algo. |

## Cómo actualizar la bibliografía

**Desde la web de GitHub (sin instalar nada):**
1. Edita el docx en Word o LibreOffice respetando el formato (abajo).
2. En GitHub: *Add file → Upload files*, sube el docx con el **mismo nombre** y confirma (*Commit changes*).
3. En unos 2 minutos la página se actualiza sola (pestaña *Actions* para ver el progreso).

**En tu computadora:**
```bash
python3 construir_datos.py          # regenera docs/datos.js y avisa si hay errores de formato
```
Luego abre `docs/index.html` con doble clic: funciona sin internet. Sube también `docs/datos.js` al repositorio
para que cualquier copia del repositorio abra directamente.

## Formato de cada referencia en el docx

```
@R0001
AU: Apellido, Nombre | Apellido, Nombre
AÑO: 1998
TI: Título
PUB: Revista 33: 27-34
TIPO: articulo
URL: http://...
KW: concepto; concepto; (concepto secundario)
GEO: País > Región; País
AB: Resumen
```
- Una línea por campo, una línea en blanco entre referencias, cada referencia empieza con `@R` + número.
- Campos posibles: `AU ROL ED AÑO AÑO_SUFIJO TI PUB TIPO URL DOI ISBN ISSN KW GEO AB CONT VER FUENTE MKM NOTA REVISAR`.
- `TIPO`: `articulo | capitulo | libro | informe | tesis | ponencia | video | web`.
- Para una referencia nueva usa el siguiente número libre (p. ej. `@R2017`).
- `construir_datos.py` avisa de etiquetas mal escritas, años inválidos o tipos desconocidos.
- `REVISAR:` guarda dudas pendientes; no se muestra en la página.

## Cómo se busca

En la caja de búsqueda: palabras sueltas buscan en todo; `campo:valor` busca en un campo;
comillas para frases; `-` para excluir. Ejemplos: `autor:chambers`, `pais:"Kenya"`, `año:2000-2010`,
`kw:p3dm`, `tipo:tesis -video`. Los filtros de la izquierda escriben estas condiciones por ti.

## Cómo se calcula el grafo de similitud

Cada referencia se describe con tres conjuntos: **conceptos** (palabras clave unificadas con
`sinonimos.json`; las que van entre paréntesis valen la mitad), **autores** y **lugares** (`GEO`).
Cada rasgo pesa `ln(N / nº de referencias que lo tienen)`: lo raro une más que lo común.
Para cada conjunto se calcula el coseno (0–1) y se promedian con los pesos de los deslizadores
(por defecto conceptos 1, autores 1, lugares 0.3). El grafo muestra las 30 referencias más parecidas a la
semilla; cada nodo conserva sus 5 conexiones más fuertes por encima del umbral.

## Créditos
Datos: McCall, Michael K. (2026). Mapa: Natural Earth (dominio público). Librerías: Cytoscape.js (MIT), Leaflet (BSD-2).
