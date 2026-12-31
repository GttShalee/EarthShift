"""All depths in mm. One step = one minute. Grid cells are 2 m square."""
import numpy as np

Y, X = np.indices((24, 36))
# Buildings are impermeable obstacles. Roof runoff is outside the domain.
MASK = ~(((X >= 4) & (X < 14) & (Y >= 4) & (Y < 9)) |
         ((X >= 23) & (X < 32) & (Y >= 5) & (Y < 11)))
Z = .85*(X-17)**2 + 1.1*(Y-16)**2 + 9*np.sin(X*.7)
EDGES = []
for axis in (0, 1):
    i = np.flatnonzero(MASK & np.roll(MASK, -1, axis) &
                       ((Y < 23) if axis == 0 else (X < 35)))
    EDGES.append((i, i + (36 if axis == 0 else 1)))
A, B = np.hstack(EDGES)


def capacity(upgrade):
    green = (X < 3) | (Y < 3) | (Y >= 21)
    if upgrade:
        green |= (X >= 14) & (X <= 21)
    return (10 + 15*upgrade + np.where(green, 45, 2))/60


def features(depth, head):
    return np.stack((head/(depth+head+1e-9), depth/(depth+30)), axis=-1)


def basis(x, w):
    return np.tanh(x @ w[:2] + w[2])


def fit(samples):
    data = np.vstack(samples)
    x, target = data[:, :2], data[:, 2]
    w = np.random.default_rng(42).normal(size=(3, 32))*3
    h = basis(x, w)
    beta = np.linalg.solve(h.T @ h + .001*np.eye(32), h.T @ target)
    return w, beta


def step(h, rain, upgrade=False, model=None, samples=None, local=False, linear=False):
    wet = np.maximum(0, h + rain/60 - capacity(upgrade))*MASK
    if local:
        return wet
    surface = (wet + Z).ravel()
    delta = surface[A] - surface[B]
    depth = wet.ravel()[np.where(delta >= 0, A, B)]
    head = abs(delta)
    if linear:
        flux = np.minimum(.24*depth, .22*head)
    elif model is None:
        # Synthetic teacher. Four outgoing edges can remove at most 96%.
        flux = np.minimum(.24*depth, .22*head*np.sqrt(depth/(depth+12)))
        if samples is not None:
            keep = depth > .01
            samples.append(np.column_stack((features(depth[keep], head[keep]),
                                             flux[keep]/depth[keep])))
    else:
        w, beta = model
        fraction = basis(features(depth, head), w) @ beta
        flux = depth*np.clip(fraction, 0, .24)
    signed = np.sign(delta)*flux
    change = np.bincount(B, signed, h.size)-np.bincount(A, signed, h.size)
    return wet + change.reshape(h.shape)


def storm(seed, peak):
    knots = np.random.default_rng(seed).uniform(.25, 1, 7)
    knots[3] = 1
    return peak*np.interp(np.arange(60), np.linspace(0, 59, 7), knots)


def rollout(rain, **kwargs):
    states = [np.zeros_like(Z)]
    for intensity in rain:
        states.append(step(states[-1], intensity, **kwargs))
    return np.array(states)
