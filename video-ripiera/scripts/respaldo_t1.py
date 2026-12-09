"""Version liviana del video del trabajo 1 (sin navegador): dibuja las escenas con Pillow y las une con ffmpeg + la voz.
Uso (desde video-ripiera):  python -I scripts/respaldo_t1.py   ->  out/trabajo1-liviano.mp4
Para la version animada completa usar la composicion Remotion `trabajo1` (necesita ~1,5 GB libres).
"""
import json, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

R = Path(__file__).resolve().parent.parent
W, H = 720, 1280
F = "C:/Windows/Fonts/"
def fnt(n, s): return ImageFont.truetype(F + n, s)
T = lambda s: fnt("trebucbd.ttf", s)
B = lambda s: fnt("segoeuib.ttf", s)
N = lambda s: fnt("segoeui.ttf", s)
C = dict(fondo="#f7f3e8", tinta="#1f2a2e", piedra="#3b4a54", ocre="#d9a21b", ocreS="#fbecc2",
         azul="#1d6fb0", azulS="#d8eaf8", verde="#2e7d4f", verdeS="#d7efdf", blanco="#ffffff")

def lienzo(): im = Image.new("RGB", (W, H), C["fondo"]); return im, ImageDraw.Draw(im)
def envolver(d, txt, f, ancho):
    out, linea = [], ""
    for p in txt.split():
        t = (linea + " " + p).strip()
        if d.textlength(t, font=f) <= ancho: linea = t
        else: out.append(linea); linea = p
    out.append(linea); return out
def texto(d, x, y, txt, f, col, ancho=W - 100, paso=1.2):
    for l in envolver(d, txt, f, ancho):
        d.text((x, y), l, font=f, fill=col); y += int(f.size * paso)
    return y
def cab(d, etiqueta, titulo):
    y = 70
    if etiqueta: d.text((50, y), etiqueta.upper(), font=T(28), fill=C["azul"]); y += 56
    return texto(d, 50, y, titulo, T(54), C["piedra"], paso=1.1) + 30
def caja(d, x, y, w, h, fill, borde): d.rounded_rectangle((x, y, x + w, y + h), 24, fill=fill, outline=borde, width=3)

def e1():
    im, d = lienzo()
    d.text((50, 420), "GESTIÓN DE RIPIERA", font=T(34), fill=C["azul"])
    texto(d, 50, 480, "Trabajo 1: base, chat y etiquetas", T(76), C["piedra"], paso=1.05)
    texto(d, 50, 780, "Qué hay hoy y qué vamos a construir", B(36), C["tinta"]); return im
def e2():
    im, d = lienzo(); y = cab(d, "Ya cargado", "Lo que hay en la base real")
    for num, t, col in [("69", "equipos de la flota", C["azulS"]), ("45", "pesadas de balanza", C["azulS"]),
                        ("515", "mensajes del chat · 8 personas · 192 días", C["ocreS"])]:
        caja(d, 50, y, W - 100, 190, col, C["piedra"]); d.text((80, y + 40), num, font=T(88), fill=C["tinta"])
        texto(d, 270 if len(num) < 3 else 300, y + 50, t, B(34), C["tinta"], ancho=W - 330); y += 230
    return im
def e3():
    im, d = lienzo(); y = cab(d, "Chat sin IA", "De qué se habla (mensajes que lo nombran)")
    for n, v in [("Bateas", 196), ("Hormigón", 51), ("Paros", 48), ("Combustible", 45), ("Stock", 45), ("Roturas", 17), ("Service", 12)]:
        d.text((50, y + 8), n, font=B(30), fill=C["tinta"]); x0, w = 250, W - 250 - 130
        d.rounded_rectangle((x0, y, x0 + w, y + 46), 12, fill=C["blanco"], outline=C["piedra"], width=3)
        d.rounded_rectangle((x0 + 3, y + 3, x0 + 3 + int((w - 6) * v / 200), y + 43), 9, fill=C["ocre"])
        d.text((x0 + w + 16, y + 6), str(v), font=B(32), fill=C["tinta"]); y += 76
    caja(d, 50, y + 20, W - 100, 170, C["azulS"], C["azul"])
    texto(d, 76, y + 40, "Casi nunca se nombra el interno del equipo (3 distintos): ahí va a ayudar la IA.", B(29), C["tinta"], ancho=W - 150)
    return im
def chip(d, x, y, t, verde=False):
    f = B(28); w = int(d.textlength(t, font=f)) + 50
    d.rounded_rectangle((x, y, x + w, y + 52), 26, fill=C["verdeS"] if verde else C["ocreS"], outline=C["verde"] if verde else C["ocre"], width=3)
    d.text((x + 25, y + 9), t, font=f, fill=C["tinta"])
def e4():
    im, d = lienzo(); y = cab(d, "Etiquetas", "Texto libre: las escribimos como se nos ocurra")
    for tit, sub, chips in [("Camión TR-18", "equipo", [("CONJUNTO HABITUAL 5 EJES 2+3", 0), ("grupo: TR18 + BA15", 1)]),
                            ("Batea BA-15", "equipo", [("CONJUNTO HABITUAL 5 EJES 2+3", 0), ("grupo: TR18 + BA15", 1)]),
                            ("Persona (ejemplo)", "persona", [("CHOFER", 0), ("OPERARIO LNC E1", 0)])]:
        h = 90 + 62 * len(chips) + 20; caja(d, 50, y, W - 100, h, C["blanco"], C["piedra"])
        d.text((76, y + 16), tit, font=T(38), fill=C["tinta"]); d.text((W - 190, y + 24), sub, font=N(26), fill=C["piedra"])
        cy = y + 82
        for t, v in chips: chip(d, 76, cy, t, bool(v)); cy += 62
        y += h + 24
    return im
def e5():
    im, d = lienzo(); y = cab(d, "Cómo sigue", "Qué hago si lo aprobás")
    for i, (t, ahora) in enumerate([("Cargar el chat crudo + informe de conteos", 1), ("Tabla de etiquetas de texto libre (migración 0005)", 1),
                                    ("/flota por eventos (después)", 0), ("Pedidos de plantas de hormigón (después)", 0), ("App Expo con todo (después)", 0)], 1):
        caja(d, 50, y, W - 100, 130, C["verdeS"] if ahora else C["blanco"], C["piedra"]); d.text((78, y + 28), str(i), font=T(60), fill=C["tinta"])
        texto(d, 150, y + 26, t, B(28), C["tinta"], ancho=W - 230); y += 155
    return im

dur = json.loads((R / "src" / "duraciones-t1.json").read_text())["segundos"]
tmp = R / "out" / "_t1"; tmp.mkdir(parents=True, exist_ok=True)
lista = []
for i, (fn, s) in enumerate(zip([e1, e2, e3, e4, e5], dur), 1):
    p = tmp / f"e{i}.png"; fn().save(p); lista += [f"file '{p.as_posix()}'", f"duration {s}"]
lista.append(f"file '{(tmp / 'e5.png').as_posix()}'")
(tmp / "imgs.txt").write_text("\n".join(lista)); au = [f"file '{(R / 'public/audio/t1' / f'esc{i}.mp3').as_posix()}'" for i in range(1, 6)]
(tmp / "aud.txt").write_text("\n".join(au))
subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(tmp / "imgs.txt"), "-f", "concat", "-safe", "0", "-i", str(tmp / "aud.txt"),
                "-vf", "format=yuv420p", "-r", "25", "-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac", "-shortest", str(R / "out" / "trabajo1-liviano.mp4")], check=True)
print("listo")
