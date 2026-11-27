import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, AlertTriangle, Inbox, RotateCcw } from "lucide-react";
import { getStaffDashboard } from "../../services/ticketService";
import { parseApiError } from "../../services/api";
import { LoadingSkeleton, ErrorState } from "../../components/ui/FeedbackStates";

export const StaffDashboardPage: React.FC = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard", "staff"],
    queryFn: getStaffDashboard,
    staleTime: 30_000,
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;
  if (error) {
    return (
      <ErrorState
        message={parseApiError(error).message}
        onRetry={() => refetch()}
      />
    );
  }

  const c = data?.counts || {};

  const cards = [
    { label: "Total Tickets", value: c.total ?? 0, to: "/staff/tickets", highlight: false },
    { label: "Unassigned", value: c.unassigned ?? 0, to: "/staff/tickets?view=unassigned", highlight: (c.unassigned ?? 0) > 0 },
    { label: "Pending (Active)", value: c.pending ?? 0, to: "/staff/tickets?unresolved=true", highlight: false },
    { label: "Resolved", value: c.Resolved ?? 0, to: "/staff/tickets?status=Resolved", highlight: false },
    { label: "Closed", value: c.Closed ?? 0, to: "/staff/tickets?status=Closed", highlight: false },
    { label: "Urgent Unresolved", value: c.urgent ?? 0, to: "/staff/tickets?priority=Urgent&unresolved=true", highlight: (c.urgent ?? 0) > 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff Dashboard</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Overview of support queue, unassigned tickets, and pending actions
          </p>
        </div>
        <Link
          to="/staff/tickets"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-sm"
        >
          Manage All Tickets
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className={`bg-white rounded-xl border p-4 hover:border-indigo-400 transition-colors ${
              card.highlight ? "border-amber-300 bg-amber-50/30" : "border-slate-200"
            }`}
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{card.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/staff/tickets?view=unassigned"
          className="bg-white rounded-xl border border-slate-200 p-5 hover:border-indigo-300 transition-colors flex items-start gap-3.5"
        >
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700">
            <Inbox className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Unassigned Queue ({c.unassigned ?? 0})
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Review new tickets waiting to be claimed or assigned to staff.
            </p>
          </div>
        </Link>

        <Link
          to="/staff/tickets?priority=Urgent&unresolved=true"
          className="bg-white rounded-xl border border-slate-200 p-5 hover:border-indigo-300 transition-colors flex items-start gap-3.5"
        >
          <div className="p-2.5 rounded-lg bg-red-50 text-red-700">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Urgent Unresolved ({c.urgent ?? 0})
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Prioritize urgent tickets currently open or awaiting replies.
            </p>
          </div>
        </Link>

        <Link
          to="/staff/reopen-requests"
          className="bg-white rounded-xl border border-slate-200 p-5 hover:border-indigo-300 transition-colors flex items-start gap-3.5"
        >
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-700">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Reopening Requests ({c.pendingReopenRequests ?? 0})
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Approve or reject student requests to reopen resolved tickets.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
};
