"""Exporta resultados de referencia del modelo Python para las pruebas de paridad del motor TypeScript.

Uso (desde la raíz del repositorio):  python3 scripts/exportar_referencia.py
Escribe engine/test/referencia.json.
"""
import json
import pathlib
import sys

import numpy as np

RAIZ = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
from modelo import (calibrar, retencion_esperada, riesgo_base, seg_modificado, simular, uniforme, normal,  # noqa: E402
                    SEG)

# Nombres de parámetros Python -> TypeScript
PALANCAS_TS = dict(precio="precio", gacha_p="gachaP", gacha_pity="gachaPity", gacha_coste="gachaCoste",
                   gacha_cada="gachaCada", pase_precio="pasePrecio", pase_dias="paseDias",
                   pase_valor="paseValor", ads_tope="adsTope", ads_ecpm="adsEcpm",
                   ads_forzados="adsForzados")
EFECTOS_TS = dict(gacha_exito="gachaExito", gacha_fracaso="gachaFracaso", gacha_dias="gachaDias",
                  gacha_umbral_persigue="gachaUmbralPersigue", presupuesto_dias="presupuestoDias",
                  pase_activo="paseActivo", ads_presion="adsPresion",
                  ads_forzado_valor="adsForzadoValor")
SEG_TS = dict(cuota="cuota", m_abandono="mAbandono", p_compra="pCompra", ticket="ticket",
              elasticidad="elasticidad", presup_gacha="presupGacha", p_pase="pPase", ads_tolera="adsTolera")

ESCENARIOS = [
    dict(nombre="base"),
    dict(nombre="precio tienda alto", palancas=dict(precio=1.5)),
    dict(nombre="gacha agresivo", palancas=dict(gacha_cada=11, gacha_pity=45, gacha_p=0.003, gacha_coste=3.0)),
    dict(nombre="muchos anuncios", palancas=dict(ads_tope=5, ads_ecpm=13.0)),
    dict(nombre="anuncios forzados", palancas=dict(ads_tope=6, ads_ecpm=4.5, ads_forzados=6.5)),
    dict(nombre="pase corto y barato", palancas=dict(pase_dias=15, pase_precio=5.0, pase_valor=1.5)),
    dict(nombre="más pagadores", seg=("cuota", 1.5)),
    dict(nombre="pagadores sin ventaja de retención", seg=("m_abandono", 0.0)),
    dict(nombre="efectos fuertes", efectos=dict(pase_activo=0.7, gacha_fracaso=1.2, ads_presion=0.06)),
]
SEMILLAS = [0, 1, 2]
N = 10_000


def a_lista(x):
    return np.asarray(x, dtype=float).tolist()


def main():
    r1, b = calibrar()
    salida = dict(
        calibracion=dict(r1=float(r1), b=float(b), retencion_esperada=a_lista(retencion_esperada(r1, b)),
                         riesgo_base=a_lista(riesgo_base(r1, b))),
        aleatorio=dict(
            uniforme=[dict(semilla=s, flujo=f, jugador=j, dia=d, valor=float(uniforme(s, f, np.array([j], np.uint64), d)[0]))
                      for s, f, j, d in [(0, 0, 0, 0), (7, 3, 12345, 89), (123456, 8, 9999, 1), (4294967295, 2, 1, 45)]],
            normal=[dict(semilla=s, a=a, b=bb, jugador=j, dia=d, valor=float(normal(s, a, bb, np.array([j], np.uint64), d)[0]))
                    for s, a, bb, j, d in [(0, 1, 2, 0, 0), (3, 7, 8, 500, 30)]],
        ),
        escenarios=[],
    )
    for esc in ESCENARIOS:
        seg_params = seg_modificado(*esc["seg"]) if "seg" in esc else None
        entrada = dict(
            nombre=esc["nombre"],
            palancas={PALANCAS_TS[k]: v for k, v in esc.get("palancas", {}).items()},
            efectos={EFECTOS_TS[k]: v for k, v in esc.get("efectos", {}).items()},
            segmentos=None if seg_params is None else {SEG_TS[k]: a_lista(v) for k, v in seg_params.items()},
            resultados=[],
        )
        for s in SEMILLAS:
            r = simular(r1, b, esc.get("palancas"), n=N, semilla=s, seg_params=seg_params,
                        efectos=esc.get("efectos"), aleatorio="hash")
            entrada["resultados"].append(dict(
                semilla=s, retencion=a_lista(r["retencion"]), conversion=float(r["conversion"]),
                arpu=float(r["arpu"]), arppu=float(r["arppu"]),
                ingresosFuente={k: float(v) for k, v in r["ingresos_fuente"].items()},
                ingresosSeg=np.asarray(r["ingresos_seg"]).tolist(), cuotaReal=a_lista(r["cuota_real"])))
        salida["escenarios"].append(entrada)
        print(f"{esc['nombre']:<36} ARPU semilla 0: {entrada['resultados'][0]['arpu']:.4f} €")
    destino = RAIZ / "engine" / "test" / "referencia.json"
    destino.write_text(json.dumps(salida, indent=1, ensure_ascii=False))
    print("Escrito", destino.relative_to(RAIZ))


if __name__ == "__main__":
    main()
