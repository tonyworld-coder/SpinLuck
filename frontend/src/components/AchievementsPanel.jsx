import { useEffect, useState } from "react";
import api from "../api/axios";
import { isAdmin } from "../utils/gameConstants";

export default function AchievementsPanel() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (isAdmin()) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await api.get("/community/achievements");
        if (!cancelled) setItems(res.data.achievements ?? []);
      } catch {
        if (!cancelled) setItems([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (isAdmin() || items.length === 0) return null;

  const unlocked = items.filter((a) => a.unlocked_at);
  const locked = items.filter((a) => !a.unlocked_at);

  return (
    <div className="bg-white rounded-2xl shadow p-6 mb-8 border border-gray-100">
      <h2 className="text-lg font-semibold mb-1">Achievements</h2>
      <p className="text-sm text-gray-500 mb-4">
        {unlocked.length} of {items.length} unlocked
      </p>
      <div className="flex flex-wrap gap-2">
        {unlocked.map((a) => (
          <span
            key={a.key}
            title={a.description}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-900 text-sm font-medium border border-indigo-100"
          >
            <span>{a.icon}</span>
            {a.title}
          </span>
        ))}
        {locked.slice(0, 4).map((a) => (
          <span
            key={a.key}
            title={a.description}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 text-gray-400 text-sm border border-gray-200 opacity-70"
          >
            <span>{a.icon}</span>
            ???
          </span>
        ))}
      </div>
    </div>
  );
}
