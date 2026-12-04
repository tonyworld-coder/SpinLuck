import ThemeToggle from "./ThemeToggle";

export default function AuthShell({ children }) {
  return (
    <div className="auth-shell min-h-screen flex items-center justify-center px-4 py-10 relative">
      <ThemeToggle variant="auth" className="fixed top-4 right-4 z-20 sm:top-6 sm:right-6" />
      {children}
    </div>
  );
}
