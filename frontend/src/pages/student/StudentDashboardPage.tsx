import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PlusCircle, ArrowRight } from "lucide-react";
import { getStudentDashboard } from "../../services/ticketService";
import { parseApiError } from "../../services/api";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badges";
import { LoadingSkeleton, ErrorState, EmptyState } from "../../components/ui/FeedbackStates";

export const StudentDashboardPage: React.FC = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["dashboard", "student"],
    queryFn: getStudentDashboard,
    staleTime: 30_000,
  });

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (error) {
    return (
      <ErrorState
        message={parseApiError(error).message}
        onRetry={() => refetch()}
      />
    );
  }

  const counts = data?.counts || {};
  const recentTickets = data?.recentTickets || [];

  const statCards = [
    { label: "Total Tickets", value: counts.total ?? 0, filter: "" },
    { label: "New", value: counts.New ?? 0, filter: "New" },
    { label: "In Progress", value: counts["In Progress"] ?? 0, filter: "In Progress" },
    { label: "Awaiting You", value: counts["Awaiting Student"] ?? 0, filter: "Awaiting Student" },
    { label: "Resolved", value: counts.Resolved ?? 0, filter: "Resolved" },
    { label: "Closed", value: counts.Closed ?? 0, filter: "Closed" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Dashboard</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track your support requests and stay updated on responses
          </p>
        </div>
        <Link
          to="/student/tickets/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-sm"
        >
          <PlusCircle className="w-4 h-4" />
          Create Ticket
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={
              card.filter
                ? `/student/tickets?status=${encodeURIComponent(card.filter)}`
                : "/student/tickets"
            }
            className="bg-white rounded-xl border border-slate-200 p-4 hover:border-indigo-300 transition-colors"
          >
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{card.value}</p>
          </Link>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Recent Tickets
          </h2>
          <Link
            to="/student/tickets"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
          >
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {recentTickets.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No tickets yet"
              description="Submit your first support ticket if you need assistance from any department."
              action={
                <Link
                  to="/student/tickets/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700"
                >
                  Create Ticket
                </Link>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {recentTickets.map((t) => (
              <Link
                key={t._id}
                to={`/student/tickets/${t._id}`}
                className="block px-5 py-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-semibold text-indigo-600">
                        {t.reference}
                      </span>
                      <StatusBadge status={t.status} />
                      <PriorityBadge priority={t.priority} />
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1 truncate">
                      {t.subject}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {t.department} · {t.category} · Updated{" "}
                      {new Date(t.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="text-xs text-slate-500 shrink-0">
                    {t.assignedTo ? `Assigned: ${t.assignedTo.name}` : "Unassigned"}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
