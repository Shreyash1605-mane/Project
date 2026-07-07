"""Time-series forecasting for production / telemetry using linear regression."""
from __future__ import annotations

import numpy as np
from sklearn.linear_model import LinearRegression


def forecast_series(values: list[float], horizon: int = 12) -> list[float]:
    """Forecast the next `horizon` points from a 1-D series.

    Fits a linear trend with mild mean-reversion. Falls back to naive
    persistence when there is insufficient history.
    """
    arr = np.asarray(values, dtype=float)
    if arr.size == 0:
        return [0.0] * horizon
    if arr.size < 5:
        return [float(arr[-1])] * horizon

    x = np.arange(arr.size).reshape(-1, 1)
    model = LinearRegression().fit(x, arr)
    future_x = np.arange(arr.size, arr.size + horizon).reshape(-1, 1)
    preds = model.predict(future_x)

    # Blend trend with recent mean to avoid runaway extrapolation.
    recent_mean = float(np.mean(arr[-min(10, arr.size):]))
    blended = 0.7 * preds + 0.3 * recent_mean
    return [round(float(v), 2) for v in blended]
