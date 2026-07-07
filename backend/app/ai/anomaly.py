"""Anomaly detection for sensor telemetry.

Uses an IsolationForest when enough history is available and falls back to a
robust z-score (median absolute deviation) rule for short series. Explainable
outputs are returned so the UI can surface *why* a point is anomalous.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from sklearn.ensemble import IsolationForest


@dataclass
class AnomalyResult:
    index: int
    value: float
    score: float
    reason: str


class AnomalyDetector:
    def __init__(self, contamination: float = 0.05) -> None:
        self.contamination = contamination

    def fit_predict(self, values: list[float]) -> list[AnomalyResult]:
        arr = np.asarray(values, dtype=float)
        if arr.size == 0:
            return []
        if arr.size < 20:
            return self._mad_rule(arr)
        return self._isolation_forest(arr)

    def _isolation_forest(self, arr: np.ndarray) -> list[AnomalyResult]:
        model = IsolationForest(contamination=self.contamination, random_state=42)
        x = arr.reshape(-1, 1)
        labels = model.fit_predict(x)
        scores = -model.score_samples(x)  # higher = more anomalous
        mean = float(np.mean(arr))
        results: list[AnomalyResult] = []
        for i, (label, score) in enumerate(zip(labels, scores, strict=False)):
            if label == -1:
                direction = "above" if arr[i] > mean else "below"
                results.append(
                    AnomalyResult(
                        index=i,
                        value=float(arr[i]),
                        score=float(score),
                        reason=f"Value {arr[i]:.2f} is {direction} normal operating range (mean {mean:.2f}).",
                    )
                )
        return results

    def _mad_rule(self, arr: np.ndarray) -> list[AnomalyResult]:
        median = float(np.median(arr))
        mad = float(np.median(np.abs(arr - median))) or 1e-9
        results: list[AnomalyResult] = []
        for i, v in enumerate(arr):
            z = 0.6745 * (v - median) / mad
            if abs(z) > 3.5:
                direction = "above" if v > median else "below"
                results.append(
                    AnomalyResult(
                        index=i,
                        value=float(v),
                        score=float(abs(z)),
                        reason=f"Value {v:.2f} deviates {abs(z):.1f}σ {direction} median {median:.2f}.",
                    )
                )
        return results


def detect_anomalies(values: list[float], contamination: float = 0.05) -> list[AnomalyResult]:
    return AnomalyDetector(contamination).fit_predict(values)
