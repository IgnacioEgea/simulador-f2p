import numpy as np
from scipy.optimize import least_squares

# ---------- Parámetros ----------
SEGMENTOS = ["no_pagador", "minnow", "dolphin", "whale"]
SEG = {  # supuestos propios (ver spec, Paso 1)
    "cuota":       np.array([0.965, 0.025, 0.008, 0.002]),
    "m_abandono":  np.array([1.0, 0.8, 0.6, 0.5]),
    "p_compra":    np.array([0.0, 0.02, 0.05, 0.10]),
    "ticket":      np.array([0.0, 2.0, 8.0, 25.0]),
    "elasticidad": np.array([0.0, 1.5, 1.0, 0.5]),
    "presup_gacha": np.array([0.0, 5.0, 30.0, 200.0]),  # € al mes
    "p_pase":      np.array([0.0, 0.25, 0.60, 0.90]),
    "ads_tolera":  np.array([3, 2, 1, 0]),
}
SIGMA_LOGNORMAL = 0.8

PALANCAS_DEFECTO = dict(
    precio=1.0,                              # tienda: índice de precio P
    gacha_p=0.006, gacha_pity=90, gacha_coste=2.0, gacha_cada=21,
    pase_precio=10.0, pase_dias=30, pase_valor=1.0,
    ads_tope=3, ads_ecpm=6.7,  # TopOn H1 2025: rewarded video, Android midcore ($6,70; se usa 1 $ ≈ 1 €)
    ads_forzados=0,            # anuncios al día que salen sin elegirlos, a quien aún no ha comprado nada
)
EFECTOS = dict(  # supuestos propios sobre el multiplicador de abandono M
    gacha_exito=0.9, gacha_fracaso=1.1, gacha_dias=7,
    gacha_umbral_persigue=0.5,  # persigue el premio si su presupuesto cubre ≥ 50 % del coste esperado
    presupuesto_dias=30,        # el presupuesto de gacha es mensual (fatiga de banners)
    pase_activo=0.8, ads_presion=0.03,
    ads_forzado_valor=0.775,    # lo que paga un anuncio forzado frente a uno con recompensa (TopOn H1 2025, casual)
)
OBJETIVO = {1: 0.30, 7: 0.065, 30: 0.017}  # GameAnalytics 2026, cuartil superior (datos 2025)
DIAS = 90


def curva(t, r1, b):
    return r1 * np.power(t, -b)


def riesgo_base(r1, b, dias=DIAS):
    """Probabilidad de abandono en el paso t (t=1..dias) para m=1, M=1."""
    t = np.arange(1, dias + 1, dtype=float)
    R = curva(t, r1, b)
    q = np.empty(dias)
    q[0] = 1 - r1
    q[1:] = 1 - R[1:] / R[:-1]
    return q


def retencion_esperada(r1, b, dias=DIAS):
    """Retención agregada esperada de la cohorte sin palancas (cálculo exacto, sin azar)."""
    q = riesgo_base(r1, b, dias)
    sup = np.cumprod(1 - np.clip(np.outer(SEG["m_abandono"], q), 0, 1), axis=1)
    return SEG["cuota"] @ sup  # índice d-1 = día d


def calibrar(objetivo=OBJETIVO):
    dias = np.array(list(objetivo))
    y = np.array(list(objetivo.values()))
    def resid(x):
        r = retencion_esperada(x[0], x[1])
        return np.log(r[dias - 1]) - np.log(y)
    sol = least_squares(resid, x0=[0.3, 0.84], bounds=([0.01, 0.01], [0.99, 3]))
    return sol.x


def lognormal(rng, media, n):
    media = np.asarray(media, dtype=float)
    mu = np.log(np.maximum(media, 1e-12)) - SIGMA_LOGNORMAL**2 / 2
    return np.where(media > 0, rng.lognormal(mu, SIGMA_LOGNORMAL, n), 0.0)


# ---------- Generador aleatorio basado en contador (compartido con el motor TypeScript) ----------
# Cada número depende solo de (semilla, flujo, jugador, día). Así el motor TypeScript genera
# exactamente los mismos números sin tener que sortear para jugadores que ya abandonaron,
# y las comparaciones entre escenarios usan números aleatorios comunes por construcción.
_M32 = np.uint64(0xFFFFFFFF)
FLUJO = dict(segmento=0, presup_a=1, presup_b=2, abandono=3, tienda=4, pase=5, gacha=6, ticket_a=7, ticket_b=8)


def _imul(a, b):
    return (a.astype(np.uint64) * np.uint64(b)) & _M32


def _fmix32(h):
    h = h.astype(np.uint64)
    h ^= h >> np.uint64(16)
    h = _imul(h, 0x85EBCA6B)
    h ^= h >> np.uint64(13)
    h = _imul(h, 0xC2B2AE35)
    h ^= h >> np.uint64(16)
    return h


def hash_u32(semilla, flujo, jugador, dia):
    jugador = np.asarray(jugador, dtype=np.uint64)
    h = _fmix32(np.full(jugador.shape, (semilla ^ 0x9E3779B9) & 0xFFFFFFFF, dtype=np.uint64))
    h = _fmix32(h ^ _imul(np.full(jugador.shape, flujo + 1, dtype=np.uint64), 0x85EBCA77))
    h = _fmix32(h ^ _imul(jugador + np.uint64(1), 0xC2B2AE3D))
    h = _fmix32(h ^ _imul(np.full(jugador.shape, dia + 1, dtype=np.uint64), 0x27D4EB2F))
    return h


def uniforme(semilla, flujo, jugador, dia):
    """Uniforme en [0, 1)."""
    return hash_u32(semilla, flujo, jugador, dia).astype(np.float64) / 4294967296.0


def normal(semilla, flujo_a, flujo_b, jugador, dia):
    """Normal estándar por Box-Muller."""
    u1 = (hash_u32(semilla, flujo_a, jugador, dia).astype(np.float64) + 0.5) / 4294967296.0
    u2 = uniforme(semilla, flujo_b, jugador, dia)
    return np.sqrt(-2.0 * np.log(u1)) * np.cos(2.0 * np.pi * u2)


class _Sorteos:
    """Fuente de números aleatorios: 'numpy' (PCG64, la del notebook) o 'hash' (idéntica al motor TS)."""
    def __init__(self, modo, semilla, n):
        self.modo, self.semilla, self.n = modo, semilla, n
        self.jug = np.arange(n, dtype=np.uint64)
        if modo == "numpy":
            self.rng_seg, self.rng_ab, self.rng = (np.random.default_rng([semilla, i]) for i in range(3))

    def segmento(self):
        return self.rng_seg.random(self.n) if self.modo == "numpy" else uniforme(self.semilla, FLUJO["segmento"], self.jug, 0)

    def presupuesto(self, media):
        if self.modo == "numpy":
            return lognormal(self.rng_seg, media, self.n)
        z = normal(self.semilla, FLUJO["presup_a"], FLUJO["presup_b"], self.jug, 0)
        return np.where(media > 0, media * np.exp(SIGMA_LOGNORMAL * z - SIGMA_LOGNORMAL**2 / 2), 0.0)

    def abandono(self, t):
        return self.rng_ab.random(self.n) if self.modo == "numpy" else uniforme(self.semilla, FLUJO["abandono"], self.jug, t)

    def del_dia(self, t):
        """u_tienda, u_pase, u_gacha, z_ticket para todos los jugadores el día t."""
        if self.modo == "numpy":
            r = self.rng
            return r.random(self.n), r.random(self.n), r.random(self.n), r.standard_normal(self.n)
        s, j = self.semilla, self.jug
        return (uniforme(s, FLUJO["tienda"], j, t), uniforme(s, FLUJO["pase"], j, t),
                uniforme(s, FLUJO["gacha"], j, t), normal(s, FLUJO["ticket_a"], FLUJO["ticket_b"], j, t))


def seg_modificado(campo=None, factor=1.0):
    """Copia de SEG con un campo multiplicado en los segmentos pagadores.
    campo='cuota' escala las cuotas de pagadores y reajusta la de no pagadores."""
    nuevo = {k: v.copy() for k, v in SEG.items()}
    if campo == "cuota":
        nuevo["cuota"][1:] *= factor
        nuevo["cuota"][0] = 1 - nuevo["cuota"][1:].sum()
    elif campo == "m_abandono":  # acerca o aleja de 1 la ventaja de retención de los pagadores
        nuevo["m_abandono"][1:] = 1 - (1 - nuevo["m_abandono"][1:]) * factor
    elif campo:
        nuevo[campo] = nuevo[campo] * np.where(np.arange(4) > 0, factor, 1)
    return nuevo


def simular(r1, b, palancas=None, n=10_000, dias=DIAS, semilla=0, seg_params=None, efectos=None, aleatorio="numpy"):
    pl = {**PALANCAS_DEFECTO, **(palancas or {})}
    ef = {**EFECTOS, **(efectos or {})}
    SEG = seg_params or globals()["SEG"]
    # flujos aleatorios separados: así, al cambiar una palanca de gasto, los sorteos de
    # abandono no cambian (números aleatorios comunes) y las comparaciones tienen menos ruido
    sorteos = _Sorteos(aleatorio, semilla, n)
    seg = np.searchsorted(np.cumsum(SEG["cuota"]), sorteos.segmento(), side="right").clip(0, 3)
    m = SEG["m_abandono"][seg]
    presupuesto_mes = sorteos.presupuesto(SEG["presup_gacha"][seg])
    restante = presupuesto_mes.copy()
    coste_esperado = pl["gacha_coste"] * (1 - (1 - pl["gacha_p"]) ** pl["gacha_pity"]) / pl["gacha_p"]
    q_base = riesgo_base(r1, b, dias)

    activo = np.ones(n, bool)
    ha_pagado = np.zeros(n, bool)
    gacha_hasta = np.zeros(n, int)       # día hasta el que dura el efecto gacha
    gacha_mult = np.ones(n)
    pase_temporada = np.full(n, -1)      # temporada en la que tiene pase
    pase_decidido = np.full(n, -1)       # temporada en la que ya decidió
    ingresos = {k: np.zeros(dias) for k in ["tienda", "gacha", "pase", "anuncios"]}
    ingresos_seg = np.zeros((4, 4))      # fuente x segmento
    retencion = np.zeros(dias)

    vistas = np.minimum(pl["ads_tope"], SEG["ads_tolera"][seg])
    ads_de_mas = np.maximum(0, pl["ads_tope"] - SEG["ads_tolera"][seg])
    p_tienda = SEG["p_compra"][seg] * pl["precio"] ** (-SEG["elasticidad"][seg])
    ticket_medio = SEG["ticket"][seg] * pl["precio"]
    p_pase = np.clip(SEG["p_pase"][seg] * (pl["pase_precio"] / 10) ** -1 * pl["pase_valor"] ** 0.5, 0, 1)

    for t in range(1, dias + 1):
        temporada = (t - 1) // pl["pase_dias"]
        # 1. multiplicador de abandono
        # la presión de anuncios solo cuenta desde el día 2 (el día 1 aún no ha visto anuncios)
        # los anuncios forzados cuentan como no tolerados y desaparecen con la primera compra
        forzados = np.where(ha_pagado, 0, pl["ads_forzados"])
        M = 1 + ef["ads_presion"] * (ads_de_mas + forzados) if t >= 2 else np.ones(n)
        M *= np.where(gacha_hasta >= t, gacha_mult, 1.0)
        M *= np.where(pase_temporada == temporada, ef["pase_activo"], 1.0)
        # 2. abandono
        q = np.clip(q_base[t - 1] * m * M, 0, 1)
        activo &= sorteos.abandono(t) >= q
        retencion[t - 1] = activo.mean()
        idx = np.flatnonzero(activo)
        # sorteos de tamaño fijo (n) cada día: cada jugador conserva sus números aunque cambien las palancas
        u_tienda, u_pase, u_gacha, z_ticket = sorteos.del_dia(t)
        s = seg[idx]
        # 3a. anuncios
        r_ads = (vistas[idx] + forzados[idx] * ef["ads_forzado_valor"]) * pl["ads_ecpm"] / 1000
        ingresos["anuncios"][t - 1] = r_ads.sum()
        np.add.at(ingresos_seg[3], s, r_ads)
        # 3b. tienda
        compra = u_tienda[idx] < p_tienda[idx]
        ic = idx[compra]
        gasto = ticket_medio[ic] * np.exp(SIGMA_LOGNORMAL * z_ticket[ic] - SIGMA_LOGNORMAL**2 / 2)
        ingresos["tienda"][t - 1] = gasto.sum()
        np.add.at(ingresos_seg[0], seg[ic], gasto)
        ha_pagado[ic] = True
        # 3c. pase de batalla (primer día activo de cada temporada)
        decide = idx[pase_decidido[idx] < temporada]
        pase_decidido[decide] = temporada
        compra_p = decide[u_pase[decide] < p_pase[decide]]
        pase_temporada[compra_p] = temporada
        ingresos["pase"][t - 1] = compra_p.size * pl["pase_precio"]
        np.add.at(ingresos_seg[2], seg[compra_p], pl["pase_precio"])
        ha_pagado[compra_p] |= True
        # 3d. gacha (día de inicio de banner)
        if (t - 1) % ef["presupuesto_dias"] == 0:
            restante = presupuesto_mes.copy()
        if (t - 1) % pl["gacha_cada"] == 0:
            jug = idx[restante[idx] >= pl["gacha_coste"]]
            K = np.ceil(np.log1p(-u_gacha[jug]) / np.log1p(-pl["gacha_p"]))  # geométrica por inversión
            K = np.minimum(np.maximum(K, 1), pl["gacha_pity"])
            coste_obj = K * pl["gacha_coste"]
            max_tiradas = np.floor(restante[jug] / pl["gacha_coste"])
            persigue = restante[jug] >= ef["gacha_umbral_persigue"] * coste_esperado
            exito = coste_obj <= restante[jug]
            gasto = np.where(exito, coste_obj, max_tiradas * pl["gacha_coste"])
            restante[jug] -= gasto
            ingresos["gacha"][t - 1] = gasto.sum()
            np.add.at(ingresos_seg[1], seg[jug], gasto)
            ha_pagado[jug[gasto > 0]] = True
            # éxito: efecto positivo para todos; fracaso: frustración solo para quien perseguía el premio
            afectado = exito | persigue
            gacha_hasta[jug[afectado]] = t + ef["gacha_dias"]
            gacha_mult[jug[afectado]] = np.where(exito[afectado], ef["gacha_exito"], ef["gacha_fracaso"])

    total = sum(v.sum() for v in ingresos.values())
    compras = total - ingresos["anuncios"].sum()
    pagadores = ha_pagado.sum()
    return dict(
        retencion=retencion,
        conversion=pagadores / n,
        arpu=total / n,
        arppu=compras / max(pagadores, 1),
        ltv90=total / n,
        ingresos_fuente={k: v.sum() / n for k, v in ingresos.items()},
        ingresos_seg=ingresos_seg / n,
        cuota_real=np.bincount(seg, minlength=4) / n,
    )


def monte_carlo(r1, b, palancas=None, runs=50, n=10_000, seg_params=None, efectos=None, aleatorio="numpy"):
    return [simular(r1, b, palancas, n=n, semilla=s, seg_params=seg_params, efectos=efectos, aleatorio=aleatorio)
            for s in range(runs)]


if __name__ == "__main__":
    import time
    r1, b = calibrar()
    print("calibrado", r1, b, retencion_esperada(r1, b)[[0, 6, 29]])
    t0 = time.time()
    res = monte_carlo(r1, b)
    print("tiempo", time.time() - t0)
    for k in ["conversion", "arpu", "arppu"]:
        v = np.array([r[k] for r in res]); print(k, np.percentile(v, [10, 50, 90]))
    ret = np.array([r["retencion"] for r in res])
    print("D1 D7 D30", np.median(ret[:, [0, 6, 29]], axis=0))
    for k in ["tienda", "gacha", "pase", "anuncios"]:
        print(k, np.median([r["ingresos_fuente"][k] for r in res]))
    seg = np.median([r["ingresos_seg"].sum(0) for r in res], axis=0)
    print("ingreso por segmento", seg, seg / seg.sum())
