import React from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="space-y-3 animate-pulse" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="h-14 bg-slate-200/70 rounded-lg border border-slate-200"
      />
    ))}
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="text-center py-12 px-4 bg-white rounded-xl border border-slate-200">
    <Inbox className="w-10 h-10 text-slate-400 mx-auto mb-3" />
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div className="text-center py-10 px-4 bg-red-50/50 rounded-xl border border-red-200">
    <AlertCircle className="w-9 h-9 text-red-500 mx-auto mb-2" />
    <h3 className="text-sm font-semibold text-red-900">Something went wrong</h3>
    <p className="text-sm text-red-700 mt-1">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-50"
      >
        <RefreshCw className="w-4 h-4" />
        Retry
      </button>
    )}
  </div>
);
