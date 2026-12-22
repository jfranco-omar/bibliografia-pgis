#!/usr/bin/env python3
"""
Convierte la bibliografía reescrita (docx con etiquetas por línea) en docs/datos.js,
que es lo que lee la página web.

Uso:
    python3 construir_datos.py                       # usa bibliografia_pgis_2026_reescrita.docx
    python3 construir_datos.py otro_archivo.docx

Formato esperado en el docx (un párrafo por línea):
    @R0001
    AU: Apellido, Nombre | Apellido, Nombre
    AÑO: 1998
    TI: Título
    KW: concepto; concepto
    GEO: País > Región; País
    ...
    (línea en blanco entre referencias)
"""
import json
import math
import re
import sys
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree as ET

RAIZ = Path(__file__).resolve().parent
DOCX = RAIZ / "bibliografia_pgis_2026_reescrita.docx"
SINONIMOS = RAIZ / "sinonimos.json"
PAISES_JS = RAIZ / "docs" / "paises.js"
SALIDA = RAIZ / "docs" / "datos.js"

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"

ETIQUETAS = ["AU", "ROL", "ED", "AÑO", "AÑO_SUFIJO", "TI", "PUB", "TIPO", "URL", "DOI", "ISBN", "ISSN",
             "KW", "GEO", "AB", "CONT", "VER", "FUENTE", "MKM", "NOTA", "REVISAR"]
REPETIBLES = {"URL", "NOTA", "REVISAR"}          # pueden aparecer en varias líneas
TIPOS = {"articulo", "capitulo", "libro", "informe", "tesis", "ponencia", "video", "web"}

# Variantes de nombre de país que aparecen en GEO -> nombre canónico que se muestra.
ALIAS_PAIS = {
    "Brasil": "Brazil", "Cameroun": "Cameroon", "Surinam": "Suriname", "Burma": "Myanmar",
    "NZ": "New Zealand", "Western Samoa": "Samoa", "St. Vincent": "Saint Vincent & Grenadines",
    "Congo-Brazzaville": "Congo", "Trinidad": "Trinidad & Tobago",
}
# Nombre canónico -> nombre del país en el mapa (Natural Earth), cuando no coinciden.
PAIS_EN_MAPA = {
    "USA": "United States of America", "UK": "United Kingdom", "Congo DRC": "Dem. Rep. Congo",
    "Trinidad & Tobago": "Trinidad and Tobago", "Bosnia & Herzegovina": "Bosnia and Herz.",
    "Falklands/Malvinas": "Falkland Is.",
}


def fold(s):
    """Minúsculas y sin acentos, para comparar."""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", s).strip().lower()


# ---------------------------------------------------------------------------
# 1. Leer el docx
# ---------------------------------------------------------------------------

def leer_parrafos(ruta):
    raiz = ET.fromstring(zipfile.ZipFile(ruta).read("word/document.xml"))
    for p in raiz.iter(W + "p"):
        partes = []
        for el in p.iter():
            if el.tag == W + "t" and el.text:
                partes.append(el.text)
            elif el.tag in (W + "br", W + "tab"):
                partes.append(" ")
        yield "".join(partes).strip()


def leer_referencias(ruta):
    refs, actual, errores = [], None, []
    for linea in leer_parrafos(ruta):
        if re.fullmatch(r"@R\d{4}\w?", linea):
            actual = {"id": linea[1:]}
            refs.append(actual)
            continue
        if actual is None or not linea:
            continue                      # preámbulo o línea en blanco
        etiqueta, sep, valor = linea.partition(":")
        etiqueta, valor = etiqueta.strip(), valor.strip()
        if not sep or etiqueta not in ETIQUETAS:
            errores.append(f"{actual['id']}: línea sin etiqueta válida: {linea[:80]}")
            continue
        if etiqueta in REPETIBLES:
            actual.setdefault(etiqueta, []).append(valor)
        elif etiqueta in actual:
            errores.append(f"{actual['id']}: {etiqueta} repetido")
            actual[etiqueta] += " " + valor
        else:
            actual[etiqueta] = valor
    return refs, errores


# ---------------------------------------------------------------------------
# 2. Normalizar conceptos, autores y lugares (para filtros y similitud)
# ---------------------------------------------------------------------------

def separar(valor, sep):
    return [x.strip() for x in (valor or "").split(sep) if x.strip()]


def concepto(termino, sinonimos):
    """'(P-mapping?)' -> ('participatory mapping', secundaria=True)"""
    t = termino.strip()
    secundaria = t.startswith("(") and t.endswith(")")
    t = fold(t.strip("() ").rstrip("?").strip(" .'‘’\""))
    return sinonimos.get(t, t), secundaria


def clave_autor(nombre):
    """'Chambers, Robert' y 'Chambers, R.' -> 'chambers r'; organizaciones: nombre completo."""
    if "," in nombre:
        apellido, nombres = nombre.split(",", 1)
        inicial = fold(nombres)[:1]
        return (fold(apellido) + " " + inicial).strip()
    return fold(nombre)


def pais_canonico(nombre):
    return ALIAS_PAIS.get(nombre.strip(), nombre.strip())


# ---------------------------------------------------------------------------
# 3. Construir el archivo para la página
# ---------------------------------------------------------------------------

def main():
    ruta = Path(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else DOCX
    refs, errores = leer_referencias(ruta)
    if not refs:                                 # mejor detenerse que publicar una página vacía
        sys.exit(f"ERROR: no encontré ninguna referencia (@R0001, @R0002…) en {ruta.name}")
    sinonimos = {fold(k): fold(v) for k, v in json.loads(SINONIMOS.read_text(encoding="utf-8")).items()}

    # Validaciones
    ids = [r["id"] for r in refs]
    if len(ids) != len(set(ids)):
        errores.append("hay ids repetidos")
    for r in refs:
        if r.get("TIPO") and r["TIPO"] not in TIPOS:
            errores.append(f"{r['id']}: TIPO desconocido '{r['TIPO']}'")
        if r.get("AÑO") and not re.fullmatch(r"\d{4}", r["AÑO"]):
            errores.append(f"{r['id']}: AÑO no válido '{r['AÑO']}'")

    # Nombres de lugares: todo lo que aparece en GEO (para no contar países dos veces como concepto)
    lugares_fold = set()
    for r in refs:
        for g in separar(r.get("GEO"), ";"):
            for parte in g.split(">"):
                lugares_fold.add(fold(pais_canonico(parte)))

    # Vocabularios: cada concepto / autor / lugar recibe un número
    voc = {"c": {}, "a": {}, "l": {}}
    etiqueta_autor = {}          # clave -> Counter de formas escritas (para mostrar la más común)

    def indice(tipo, clave):
        return voc[tipo].setdefault(clave, len(voc[tipo]))

    salida = []
    for r in refs:
        autores = separar(r.get("AU"), "|")
        kw = separar(r.get("KW"), ";")
        geo = [" > ".join(pais_canonico(p.strip()) if i == 0 else p.strip() for i, p in enumerate(g.split(">")))
               for g in separar(r.get("GEO"), ";")]

        c = {}                                   # concepto -> 1 (principal) o 0.5 (secundario)
        for t in kw:
            clave, sec = concepto(t, sinonimos)
            if not clave or clave in lugares_fold:
                continue                         # los lugares cuentan en su propio bloque
            i = indice("c", clave)
            c[i] = max(c.get(i, 0), 0.5 if sec else 1.0)
        a = []
        for nombre in autores:
            k = clave_autor(nombre)
            etiqueta_autor.setdefault(k, Counter())[nombre] += 1
            i = indice("a", k)
            if i not in a:
                a.append(i)
        l = []
        for g in geo:
            partes = [p.strip() for p in g.split(">")]
            for k in dict.fromkeys([partes[0], " > ".join(partes)]):   # país y país > región, sin repetir
                i = indice("l", k)
                if i not in l:
                    l.append(i)

        e = {"id": r["id"], "au": autores, "ti": r.get("TI", ""), "kw": kw, "geo": geo,
             "c": [[i, w] for i, w in c.items()], "a": a, "l": l}
        if re.fullmatch(r"\d{4}", r.get("AÑO", "")):   # si no es válido, ya quedó en los avisos
            e["an"] = int(r["AÑO"])
        opcionales = {"ROL": "rol", "ED": "ed", "AÑO_SUFIJO": "suf", "PUB": "pub", "TIPO": "tipo",
                      "URL": "url", "DOI": "doi", "ISBN": "isbn", "ISSN": "issn", "AB": "ab",
                      "CONT": "cont", "VER": "ver", "FUENTE": "fuente", "MKM": "mkm",
                      "NOTA": "nota"}
        for etq, corto in opcionales.items():
            if r.get(etq):
                e[corto] = separar(r[etq], "|") if etq == "ED" else r[etq]
        salida.append(e)

    # Peso de cada rasgo: idf = ln(N / nº de referencias que lo tienen). Lo raro pesa más.
    n = len(salida)
    def idf(tipo, campo):
        df = Counter(x[0] if isinstance(x, list) else x for e in salida for x in e[campo])
        return [round(math.log(n / df[i]), 4) if df[i] else 0 for i in range(len(voc[tipo]))]

    def nombres(tipo):
        return [k for k, _ in sorted(voc[tipo].items(), key=lambda kv: kv[1])]

    # Países del mapa
    paises_mapa = json.loads(PAISES_JS.read_text(encoding="utf-8").split("=", 1)[1].rstrip().rstrip(";"))
    en_mapa = {}
    for f in paises_mapa["features"]:
        for alt in f["properties"]["alt"] + [f["properties"]["n"]]:
            en_mapa[fold(alt)] = f["properties"]["n"]
    mapa, sin_mapa = {}, Counter()
    for e in salida:
        for g in e["geo"]:
            p = g.split(">")[0].strip()
            destino = en_mapa.get(fold(PAIS_EN_MAPA.get(p, p)))
            if destino:
                mapa[p] = destino
            else:
                sin_mapa[p] += 1

    datos = {
        "refs": salida,
        "conceptos": nombres("c"), "idf_c": idf("c", "c"),
        "autores": [etiqueta_autor[k].most_common(1)[0][0] for k in nombres("a")], "idf_a": idf("a", "a"),
        "lugares": nombres("l"), "idf_l": idf("l", "l"),
        "mapa": mapa,                   # país (como aparece en GEO) -> nombre en paises.js
    }
    SALIDA.write_text("// Generado por construir_datos.py — no editar a mano.\nwindow.BIB = "
                      + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

    print(f"{n} referencias -> {SALIDA} ({SALIDA.stat().st_size // 1024} KB)")
    print(f"  conceptos: {len(voc['c'])}  autores: {len(voc['a'])}  lugares: {len(voc['l'])}")
    print(f"  países en el mapa: {len(mapa)}; sin contorno en el mapa (se listan aparte): {len(sin_mapa)}")
    if errores:
        print(f"  AVISOS ({len(errores)}):")
        for x in errores[:30]:
            print("   -", x)



if __name__ == "__main__":
    main()
