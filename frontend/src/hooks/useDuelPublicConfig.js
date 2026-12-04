import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import { mapApiDuelColors } from "../utils/gameConstants";

const DEFAULT_COLORS = [
  { number: 1, name: "Red", color: "#C10020" },
  { number: 2, name: "Blue", color: "#00538A" },
];

const FALLBACK_COLORS = mapApiDuelColors(DEFAULT_COLORS) ?? DEFAULT_COLORS;

export function useDuelPublicConfig({ poll = false } = {}) {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/games/duel/config");
      setConfig(res.data ?? null);
    } catch {
      setConfig(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    if (!poll) {
      return undefined;
    }

    const interval = setInterval(load, 30_000);

    return () => clearInterval(interval);
  }, [load, poll]);

  const visible =
    Boolean(config?.enabled) &&
    Boolean(config?.visible) &&
    Array.isArray(config?.stakes) &&
    config.stakes.length > 0;

  const colors = useMemo(() => {
    const fromApi = mapApiDuelColors(config?.colors);

    return fromApi ?? FALLBACK_COLORS;
  }, [config?.colors]);

  return {
    config,
    loading,
    visible,
    stakes: config?.stakes ?? [100],
    colors,
    reload: load,
  };
}
