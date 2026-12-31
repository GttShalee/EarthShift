import unittest
import numpy as np
from .model import MASK, Z, capacity, rollout, step, storm


class Checks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with np.load('results/weights.npz') as weights:
            cls.model = weights['w'], weights['beta']

    def test_dry(self):
        self.assertFalse(rollout([0]*60, model=self.model).any())

    def test_balance(self):
        for model in (None, self.model):
            for upgrade in (False, True):
                h = np.zeros_like(Z)
                for rain in storm(106, 180):
                    expected = (np.maximum(0, h+rain/60-capacity(upgrade))*MASK).sum()
                    h = step(h, rain, upgrade, model)
                    self.assertAlmostEqual(h.sum(), expected, places=7)
                    self.assertGreaterEqual(h.min(), 0)
                    self.assertFalse(h[~MASK].any())

    def test_rollout(self):
        rain = storm(103, 110)
        for upgrade in (False, True):
            truth = rollout(rain, upgrade=upgrade)[-1]
            pred = rollout(rain, upgrade=upgrade, model=self.model)[-1]
            self.assertLess(abs(pred-truth)[MASK].mean(), 1)
