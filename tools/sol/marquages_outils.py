"""Tronçon déporté : partagé par marquages.py et mobilier.py."""
import numpy as np
class Axe:
    """tronçon déporté : point et direction à l'abscisse s, décalage latéral d (droite > 0)"""
    def __init__(s, v): s.v = v; s.L = v['st'][-1]
    def __call__(s, q, d=0.0):
        v = s.v; f = lambda a: np.interp(a, v['st'], v['XZ'][:, 0]), ; x = lambda a: np.array([np.interp(a, v['st'], v['XZ'][:, 0]), np.interp(a, v['st'], v['XZ'][:, 1])])
        a, b = x(max(q - .6, 0)), x(min(q + .6, s.L)); t = (b - a) / (np.hypot(*(b - a)) or 1); return x(q) + np.array([-t[1], t[0]]) * d, t
    def w(s, q, c): return float(np.interp(q, s.v['st'], s.v['w'][c]))
    def pk(s, q, c): return float(np.interp(q, s.v['st'], s.v['pkw'][c][0])) if c in s.v.get('pkw', {}) else 0.
