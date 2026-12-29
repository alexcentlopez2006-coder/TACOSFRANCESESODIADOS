"""Genera la letra de grafiti del título: odiados.woff2 (en color, tabla COLR) y odiados-mini.woff2 (lisa, para texto pequeño).
Uso: pip install fonttools brotli shapely svgelements && python tools/fuente.py
Cada letra: ancho, contorno (los trozos interiores son huecos) y trazo interior. Alto 140, y hacia abajo."""
import sys
from pathlib import Path
from shapely import affinity as af
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from svgelements import Path as Svg, Line, Move, Close
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.colorLib.builder import buildCOLR, buildCPAL

L = {
 'A': (104, 'M32 4 74 1 106 136 66 140 61 113 43 113 38 141-5 137ZM51 44 42 84 60 84Z', 'M50 20 38 60 20 122M66 34 82 112'),
 'B': (100, 'M-1 4 52 0Q98 4 96 40 96 58 82 66 102 76 101 102 98 138 48 141L0 137ZM39 35V54Q60 54 60 45 60 35 39 35ZM39 84V105Q64 105 64 94 64 84 39 84Z', 'M20 24V116M52 18Q76 20 79 42M58 122Q80 118 82 100'),
 'C': (98, 'M97 34Q88 1 50 1-1 4-1 70-1 139 52 141 91 138 99 106L68 96Q63 103 52 103 40 102 40 70 40 39 51 39 60 39 65 47Z', 'M70 20Q20 10 20 70 20 126 66 121'),
 'D': (104, 'M-1 5 46 0Q104 6 104 70 104 136 44 141L0 137ZM40 43V98Q62 96 62 70 62 45 40 43Z', 'M20 24 20 116M56 22Q84 32 84 70 84 104 62 118'),
 'E': (90, 'M0 5 84 0 87 36 42 40 42 52 76 50 77 86 42 88 42 102 88 99 90 137 2 141Z', 'M66 19 22 22 22 119 68 118'),
 'F': (88, 'M0 5 86 0 89 38 43 42 43 58 76 56 77 92 43 94 44 139 4 141Z', 'M68 20 22 24 23 118'),
 'G': (101, 'M96 44Q90 1 50 1-1 4-1 70-1 139 52 141 100 138 101 90L100 62 54 64 55 92 66 92Q64 103 54 103 40 102 40 70 40 39 52 39 60 39 62 50Z', 'M74 24Q20 6 20 70 20 122 58 122 80 120 82 82'),
 'H': (104, 'M0 3 42 0 44 50 62 50 61 1 102 3 104 138 63 141 62 90 43 90 42 140 0 138Z', 'M20 22V118M82 22 84 118'),
 'I': (52, 'M2 5 48 0 52 137 0 141Z', 'M25 24 28 114'),
 'J': (78, 'M30 4 76 0 78 94Q76 140 38 141 0 140-2 100L34 94Q37 106 38 96L38 40 28 40Z', 'M57 22 58 94Q54 120 32 120'),
 'K': (108, 'M0 3 42 0 43 44 64 0 108 4 78 64 110 138 64 141 44 92 43 140 0 138Z', 'M20 22V118M84 18 58 64 86 122'),
 'L': (86, 'M2 3 44 0 44 98 84 94 87 137 2 141Z', 'M22 22 24 119 68 116'),
 'M': (130, 'M0 5 44 0 64 52 84 0 128 5 130 138 90 141 88 84 72 118 56 118 41 84 40 140-2 138Z', 'M20 24V118M108 24 110 118M36 26 64 92'),
 'N': (106, 'M0 3 42 0 66 62 65 1 106 3 107 138 66 141 42 84 42 140 0 138Z', 'M20 22V118M86 22V116'),
 'O': (104, 'M52 0C110 0 112 140 52 141-8 140-6 0 52 0ZM52 42C37 42 37 100 52 100 67 100 67 42 52 42Z', 'M56 20Q18 20 21 88M84 62Q88 104 62 120'),
 'P': (100, 'M0 4 52 0Q102 4 101 48 98 96 44 97L45 139 2 141ZM42 35V62Q62 62 62 49 62 35 42 35Z', 'M20 24 22 120M54 18Q82 22 82 50'),
 'Q': (106, 'M52 0C100 0 112 60 98 108L112 126 88 148 72 135C20 154-8 120-4 66-4 28 20 0 52 0ZM52 42C37 42 37 100 52 100 67 100 67 42 52 42Z', 'M56 20Q18 20 21 88M84 62 82 104 92 126'),
 'R': (104, 'M0 4 52 0Q102 4 101 46 100 72 82 84L108 138 62 141 44 98 44 139 2 141ZM42 34V58Q62 58 62 46 62 34 42 34Z', 'M20 24 22 120M54 18Q82 22 82 46M66 92 84 122'),
 'S': (98, 'M95 42Q90 0 48 1 2 4 4 46 6 79 42 87 57 91 54 99 49 106 40 92L1 102Q10 141 50 141 99 138 99 96 97 62 62 54 45 50 47 42 52 35 60 50Z', 'M76 24Q30 6 24 44 28 66 60 73 86 84 72 114'),
 'T': (106, 'M-4 8 52 2 106 0 108 44 73 47 80 136 24 140 31 50-3 52Z', 'M12 30Q50 14 92 23M53 26 52 116'),
 'U': (102, 'M0 3 42 0 42 88Q44 101 51 101 60 101 60 88L60 1 102 3 102 92Q98 140 50 141 2 140 0 92Z', 'M20 22V92Q22 120 50 122M82 22V84'),
 'V': (106, 'M-4 4 40 0 54 78 68 0 110 4 76 140 32 141Z', 'M18 22 50 116M90 22 74 80'),
 'W': (144, 'M-4 4 38 0 48 72 60 22 84 22 96 72 106 0 148 4 122 140 82 141 72 92 62 141 22 140Z', 'M16 22 40 118M128 22 106 118M72 40V66'),
 'X': (112, 'M0 4 44 0 56 34 70 0 114 4 82 68 114 138 68 141 55 104 42 141-2 138 30 68Z', 'M22 20 88 120M92 20 66 60'),
 'Y': (110, 'M-4 4 42 0 56 40 70 0 114 4 78 84 79 139 34 141 34 84Z', 'M20 22 54 76 56 120M92 22 72 62'),
 'Z': (98, 'M2 4 96 0 98 40 52 98 98 94 100 137-2 141-2 102 44 42 4 46Z', 'M22 24 76 22 24 118 82 116'),
 '0': (94, 'M46 0C102 0 102 141 46 141-8 141-8 0 46 0ZM46 42C33 42 33 100 46 100 59 100 59 42 46 42Z', 'M50 20Q15 20 17 88M76 60Q80 104 56 120'),
 '1': (68, 'M0 26 36 0 66 0 68 138 24 141 24 52 4 58Z', 'M20 34 43 20 45 118'),
 '2': (98, 'M2 48Q2 1 50 0 98 2 96 46 94 70 62 100L98 97 99 137 0 141 0 104 52 56Q58 44 50 40 42 40 42 52Z', 'M24 32Q34 16 54 19 82 26 74 54L26 119 78 118'),
 '3': (97, 'M4 40Q8 0 50 0 96 2 94 38 93 56 80 66 99 76 98 102 94 140 48 141 4 140 0 100L38 94Q40 104 50 104 60 102 58 92 56 84 36 86L36 54Q56 56 56 46 54 38 48 38 42 38 42 46Z', 'M26 24Q50 10 72 26 82 48 58 68 84 82 77 106 62 124 34 121'),
 '4': (99, 'M40 0 84 0 84 76 100 76 100 112 84 112 85 141 44 141 44 114-2 114-2 78ZM46 42 31 78 46 78Z', 'M56 18 14 96M66 24 66 122'),
 '5': (97, 'M8 2 92 0 93 38 46 40 46 52Q98 48 98 94 96 140 46 141 2 140 0 100L38 94Q40 104 48 104 58 102 56 90 54 78 40 84L4 80Z', 'M74 18 26 20 24 64Q78 58 78 94 74 122 32 121'),
 '6': (97, 'M86 36Q80 0 48 0-2 4-2 74-2 140 48 141 98 140 98 94 96 54 58 54 48 54 42 60 42 38 50 38 54 38 54 44ZM48 82C60 82 60 109 48 109 36 109 36 82 48 82Z', 'M64 20Q18 14 18 74 18 120 50 124'),
 '7': (95, 'M0 4 94 0 96 36 56 141 12 139 46 42 2 46Z', 'M18 24 74 20 36 122'),
 '8': (97, 'M48 0Q94 2 92 38 90 56 80 66 100 78 98 102 94 140 48 141 2 140-2 102-2 78 16 66 6 56 4 38 4 2 48 0ZM48 33C37 33 37 53 48 53 59 53 59 33 48 33ZM48 85C35 85 35 109 48 109 61 109 61 85 48 85Z', 'M22 42Q24 18 50 17M18 104Q20 84 32 76'),
 '9': (97, 'M10 105Q16 141 48 141 98 137 98 67 98 1 48 0-2 1-2 47 0 87 38 87 48 87 54 81 54 103 46 103 42 103 42 97ZM48 32C60 32 60 59 48 59 36 59 36 32 48 32Z', 'M32 121Q78 127 78 67 78 21 46 17'),
 '.': (40, 'M4 104 38 102 40 138 2 141Z', ''), ',': (40, 'M4 104 38 102 40 140 16 168 6 162 14 140 2 141Z', ''),
 ':': (40, 'M4 104 38 102 40 138 2 141ZM4 50 38 48 40 84 2 87Z', ''),
 '!': (46, 'M2 2 46 0 38 92 10 92ZM8 106 38 104 40 138 6 141Z', 'M24 20V72'),
 '?': (94, 'M0 44Q4 0 48 0 94 2 92 44 88 70 66 82L66 94 26 94 26 72Q52 60 52 46 50 38 44 40 40 42 40 52ZM28 106 64 104 66 138 27 141Z', 'M22 30Q48 8 70 32 74 54 46 78'),
 "'": (38, 'M4 2 38 0 28 46 10 46Z', ''), '-': (58, 'M0 56 56 54 57 88 0 90Z', ''), '+': (84, 'M26 40 58 40 58 58 84 58 84 90 58 90 58 114 26 114 26 90 0 90 0 58 26 58Z', ''),
 '/': (74, 'M46 0 82 2 28 141-8 139Z', ''), '‹': (60, 'M56 22 62 58 40 74 62 92 56 128-4 76Z', ''), '›': (60, 'M4 22-2 58 20 74-2 92 4 128 64 76Z', ''), '…': (124, 'M4 104 34 102 36 138 2 141ZM46 104 76 102 78 138 44 141ZM88 104 118 102 120 138 86 141Z', ''),
 '(': (50, 'M50 0 52 34Q32 70 52 108L48 144Q-32 70 50 0Z', ''), ')': (50, 'M0 0-2 34Q18 70-2 108L2 144Q82 70 0 0Z', ''),
 'º': (52, 'M26 2C58 2 58 66 26 66-6 66-6 2 26 2ZM26 24C18 24 18 44 26 44 34 44 34 24 26 24Z', ''),
 '€': (104, 'M101 42Q94 1 56 1 18 4 10 44L-4 44-6 64 6 64 6 78-4 78-6 98 10 98Q20 139 58 141 97 138 101 96L68 92Q66 103 58 103 50 102 48 98L72 98 74 78 44 78 44 64 74 64 76 44 48 44Q51 39 57 39 65 39 66 50Z', 'M78 24Q34 10 26 58M28 92Q36 122 70 118'),
}
ROT = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', [3,-2,-3,2,-3,3,-2,2,-3,3,-2,2,-1,2,-3,2,-2,3,-4,-4,2,-3,1,3,-3,2, -2,3,-3,2,-2,3,-3,2,-2,3]))
SMALL = 5  # la minúscula es la misma letra girada al revés, para que no se repitan iguales
AC = {'grave': 'M20-12-12-44-34-24 2-4Z', 'agudo': 'M-20-12 12-44 34-24-2-4Z', 'virgulilla': 'M-40-10Q-24-44 4-28 24-18 34-36L46-20Q30 2 4-8-16-16-26-2Z', 'dieresis': 'M-32-36-6-38-6-12-32-10ZM8-38 34-40 34-12 8-10Z'}
EXTRA = {'Á': ('A', 'agudo'), 'É': ('E', 'agudo'), 'Í': ('I', 'agudo'), 'Ó': ('O', 'agudo'), 'Ú': ('U', 'agudo'), 'Ñ': ('N', 'virgulilla'), 'Ü': ('U', 'dieresis'), 'Ï': ('I', 'dieresis'), 'À': ('A', 'grave'), 'È': ('E', 'grave'), 'Ò': ('O', 'grave')}

def rings(d):
    out = []
    for sub in Svg(d).as_subpaths():
        pts = []
        for s in Svg(sub):
            if isinstance(s, Move): pts.append((s.end.x, s.end.y))
            elif isinstance(s, (Line, Close)):
                if s.end is not None: pts.append((s.end.x, s.end.y))
            else: pts += [(p.x, p.y) for p in (s.point(i / 14) for i in range(1, 15))]
        out.append(pts)
    return out
def shape(d):
    g = Polygon()
    for r in rings(d): g = g.symmetric_difference(Polygon(r).buffer(0))
    return g
def lines(d): return unary_union([LineString(r) for r in rings(d)]) if d else None

def layers(g, ln):
    fill = g.buffer(3); minx, miny, maxx, maxy = fill.bounds; h = maxy - miny
    black = unary_union([g.buffer(12), af.translate(g, -5, 7).buffer(10)])
    white = af.translate(g, 3.5, -2).buffer(4.5)
    low = fill.intersection(Polygon([(minx-9, miny+h*.66), (maxx+9, miny+h*.56), (maxx+9, maxy+9), (minx-9, maxy+9)]))
    out = [(black, 0), (white, 1), (fill, 2), (low, 3)]
    if ln is not None:
        out += [(af.translate(ln, 8, 5).buffer(6.5).intersection(fill), 4), (ln.buffer(2.6), 0)]
        x = minx + (maxx-minx)*.8
        dots = unary_union([Point(x, miny+h*.13).buffer(4.5), Point(x-10, miny+h*.18).buffer(2.6)])
        out.append((dots.intersection(fill), 1))
    return [(s, c) for s, c in out if not s.is_empty]

K = 5  # 140 -> 700 unidades
def glyph(g, dx=0):
    pen = TTGlyphPen(None); g = g.simplify(.3)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.area < 2: continue
        p = orient(p, 1)
        for r in [p.exterior, *p.interiors]:
            c = [(round((x+dx)*K), round((140-y)*K)) for x, y in list(r.coords)[:-1]]
            pen.moveTo(c[0]); [pen.lineTo(q) for q in c[1:]]; pen.closePath()
    return pen.glyph()

def build(mini, name, file):
  order, glyphs, adv, cmap, colr = ['.notdef', 'space'], {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}, {'.notdef': 400, 'space': 260}, {32: 'space', 160: 'space'}, {}
  GAP = 15 if mini else 23
  def add(ch, w, g, ln, rot):
      c = (w/2, 70); g = af.rotate(g, rot, c); ln = ln and af.rotate(ln, rot, c); n = f'u{ord(ch):04X}'
      order.append(n); cmap[ord(ch)] = n; adv[n] = round((w+GAP)*K); glyphs[n] = glyph(g.buffer(-2 if mini else 3), GAP/2+2)
      if mini: return
      colr[n] = []
      for i, (s, col) in enumerate(layers(g, ln)):
          m = f'{n}.{i}'; order.append(m); glyphs[m] = glyph(s, GAP/2+2); adv[m] = adv[n]; colr[n].append((m, col))
  for ch, (w, d, l) in L.items():
      r = ROT.get(ch, 0); add(ch, w, shape(d), lines(l), r)
      if ch.isalpha() and ch != 'º': add(ch.lower(), w, shape(d), lines(l), -r)
  for ch, (b, a) in EXTRA.items():
      w, d, l = L[b]; g = unary_union([shape(d), af.translate(shape(AC[a]), w/2, -8)])
      add(ch, w, g, lines(l), ROT[b]); add(ch.lower(), w, g, lines(l), -ROT[b])
  for a, b in (('¡', '!'), ('¿', '?')):
      w, d, l = L[b]; add(a, w, af.rotate(shape(d), 180, (w/2, 70)), af.rotate(lines(l), 180, (w/2, 70)), 0)
  cmap[0xD7] = cmap[ord('X')]; cmap[0x2019] = cmap[ord("'")]

  fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
  glyf = fb.font['glyf']; fb.setupHorizontalMetrics({n: (adv[n], getattr(glyf[n], 'xMin', 0) or 0) for n in order})
  fb.setupHorizontalHeader(ascent=980, descent=-180); fb.setupNameTable({'familyName': name, 'styleName': 'Regular'})
  fb.setupOS2(sTypoAscender=980, sTypoDescender=-180, usWinAscent=1000, usWinDescent=220, sCapHeight=700, sxHeight=700); fb.setupPost()
  hexa = lambda s: tuple(int(s[i:i+2], 16)/255 for i in (0, 2, 4)) + (1,)
  if not mini: fb.font['COLR'] = buildCOLR(colr, version=0)
  if not mini: fb.font['CPAL'] = buildCPAL([[hexa(c) for c in ('17120f', 'ffffff', 'f04a62', 'f9708c', 'cf2239')]])
  out = Path(__file__).parent.parent / 'public/fonts' / file; fb.font.flavor = 'woff2'; fb.save(out); print(out, out.stat().st_size)

build(False, 'Odiados', 'odiados.woff2')
build(True, 'Odiados Mini', 'odiados-mini.woff2')
