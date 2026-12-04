export default function IdleSessionModal({ open, onStay, onLogout }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50">
      <div
        className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-sm w-full p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="idle-session-title"
      >
        <h2 id="idle-session-title" className="text-lg font-bold">
          Still there?
        </h2>
        <p className="text-sm text-gray-600 dark:text-slate-300 mt-2">
          You have been inactive. Your session will end soon unless you stay signed in.
        </p>
        <div className="flex flex-col gap-2 mt-6">
          <button
            type="button"
            onClick={onStay}
            className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700"
          >
            Stay signed in
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full text-gray-600 dark:text-slate-400 py-2 text-sm hover:underline"
          >
            Sign out now
          </button>
        </div>
      </div>
    </div>
  );
}
