"""Genera la voz en off (edge-tts, es-AR-TomasNeural) y las duraciones de cada escena.

Uso (desde la carpeta del proyecto):  python -I scripts/preparar.py
Escribe public/audio/escN.mp3 y src/duraciones.json
"""
import asyncio
import json
import subprocess
from pathlib import Path

import edge_tts

RAIZ = Path(__file__).resolve().parent.parent
VOZ = "es-AR-TomasNeural"
COLCHON_S = 0.9  # silencio al final de cada escena

GUION = [
    "Así va a funcionar la gestión de la ripiera. En un par de minutos te muestro el recorrido: desde que el chofer manda el reporte, hasta que vos lo ves ordenado en el celular.",
    "Hoy los reportes llegan por WhatsApp, como texto libre. Cada uno lo escribe a su manera: uno cuenta bateas, otro cuenta paladas, otro anota horarios. Es información valiosa, pero así no se puede sumar ni comparar.",
    "La idea tiene tres partes. Primero: los choferes siguen informando por Telegram, como siempre. Segundo: un bot ordena todo en una base de datos. Tercero: una app te muestra el día de un vistazo.",
    "El bot funciona como un checklist con botones. Pregunta si paró la planta, desde qué hora, por qué motivo y qué equipo fue. Se contesta tocando, sin escribir nada.",
    "Y si alguien manda un texto libre, como hoy, el bot lo interpreta y pregunta: entendí esto, ¿está bien? Si falta un dato, lo pide. Nunca guarda algo dudoso sin avisar.",
    "Todo cae en una base de datos ordenada: producción, paradas y su motivo, roturas de equipos, stock, combustible, gastos y movimientos a otras ripieras. Y el texto original de cada reporte siempre se guarda.",
    "Y la app te muestra cada jornada: cuántas horas se produjo y cuántas no, y por qué. Las toneladas contra lo previsto. El stock de cada material. Y los equipos rotos. Los números de esta pantalla son de ejemplo.",
    "Se construye por etapas. Primero la base de datos, con el historial del chat. Después el bot. Después la app de lectura. Con esas tres ya tenés algo útil. Más adelante se suman consumos, gastos y mantenimiento.",
    "Para arrancar necesito tres cosas tuyas. Uno: cuánto pesa, en toneladas, una batea, una palada y un metro cúbico de cada material. Dos: cuánto querés producir por día. Tres: la lista de los equipos de la planta. Con eso, empezamos.",
]


def duracion_s(ruta: Path) -> float:
    salida = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(ruta)],
        capture_output=True, text=True, check=True,
    ).stdout.strip()
    return float(salida)


async def main() -> None:
    carpeta = RAIZ / "public" / "audio"
    carpeta.mkdir(parents=True, exist_ok=True)
    segundos = []
    for i, texto in enumerate(GUION, start=1):
        destino = carpeta / f"esc{i}.mp3"
        await edge_tts.Communicate(texto, VOZ).save(str(destino))
        s = duracion_s(destino)
        segundos.append(round(s + COLCHON_S, 2))
        print(f"esc{i}: {s:.1f}s")
    (RAIZ / "src" / "duraciones.json").write_text(
        json.dumps({"fps": 30, "segundos": segundos}, indent=2), encoding="utf-8"
    )
    print("total", round(sum(segundos), 1), "s")


asyncio.run(main())
