"""Axisymmetric finite-volume Laplace solver for the guard-ring fixture.

Geometry (mm), z up:
  z = -tb      LO board back guard plane, radius rb (0 V)
  -tb < z < 0  FR-4 (er 4.4), radius rb
  z = 0        LO electrode r <= re (0 V, measured), gap, guard ring re+g .. rb (0 V)
  0 < z < t    sample / air (er_s, everywhere between the boards out to rb, air outside)
  z = t        HI electrode r <= rhi (1 V); HI border guard from rhi+gh .. rb (0 V)
  t < z < t+tb FR-4, radius rb
  z = t+tb     HI board back guard plane, radius rb (0 V)
  far boundary of the box at 0 V.
Returns the HI-to-LO mutual capacitance in pF.
"""
import json
import sys

import numpy as np
import pyamg
import scipy.sparse as sp

E0 = 8.8541878128e-3  # pF/mm


def solve(t, re=25.0, g=0.5, w=30.0, border=0.5, gh=0.5, tb=1.5, h=0.125, er_s=1.0, er_b=4.4, far=40.0):
    rb = re + g + w
    rhi = rb - border
    R = rb + far
    zmin, zmax = -tb - far, t + tb + far
    nr = int(round(R / h)) + 1
    nz = int(round((zmax - zmin) / h)) + 1
    r = np.arange(nr) * h
    z = zmin + np.arange(nz) * h
    j0 = int(round((0 - zmin) / h)); jt = int(round((t - zmin) / h))
    jb0 = int(round((-tb - zmin) / h)); jbt = int(round((t + tb - zmin) / h))
    # permittivity of cells (i+1/2, j+1/2)
    rc = (np.arange(nr - 1) + 0.5) * h
    zc = zmin + (np.arange(nz - 1) + 0.5) * h
    RC, ZC = np.meshgrid(rc, zc, indexing='ij')
    eps = np.ones_like(RC)
    inb = RC < rb
    eps[inb & (ZC > -tb) & (ZC < 0)] = er_b
    eps[inb & (ZC > t) & (ZC < t + tb)] = er_b
    eps[inb & (ZC > 0) & (ZC < t)] = er_s
    # conductances
    # radial link (i,j)-(i+1,j): area 2*pi*r_{i+1/2} * (dz/2 above + dz/2 below), averaged eps of the two cells
    epad = np.pad(eps, ((0, 0), (1, 1)), constant_values=1.0)  # shape (nr-1, nz+1)
    e_r = 0.5 * (epad[:, :-1] + epad[:, 1:])  # (nr-1, nz)
    Gr = e_r * 2 * np.pi * rc[:, None] * h / h
    # axial link (i,j)-(i,j+1): area of annulus around node i, eps avg of cells left/right
    epad2 = np.pad(eps, ((1, 1), (0, 0)), constant_values=1.0)  # (nr+1, nz-1)
    wl = np.zeros(nr); wr = np.zeros(nr)
    # annulus area split into left half (r_{i-1/2}..r_i) and right half (r_i..r_{i+1/2})
    ri = r
    rl = np.maximum(ri - h / 2, 0); rr = ri + h / 2
    al = np.pi * (ri ** 2 - rl ** 2); ar = np.pi * (rr ** 2 - ri ** 2)
    Gz = (epad2[:-1, :] * al[:, None] + epad2[1:, :] * ar[:, None]) / h  # (nr, nz-1)
    Gz[-1, :] = epad2[-2, :] * al[-1] / h
    # fixed nodes
    N = nr * nz
    idx = lambda i, j: i * nz + j
    fixed = np.zeros((nr, nz), bool); val = np.zeros((nr, nz))
    fixed[-1, :] = True; fixed[:, 0] = True; fixed[:, -1] = True
    ib = r <= rb + 1e-9
    lo = r <= re + 1e-9
    guard = (r >= re + g - 1e-9) & ib
    fixed[lo, j0] = True; fixed[guard, j0] = True
    fixed[ib, jb0] = True; fixed[ib, jbt] = True
    hi = r <= rhi + 1e-9
    hig = (r >= rhi + gh - 1e-9) & ib
    fixed[hi, jt] = True; val[hi, jt] = 1.0
    fixed[hig, jt] = True
    # assemble
    rows, cols, data = [], [], []
    I, J = np.meshgrid(np.arange(nr - 1), np.arange(nz), indexing='ij')
    a = (I * nz + J).ravel(); b = ((I + 1) * nz + J).ravel(); gv = Gr.ravel()
    I2, J2 = np.meshgrid(np.arange(nr), np.arange(nz - 1), indexing='ij')
    a2 = (I2 * nz + J2).ravel(); b2 = (I2 * nz + J2 + 1).ravel(); gv2 = Gz.ravel()
    A_ = np.concatenate([a, a2]); B_ = np.concatenate([b, b2]); G_ = np.concatenate([gv, gv2])
    L = sp.coo_matrix((np.concatenate([G_, G_, -G_, -G_]),
                       (np.concatenate([A_, B_, A_, B_]), np.concatenate([A_, B_, B_, A_]))), shape=(N, N)).tocsr()
    fx = fixed.ravel(); fr = ~fx; v = val.ravel()
    Lff = L[fr][:, fr]; Lfx = L[fr][:, fx]
    rhs = -Lfx @ v[fx]
    ml = pyamg.smoothed_aggregation_solver(Lff.tocsr(), symmetry='symmetric')
    x = ml.solve(rhs, tol=1e-11, accel='cg', maxiter=400)
    phi = v.copy(); phi[fr] = x
    q = L @ phi  # net charge (in eps0 units) on each node
    lo_nodes = np.zeros((nr, nz), bool); lo_nodes[lo, j0] = True
    Q = -q[lo_nodes.ravel()].sum()
    return Q * E0


if __name__ == '__main__':
    print(json.dumps(solve(*[float(a) for a in sys.argv[1:2]])))
