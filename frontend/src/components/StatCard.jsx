function StatCard({ title, value, alert = false, loading = false }) {
  return (
    <div
      className={`bg-white rounded-2xl shadow-md p-6 relative ${
        alert ? "ring-2 ring-red-400 ring-offset-2" : ""
      }`}
    >
      {alert && !loading && (
        <span
          className="absolute top-4 right-4 flex h-3.5 w-3.5"
          aria-label="Action required"
        >
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500" />
        </span>
      )}

      <p className="text-gray-500 text-sm">{title}</p>

      {loading ? (
        <div className="h-9 w-16 bg-gray-200 rounded-lg mt-2 animate-pulse" />
      ) : (
        <h2 className={`text-3xl font-bold mt-2 ${alert ? "text-red-600" : ""}`}>{value}</h2>
      )}
    </div>
  );
}

export default StatCard;
