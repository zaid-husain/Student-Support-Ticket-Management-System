import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, FileQuestion } from "lucide-react";

export const ForbiddenPage: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
    <div className="text-center max-w-md bg-white p-8 rounded-xl border border-slate-200 shadow-sm">
      <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-3" />
      <h1 className="text-xl font-bold text-slate-900">403 — Access Denied</h1>
      <p className="text-sm text-slate-600 mt-2">
        You do not have permission to view this page.
      </p>
      <Link
        to="/"
        className="mt-5 inline-block px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
      >
        Return Home
      </Link>
    </div>
  </div>
);

export const NotFoundPage: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
    <div className="text-center max-w-md bg-white p-8 rounded-xl border border-slate-200 shadow-sm">
      <FileQuestion className="w-12 h-12 text-slate-400 mx-auto mb-3" />
      <h1 className="text-xl font-bold text-slate-900">404 — Page Not Found</h1>
      <p className="text-sm text-slate-600 mt-2">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="mt-5 inline-block px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
      >
        Return Home
      </Link>
    </div>
  </div>
);
