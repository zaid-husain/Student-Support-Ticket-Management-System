import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, UserPlus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  getTickets,
  getStaffUsers,
  assignTicket,
  deleteTicket,
} from "../../services/ticketService";
import { parseApiError } from "../../services/api";
import { useAuth } from "../../providers/AuthProvider";
import { DEPARTMENTS, PRIORITIES, STATUSES } from "../../constants";
import { useDebounce } from "../../hooks/useDebounce";
import { StatusBadge, PriorityBadge } from "../../components/ui/Badges";
import {
  LoadingSkeleton,
  EmptyState,
  ErrorState,
} from "../../components/ui/FeedbackStates";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import type { PopulatedUser } from "../../types";

export const StaffTicketsPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const viewParam = searchParams.get("view");
  const statusParam = searchParams.get("status") || "";
  const priorityParam = searchParams.get("priority") || "";
  const unresolvedParam = searchParams.get("unresolved") === "true";

  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState(statusParam);
  const [deptFilter, setDeptFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState(priorityParam);
  const [assignedFilter, setAssignedFilter] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(
    viewParam === "unassigned"
  );
  const [unresolvedOnly, setUnresolvedOnly] = useState(unresolvedParam);
  const [page, setPage] = useState(1);

  // Sync URL view presets when clicking sidebar links
  useEffect(() => {
    setPage(1);
    if (viewParam === "mine" && user) {
      setAssignedFilter(user.id);
      setUnassignedOnly(false);
    } else if (viewParam === "unassigned") {
      setUnassignedOnly(true);
      setAssignedFilter("");
    } else {
      setUnassignedOnly(false);
      setAssignedFilter("");
    }
    setStatusFilter(statusParam);
    setPriorityFilter(priorityParam);
    setUnresolvedOnly(unresolvedParam);
  }, [viewParam, statusParam, priorityParam, unresolvedParam, user]);

  const debouncedSearch = useDebounce(searchInput, 300);

  const { data: staffUsers = [] } = useQuery({
    queryKey: ["staff", "users"],
    queryFn: getStaffUsers,
    staleTime: 5 * 60 * 1000,
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [
      "tickets",
      "staff",
      {
        page,
        status: statusFilter,
        department: deptFilter,
        priority: priorityFilter,
        assignedTo: assignedFilter,
        unassigned: unassignedOnly,
        unresolved: unresolvedOnly,
        search: debouncedSearch,
      },
    ],
    queryFn: ({ signal }) =>
      getTickets(
        {
          page,
          limit: 12,
          status: statusFilter || undefined,
          department: deptFilter || undefined,
          priority: priorityFilter || undefined,
          assignedTo: assignedFilter || undefined,
          unassigned: unassignedOnly || undefined,
          unresolved: unresolvedOnly || undefined,
          search: debouncedSearch || undefined,
        },
        signal
      ),
    staleTime: 15_000,
  });

  const assignMutation = useMutation({
    mutationFn: ({ ticketId, staffId }: { ticketId: string; staffId: string }) =>
      assignTicket(ticketId, staffId),
    onSuccess: (updated) => {
      toast.success(`Assigned ${updated.reference}`);
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (ticketId: string) => deleteTicket(ticketId),
    onSuccess: () => {
      toast.success("Ticket deleted");
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      toast.error(parseApiError(err).message);
      setDeleteTarget(null);
    },
  });

  const clearFilters = () => {
    setSearchInput("");
    setStatusFilter("");
    setDeptFilter("");
    setPriorityFilter("");
    setAssignedFilter("");
    setUnassignedOnly(false);
    setUnresolvedOnly(false);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {viewParam === "mine"
            ? "My Assigned Tickets"
            : viewParam === "unassigned"
            ? "Unassigned Tickets"
            : "Staff Ticket Management"}
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Filter, assign, respond, and resolve student support requests
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search reference or subject..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={deptFilter}
            onChange={(e) => {
              setDeptFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by department"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by priority"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <select
              value={assignedFilter}
              disabled={unassignedOnly}
              onChange={(e) => {
                setAssignedFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by assigned staff"
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white disabled:opacity-50"
            >
              <option value="">Any Assignee</option>
              {staffUsers.map((st) => (
                <option key={st._id} value={st._id}>
                  {st.name}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={unassignedOnly}
                onChange={(e) => {
                  setUnassignedOnly(e.target.checked);
                  if (e.target.checked) setAssignedFilter("");
                  setPage(1);
                }}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Unassigned only
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={unresolvedOnly}
                onChange={(e) => {
                  setUnresolvedOnly(e.target.checked);
                  if (e.target.checked) setStatusFilter("");
                  setPage(1);
                }}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Unresolved only
            </label>
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
          >
            Reset filters
          </button>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState
          message={parseApiError(error).message}
          onRetry={() => refetch()}
        />
      ) : !data || data.tickets.length === 0 ? (
        <EmptyState
          title="No tickets found"
          description="No support tickets match the selected filters."
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.tickets.map((t) => {
                  const student = t.studentId as PopulatedUser;
                  return (
                    <tr key={t._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-xs font-semibold">
                        <Link
                          to={`/staff/tickets/${t._id}`}
                          className="text-indigo-600 hover:underline"
                        >
                          {t.reference}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {student?.name || "Student"}
                      </td>
                      <td className="px-4 py-3 max-w-xs truncate font-medium text-slate-900">
                        <Link
                          to={`/staff/tickets/${t._id}`}
                          className="hover:text-indigo-600"
                        >
                          {t.subject}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {t.department}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        {t.assignedTo ? (
                          <span className="text-slate-700 font-medium">
                            {t.assignedTo.name}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                        {new Date(t.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right space-x-2">
                        {!t.assignedTo && t.status !== "Closed" && user && (
                          <button
                            type="button"
                            disabled={assignMutation.isPending}
                            onClick={() =>
                              assignMutation.mutate({
                                ticketId: t._id,
                                staffId: user.id,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Assign me
                          </button>
                        )}
                        <Link
                          to={`/staff/tickets/${t._id}`}
                          className="inline-block px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-md"
                          title="Delete ticket"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {data.pagination.pages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-sm">
              <span className="text-slate-600">
                Page {data.pagination.page} of {data.pagination.pages} (
                {data.pagination.total} tickets)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1 border border-slate-300 rounded-md disabled:opacity-50 hover:bg-slate-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= data.pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 border border-slate-300 rounded-md disabled:opacity-50 hover:bg-slate-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title="Delete Ticket?"
        description="This is permanent and cannot be undone. All messages, notes, activity logs, and feedback for this ticket will also be deleted."
        confirmLabel="Delete Ticket"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
};