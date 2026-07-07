"""Remaining Useful Life (RUL) estimation and predictive-maintenance logic.

A lightweight hybrid physics + data model: sensor degradation signals feed a
linear wear model to estimate remaining days, and a logistic function maps the
resulting health score to a failure probability.
"""
from __future__ import annotations

import math

# Relative weight of each metric toward degradation.
_METRIC_WEIGHTS = {
    "temperature": 0.30,
    "vibration": 0.35,
    "pressure": 0.15,
    "power": 0.10,
    "rpm": 0.10,
}


def _normalized_stress(metric: str, value: float, nominal: float, crit: float) -> float:
    """0 = nominal, 1 = at critical threshold. Clamped to [0, 1.5]."""
    span = max(crit - nominal, 1e-6)
    return max(0.0, min(1.5, (value - nominal) / span))


def health_from_sensors(sensor_readings: list[dict]) -> float:
    """Compute a 0-100 health score from the latest reading per sensor.

    Each item: {metric, value, nominal, crit_threshold}
    """
    if not sensor_readings:
        return 100.0
    weighted = 0.0
    total_weight = 0.0
    for r in sensor_readings:
        w = _METRIC_WEIGHTS.get(r["metric"], 0.1)
        stress = _normalized_stress(r["metric"], r["value"], r["nominal"], r["crit_threshold"])
        weighted += w * stress
        total_weight += w
    avg_stress = weighted / total_weight if total_weight else 0.0
    return round(max(0.0, 100.0 * (1.0 - avg_stress)), 1)


def estimate_rul(health_score: float, base_life_days: float = 180.0) -> float:
    """Map health score to remaining useful life in days (non-linear decay)."""
    frac = max(0.0, health_score / 100.0)
    # Health decays faster near end-of-life -> use a power curve.
    return round(base_life_days * (frac ** 1.6), 1)


def failure_probability(health_score: float) -> float:
    """Logistic mapping: low health -> high 30-day failure probability."""
    x = (55.0 - health_score) / 12.0
    return round(1.0 / (1.0 + math.exp(-x)), 3)


def recommend_action(health_score: float, rul_days: float) -> str:
    if health_score >= 85:
        return "No action needed. Continue routine monitoring."
    if health_score >= 70:
        return "Schedule inspection within the next maintenance window."
    if health_score >= 50:
        return f"Plan preventive maintenance within {max(1, int(rul_days))} days."
    return "Immediate maintenance required - high failure risk. Consider taking asset offline."
