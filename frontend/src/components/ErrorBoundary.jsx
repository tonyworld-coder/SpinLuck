import { Component } from "react";
import { Link } from "react-router-dom";
import BrandLogo from "./BrandLogo";
import { Sentry } from "../utils/initSentry";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("SpinLuck UI error:", error, info);
    if (import.meta.env.VITE_SENTRY_DSN) {
      Sentry.captureException(error, { extra: { componentStack: info.componentStack } });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gray-50 dark:bg-slate-900 text-center">
          <BrandLogo size="lg" className="justify-center mb-6" />
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">
            Something went wrong
          </h1>
          <p className="text-gray-600 dark:text-slate-400 mt-2 max-w-md text-sm">
            This page hit an unexpected error. Reload or go back to the dashboard.
          </p>
          <div className="flex flex-wrap gap-3 mt-6 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700"
            >
              Reload
            </button>
            <Link
              to="/dashboard"
              className="border border-gray-300 dark:border-slate-600 px-5 py-2.5 rounded-xl font-semibold hover:bg-gray-100 dark:hover:bg-slate-800"
              onClick={() => this.setState({ hasError: false })}
            >
              Dashboard
            </Link>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
