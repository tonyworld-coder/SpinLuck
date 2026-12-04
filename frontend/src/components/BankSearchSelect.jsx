import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";

function normalizeQuery(q) {
  return String(q ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export default function BankSearchSelect({
  banks,
  value,
  onChange,
  disabled = false,
  loading = false,
}) {
  const listId = useId();
  const searchRef = useRef(null);
  const [query, setQuery] = useState("");

  const selected = useMemo(
    () => banks.find((b) => b.code === value) ?? null,
    [banks, value],
  );

  const filtered = useMemo(() => {
    const q = normalizeQuery(query);
    if (!q) return banks;
    return banks.filter((b) => normalizeQuery(b.name).includes(q));
  }, [banks, query]);

  useEffect(() => {
    if (!disabled && !loading && banks.length > 0) {
      searchRef.current?.focus();
    }
  }, [disabled, loading, banks.length]);

  const pick = (bank) => {
    onChange(bank);
    setQuery("");
  };

  const clearSelection = () => {
    onChange(null);
    setQuery("");
    searchRef.current?.focus();
  };

  const showListMeta =
    !loading && banks.length > 0 && !selected && normalizeQuery(query) !== "";

  return (
    <div className="hub-field mb-3">
      <label className="hub-field-label" htmlFor={`${listId}-search`}>
        Bank
      </label>

      {selected && (
        <div className="hub-bank-selected">
          <span className="font-semibold truncate">{selected.name}</span>
          <button
            type="button"
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 shrink-0"
            onClick={clearSelection}
            disabled={disabled}
          >
            Change
          </button>
        </div>
      )}

      {!selected && (
        <>
          <div className="hub-bank-search-wrap">
            <Search size={18} className="hub-bank-search-icon" aria-hidden />
            <input
              ref={searchRef}
              id={`${listId}-search`}
              type="search"
              autoComplete="off"
              enterKeyHint="search"
              placeholder={loading ? "Loading banks…" : "Search bank name…"}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={disabled || loading}
              className="hub-bank-search-input"
              aria-controls={`${listId}-list`}
              aria-autocomplete="list"
            />
          </div>

          {showListMeta && (
            <p className="hub-bank-search-meta">
              {filtered.length} match{filtered.length === 1 ? "" : "es"}
            </p>
          )}

          <div id={`${listId}-list`} role="listbox" aria-label="Banks" className="hub-bank-list">
            {loading && (
              <p className="text-sm p-3" style={{ color: "var(--gh-muted)" }}>
                Loading banks…
              </p>
            )}
            {!loading && banks.length === 0 && (
              <p className="text-sm p-3" style={{ color: "var(--gh-muted)" }}>
                No banks loaded. Try again later.
              </p>
            )}
            {!loading && banks.length > 0 && filtered.length === 0 && (
              <p className="text-sm p-3" style={{ color: "var(--gh-muted)" }}>
                No bank matches &quot;{query}&quot;.
              </p>
            )}
            {!loading &&
              filtered.map((bank) => (
                <button
                  key={bank.code}
                  type="button"
                  role="option"
                  aria-selected={value === bank.code}
                  className="hub-bank-list-option"
                  onClick={() => pick(bank)}
                  disabled={disabled}
                >
                  {bank.name}
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
