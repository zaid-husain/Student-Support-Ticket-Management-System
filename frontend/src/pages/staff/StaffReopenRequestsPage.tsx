import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  getAllReopenRequests,
  reviewReopenRequest,
} from "../../services/ticketService";
import { parseApiError } from "../../services/api";
import {
  LoadingSkeleton,
  EmptyState,
  ErrorState,
} from "../../components/ui/FeedbackStates";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import type { ReopenRequest } from "../../types";

export const StaffReopenRequestsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [reviewTarget, setReviewTarget] = useState<{
    req: ReopenRequest;
    action: "Approved" | "Rejected";
  } | null>(null);
  const [reviewComment, setReviewComment] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["reopen-requests", "all", page],
    queryFn: () => getAllReopenRequests(page, 20),
    staleTime: 15_000,
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      requestId,
      action,
      comment,
    }: {
      requestId: string;
      action: "Approved" | "Rejected";
      comment?: string;
    }) => reviewReopenRequest(requestId, action, comment),
    onSuccess: (res) => {
      toast.success(`Request ${res.requestStatus.toLowerCase()}`);
      setReviewTarget(null);
      setReviewComment("");
      queryClient.invalidateQueries({ queryKey: ["reopen-requests"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => toast.error(parseApiError(err).message),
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

  const requests = data?.requests || [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Reopening Requests
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Review student requests to reopen resolved tickets
        </p>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          title="No reopening requests"
          description="There are no ticket reopening requests at this time."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => {
            const ticketInfo =
              typeof r.ticketId === "object" ? r.ticketId : null;
            return (
              <div
                key={r._id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {ticketInfo && (
                      <Link
                        to={`/staff/tickets/${ticketInfo._id}`}
                        className="font-mono text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        {ticketInfo.reference}
                      </Link>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
                        r.requestStatus === "Pending"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : r.requestStatus === "Approved"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-red-50 text-red-700 border-red-200"
                      }`}
                    >
                      {r.requestStatus}
                    </span>
                    <span className="text-xs text-slate-500">
                      Requested by {r.requestedBy?.name} on{" "}
                      {new Date(r.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {ticketInfo && (
                    <p className="text-sm font-semibold text-slate-900">
                      {ticketInfo.subject}
                    </p>
                  )}
                  <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    {r.reason}
                  </p>
                  {r.reviewComment && (
                    <p className="text-xs text-slate-600">
                      Review note ({r.reviewedBy?.name}): {r.reviewComment}
                    </p>
                  )}
                </div>

                {r.requestStatus === "Pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setReviewTarget({ req: r, action: "Approved" })
                      }
                      className="px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setReviewTarget({ req: r, action: "Rejected" })
                      }
                      className="px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {data && data.pagination.pages > 1 && (
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex items-center justify-between text-sm">
              <span className="text-slate-600">
                Page {data.pagination.page} of {data.pagination.pages} (
                {data.pagination.total} requests)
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
        isOpen={Boolean(reviewTarget)}
        title={
          reviewTarget?.action === "Approved"
            ? "Approve Reopening Request?"
            : "Reject Reopening Request?"
        }
        description={
          reviewTarget?.action === "Approved"
            ? "Approving will move the ticket back to In Progress so staff can continue working on it."
            : "Rejecting will keep the ticket in Resolved status."
        }
        confirmLabel={
          reviewTarget?.action === "Approved" ? "Approve Reopen" : "Reject Request"
        }
        variant={reviewTarget?.action === "Rejected" ? "danger" : "primary"}
        isLoading={reviewMutation.isPending}
        onCancel={() => {
          setReviewTarget(null);
          setReviewComment("");
        }}
        onConfirm={() => {
          if (!reviewTarget) return;
          reviewMutation.mutate({
            requestId: reviewTarget.req._id,
            action: reviewTarget.action,
            comment: reviewComment.trim() || undefined,
          });
        }}
      >
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Review Comment (optional)
        </label>
        <textarea
          rows={3}
          value={reviewComment}
          onChange={(e) => setReviewComment(e.target.value)}
          placeholder="Add an optional explanation for the student..."
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </ConfirmModal>
    </div>
  );
};
