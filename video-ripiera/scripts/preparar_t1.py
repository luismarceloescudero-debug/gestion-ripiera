"""Voz en off del video del trabajo 1 (edge-tts, es-AR-TomasNeural).
Uso (desde video-ripiera):  python -I scripts/preparar_t1.py
Escribe public/audio/t1/escN.mp3 y src/duraciones-t1.json
"""
import asyncio, json, subprocess
from pathlib import Path
import edge_tts

RAIZ = Path(__file__).resolve().parent.parent
VOZ = "es-AR-TomasNeural"
COLCHON_S = 0.9
GUION = [
    "Trabajo uno: la base de datos, el chat de WhatsApp y las etiquetas. Te muestro qué hay hoy y qué vamos a construir.",
    "Ya cargamos en la base real los sesenta y nueve equipos de la flota y las cuarenta y cinco pesadas de balanza. Y el chat de WhatsApp está listo para entrar: quinientos quince mensajes, ocho personas, ciento noventa y dos días con actividad.",
    "Mirando el chat por encima, sin inteligencia artificial, ya se ve de qué se habla. Bateas, casi doscientos mensajes. Hormigón, cincuenta y uno. Paros, combustible y stock, unos cuarenta y cinco cada uno. Y roturas y service, bastante menos. Casi nunca se nombra el interno del equipo, por eso después vamos a necesitar que la inteligencia lo interprete.",
    "Las etiquetas son texto libre. A un camión y a su batea les ponés, por ejemplo, conjunto habitual, cinco ejes, dos más tres. A una persona le ponés chofer, u operario de la planta, o el puesto que quieras. Escribís lo que se te ocurra, y más adelante vemos cómo ordenarlo.",
    "Qué hago ahora: primero cargo el chat tal cual, sin inteligencia artificial, y armo un informe con conteos. Después la tabla de etiquetas. Todo con pruebas. Después sigue flota, los pedidos de las plantas de hormigón, y la app. Si te cierra, aprobá el diseño y arranco.",
]

def dur(p: Path) -> float:
    return float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","default=nw=1:nk=1",str(p)],capture_output=True,text=True,check=True).stdout.strip())

async def main():
    c = RAIZ/"public"/"audio"/"t1"; c.mkdir(parents=True, exist_ok=True)
    seg = []
    for i, t in enumerate(GUION, 1):
        d = c/f"esc{i}.mp3"
        await edge_tts.Communicate(t, VOZ).save(str(d))
        seg.append(round(dur(d)+COLCHON_S, 2)); print(f"esc{i}: {seg[-1]}s")
    (RAIZ/"src"/"duraciones-t1.json").write_text(json.dumps({"fps":30,"segundos":seg},indent=2),encoding="utf-8")
asyncio.run(main())
