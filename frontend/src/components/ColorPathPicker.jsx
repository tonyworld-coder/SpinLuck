import { formatHouseLabel, HOUSE_COLORS } from "../utils/gameConstants";

export default function ColorPathPicker({
  stages,
  choices,
  onChange,
  disabledStage = null,
}) {
  const setChoice = (stage, houseNumber) => {
    onChange({ ...choices, [String(stage)]: houseNumber });
  };

  const applySameColor = (houseNumber) => {
    const next = {};
    const total = Number(stages) || 0;
    for (let s = 1; s <= total; s++) {
      next[String(s)] = houseNumber;
    }
    onChange(next);
  };

  const applyRandom = () => {
    const next = {};
    const total = Number(stages) || 0;
    for (let s = 1; s <= total; s++) {
      next[String(s)] = Math.floor(Math.random() * 10) + 1;
    }
    onChange(next);
  };

  const totalStages = Number(stages) || 0;
  const singlePick = totalStages <= 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {!singlePick && (
          <button
            type="button"
            onClick={() => applySameColor(choices["1"] || 1)}
            className="text-sm px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
          >
            Same color all stages
          </button>
        )}
        <button
          type="button"
          onClick={applyRandom}
          className="text-sm px-3 py-1.5 rounded-lg bg-purple-100 text-purple-700 hover:bg-purple-200"
        >
          {singlePick ? "Lucky random color" : "Lucky random"}
        </button>
      </div>

      {Array.from({ length: totalStages }, (_, i) => i + 1).map((stage) => (
        <div key={stage}>
          <p className="text-sm font-medium text-gray-600 mb-2">
            {singlePick ? "Your color" : `Stage ${stage}`}
            {disabledStage === stage && (
              <span className="ml-2 text-xs text-orange-600">(pick open house)</span>
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            {HOUSE_COLORS.map((house) => {
              const selected = choices[String(stage)] === house.number;
              const swatchLabelColor =
                house.number === 4 ? "text-gray-900" : "text-white";

              return (
                <button
                  key={`${stage}-${house.number}`}
                  type="button"
                  title={formatHouseLabel(house.number)}
                  onClick={() => setChoice(stage, house.number)}
                  className={`flex flex-col items-center gap-1 min-w-[3.5rem] ${
                    selected ? "opacity-100" : "opacity-90 hover:opacity-100"
                  }`}
                >
                  <span
                    className={`relative w-11 h-11 rounded-full border-2 transition transform hover:scale-110 ${
                      selected
                        ? "border-gray-900 ring-2 ring-offset-2 ring-gray-400 scale-110"
                        : "border-white shadow"
                    }`}
                    style={{ backgroundColor: house.color }}
                  >
                    <span
                      className={`absolute inset-0 flex items-center justify-center text-[10px] font-bold tracking-wide drop-shadow ${swatchLabelColor}`}
                    >
                      {house.abbrev}
                    </span>
                  </span>
                  <span
                    className={`text-[10px] leading-tight text-center ${
                      selected ? "font-semibold text-gray-900" : "text-gray-600"
                    }`}
                  >
                    {house.name}
                  </span>
                  <span className="text-[9px] text-gray-400 leading-none">
                    House {house.number}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {Number(stages) > 1 && (
        <div className="flex items-center gap-1 flex-wrap p-3 bg-gray-50 rounded-xl">
          <span className="text-xs text-gray-500 mr-1">Your path:</span>
          {Array.from({ length: Number(stages) || 0 }, (_, i) => i + 1).map((stage, idx) => {
            const num = choices[String(stage)];
            const house = HOUSE_COLORS.find((h) => h.number === num);

            return (
              <span key={stage} className="flex items-center gap-1">
                {idx > 0 && <span className="text-gray-400">→</span>}
                <span
                  className="w-5 h-5 rounded-full inline-block border border-white shadow-sm"
                  style={{ backgroundColor: house?.color || "#ccc" }}
                  title={num ? formatHouseLabel(num) : ""}
                />
                {house && (
                  <span className="text-[10px] text-gray-600">{house.abbrev}</span>
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
