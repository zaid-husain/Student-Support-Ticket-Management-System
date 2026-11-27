import React, { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Send,
  Star,
  Clock,
  Lock,
  RefreshCw,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../providers/AuthProvider";
import {
  getTicket,
  getMessages,
  sendMessage,
  assignTicket,
  updateTicketStatus,
  getStaffUsers,
  getReopenRequests,
  createReopenRequest,
  reviewReopenRequest,
  getFeedback,
  submitFeedback,
  getActivityLogs,
  getStaffNotes,
  addStaffNote,
  deleteTicket,
} from "../services/ticketService";
import { parseApiError } from "../services/api";
import { ALLOWED_TRANSITIONS } from "../constants";
import { StatusBadge, PriorityBadge } from "../components/ui/Badges";
import { LoadingSkeleton, ErrorState } from "../components/ui/FeedbackStates";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import type { PopulatedUser, ReopenRequest, TicketStatus } from "../types";

export const TicketDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const ticketId = id!;
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isStaff = user?.role === "staff";

  const [msgPage, setMsgPage] = useState(1);
  const [messageText, setMessageText] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [staffNoteText, setStaffNoteText] = useState("");
  const [activeTab, setActiveTab] = useState<"conversation" | "activity" | "notes">(
    "conversation"
  );

  // Modals state
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutionText, setResolutionText] = useState("");
  const [closeOpen, setCloseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    req: ReopenRequest;
    action: "Approved" | "Rejected";
  } | null>(null);
  const [reviewComment, setReviewComment] = useState("");

  const {
    data: ticket,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: () => getTicket(ticketId),
    staleTime: 10_000,
  });

  const {
    data: msgData,
    isLoading: msgsLoading,
    refetch: refetchMsgs,
  } = useQuery({
    queryKey: ["ticket", ticketId, "messages", msgPage],
    queryFn: () => getMessages(ticketId, msgPage, 30),
    enabled: Boolean(ticket),
  });

  const { data: reopenRequests = [] } = useQuery({
    queryKey: ["ticket", ticketId, "reopen-requests"],
    queryFn: () => getReopenRequests(ticketId),
    enabled: Boolean(ticket),
  });

  const { data: feedback } = useQuery({
    queryKey: ["ticket", ticketId, "feedback"],
    queryFn: () => getFeedback(ticketId),
    enabled: Boolean(ticket && ticket.status === "Closed"),
  });

  const { data: activityLogs = [] } = useQuery({
    queryKey: ["ticket", ticketId, "activity"],
    queryFn: () => getActivityLogs(ticketId),
    enabled: Boolean(ticket && activeTab === "activity"),
  });

  const { data: staffNotes = [] } = useQuery({
    queryKey: ["ticket", ticketId, "notes"],
    queryFn: () => getStaffNotes(ticketId),
    enabled: Boolean(ticket && isStaff && activeTab === "notes"),
  });

  const { data: staffUsers = [] } = useQuery({
    queryKey: ["staff", "users"],
    queryFn: getStaffUsers,
    enabled: isStaff,
    staleTime: 5 * 60 * 1000,
  });

  const invalidateTicketAll = () => {
    queryClient.invalidateQueries({ queryKey: ["ticket", ticketId] });
    queryClient.invalidateQueries({ queryKey: ["tickets"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const messageMutation = useMutation({
    mutationFn: (text: string) => sendMessage(ticketId, text),
    onSuccess: () => {
      setMessageText("");
      toast.success("Reply sent");
      invalidateTicketAll();
      queryClient.invalidateQueries({
        queryKey: ["ticket", ticketId, "messages"],
      });
    },
    onError: (err) => {
      // Preserve unsent messageText on error
      toast.error(parseApiError(err).message);
    },
  });

  const assignMutation = useMutation({
    mutationFn: (staffId: string) => assignTicket(ticketId, staffId),
    onSuccess: () => {
      toast.success("Ticket assignment updated");
      invalidateTicketAll();
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      status,
      summary,
    }: {
      status: string;
      summary?: string;
    }) => updateTicketStatus(ticketId, status, summary),
    onSuccess: (updated) => {
      toast.success(`Status updated to ${updated.status}`);
      setResolveOpen(false);
      setResolutionText("");
      setCloseOpen(false);
      invalidateTicketAll();
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const reopenMutation = useMutation({
    mutationFn: (reason: string) => createReopenRequest(ticketId, reason),
    onSuccess: () => {
      setReopenReason("");
      toast.success("Reopening request submitted");
      invalidateTicketAll();
      queryClient.invalidateQueries({
        queryKey: ["ticket", ticketId, "reopen-requests"],
      });
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const reviewReopenMutation = useMutation({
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
      toast.success(`Reopening request ${res.requestStatus.toLowerCase()}`);
      setReviewTarget(null);
      setReviewComment("");
      invalidateTicketAll();
      queryClient.invalidateQueries({
        queryKey: ["ticket", ticketId, "reopen-requests"],
      });
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ rating, comment }: { rating: number; comment: string }) =>
      submitFeedback(ticketId, rating, comment),
    onSuccess: () => {
      setFeedbackComment("");
      toast.success("Thank you for your feedback!");
      invalidateTicketAll();
      queryClient.invalidateQueries({
        queryKey: ["ticket", ticketId, "feedback"],
      });
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const noteMutation = useMutation({
    mutationFn: (note: string) => addStaffNote(ticketId, note),
    onSuccess: () => {
      setStaffNoteText("");
      toast.success("Private note added");
      queryClient.invalidateQueries({
        queryKey: ["ticket", ticketId, "notes"],
      });
    },
    onError: (err) => toast.error(parseApiError(err).message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteTicket(ticketId),
    onSuccess: () => {
      toast.success("Ticket deleted");
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate(isStaff ? "/staff/tickets" : "/student/tickets", { replace: true });
    },
    onError: (err) => {
      toast.error(parseApiError(err).message);
      setDeleteOpen(false);
    },
  });

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (error || !ticket) {
    return (
      <div className="space-y-4">
        <Link
          to={isStaff ? "/staff/tickets" : "/student/tickets"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to tickets
        </Link>
        <ErrorState
          message={parseApiError(error).message}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const student = ticket.studentId as PopulatedUser;
  const canReply = ["New", "In Progress", "Awaiting Student"].includes(
    ticket.status
  );
  const pendingReopen = reopenRequests.find(
    (r) => r.requestStatus === "Pending"
  );
  const nextStatuses = ALLOWED_TRANSITIONS[ticket.status] || [];

  const handleStatusAction = (next: TicketStatus) => {
    if (next === "Resolved") {
      setResolveOpen(true);
    } else if (next === "Closed") {
      setCloseOpen(true);
    } else {
      statusMutation.mutate({ status: next });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          to={isStaff ? "/staff/tickets" : "/student/tickets"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {isStaff ? "Ticket Queue" : "My Tickets"}
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              refetch();
              refetchMsgs();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          {isStaff && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Ticket
            </button>
          )}
        </div>
      </div>
      {/* Ticket Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2.5 mb-2">
          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
            {ticket.reference}
          </span>
          <StatusBadge status={ticket.status} />
          <PriorityBadge priority={ticket.priority} />
          <span className="text-xs text-slate-500">
            {ticket.department} · {ticket.category}
          </span>
        </div>
        <h1 className="text-xl font-bold text-slate-900">{ticket.subject}</h1>
        <p className="mt-3 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
          {ticket.description}
        </p>
      </div>

      {/* Main Grid: Conversation + Properties */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Tabs & Conversation */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="border-b border-slate-200 px-4 flex gap-4 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab("conversation")}
                className={`py-3 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === "conversation"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Conversation ({msgData?.pagination.total ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("activity")}
                className={`py-3 text-sm font-medium border-b-2 whitespace-nowrap ${
                  activeTab === "activity"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Activity History
              </button>
              {isStaff && (
                <button
                  type="button"
                  onClick={() => setActiveTab("notes")}
                  className={`py-3 text-sm font-medium border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 ${
                    activeTab === "notes"
                      ? "border-indigo-600 text-indigo-600"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Private Staff Notes
                </button>
              )}
            </div>

            {activeTab === "conversation" && (
              <div className="p-4 sm:p-5 space-y-4">
                {msgsLoading ? (
                  <LoadingSkeleton rows={3} />
                ) : !msgData || msgData.messages.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-6">
                    No conversation messages yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {msgData.messages.map((m) => {
                      const senderIsStaff = m.senderId?.role === "staff";
                      return (
                        <div
                          key={m._id}
                          className={`p-3.5 rounded-xl border ${
                            senderIsStaff
                              ? "bg-indigo-50/50 border-indigo-200 ml-0 sm:mr-8"
                              : "bg-slate-50 border-slate-200 ml-0 sm:ml-8"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold text-slate-900">
                              {m.senderId?.name || "User"}{" "}
                              <span className="font-normal text-slate-500 capitalize">
                                ({m.senderId?.role})
                              </span>
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {new Date(m.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-sm text-slate-800 whitespace-pre-wrap">
                            {m.message}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {msgData && msgData.pagination.pages > 1 && (
                  <div className="flex items-center justify-between text-xs text-slate-600 pt-2">
                    <span>
                      Page {msgData.pagination.page} of{" "}
                      {msgData.pagination.pages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={msgPage <= 1}
                        onClick={() => setMsgPage((p) => p - 1)}
                        className="px-2.5 py-1 border rounded disabled:opacity-50"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={msgPage >= msgData.pagination.pages}
                        onClick={() => setMsgPage((p) => p + 1)}
                        className="px-2.5 py-1 border rounded disabled:opacity-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}

                {/* Message Composer */}
                <div className="pt-4 border-t border-slate-200">
                  {canReply ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = messageText.trim();
                        if (!trimmed) {
                          toast.error("Please enter a message");
                          return;
                        }
                        messageMutation.mutate(trimmed);
                      }}
                      className="space-y-3"
                    >
                      {!isStaff && ticket.status === "Awaiting Student" && (
                        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                          Staff requested your response. Sending a reply will
                          automatically move this ticket back to{" "}
                          <strong>In Progress</strong>.
                        </div>
                      )}
                      <textarea
                        rows={3}
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        placeholder="Write your reply..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={messageMutation.isPending}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-60"
                        >
                          <Send className="w-4 h-4" />
                          {messageMutation.isPending ? "Sending..." : "Send Reply"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 text-center">
                      Normal conversation replies are disabled because this ticket
                      is <strong>{ticket.status}</strong>.
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "activity" && (
              <div className="p-4 sm:p-5">
                {activityLogs.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-6">
                    No activity recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {activityLogs.map((log) => (
                      <li
                        key={log._id}
                        className="flex items-start gap-3 text-sm border-b border-slate-100 pb-3 last:border-none"
                      >
                        <Clock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-slate-800 font-medium">
                            {log.action.replace(/_/g, " ")}{" "}
                            <span className="font-normal text-slate-500">
                              by {log.performedBy?.name || "System"}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {new Date(log.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeTab === "notes" && isStaff && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="text-xs text-slate-600 bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  Internal staff notes are never visible to students.
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!staffNoteText.trim()) return;
                    noteMutation.mutate(staffNoteText.trim());
                  }}
                  className="space-y-2"
                >
                  <textarea
                    rows={3}
                    value={staffNoteText}
                    onChange={(e) => setStaffNoteText(e.target.value)}
                    placeholder="Add a private internal note..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={noteMutation.isPending}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-800 hover:bg-slate-900 rounded-lg disabled:opacity-60"
                    >
                      {noteMutation.isPending ? "Saving..." : "Add Private Note"}
                    </button>
                  </div>
                </form>

                <div className="space-y-2.5">
                  {staffNotes.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-4">
                      No private staff notes yet.
                    </p>
                  ) : (
                    staffNotes.map((n) => (
                      <div
                        key={n._id}
                        className="p-3 rounded-lg bg-amber-50/40 border border-amber-200 text-sm"
                      >
                        <div className="flex justify-between text-xs text-slate-500 mb-1">
                          <span className="font-semibold text-slate-800">
                            {n.authorId?.name}
                          </span>
                          <span>{new Date(n.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap">
                          {n.note}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Student Reopening Request Section */}
          {!isStaff && ticket.status === "Resolved" && !pendingReopen && (
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-base font-semibold text-slate-900">
                Issue Not Resolved? Request Reopening
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Provide a reason why this resolved ticket needs further attention.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reopenReason.trim()) {
                    toast.error("Please provide a reason for reopening");
                    return;
                  }
                  reopenMutation.mutate(reopenReason.trim());
                }}
                className="mt-3 space-y-3"
              >
                <textarea
                  rows={3}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="Explain why you need this ticket reopened..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={reopenMutation.isPending}
                  className="px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-lg disabled:opacity-60"
                >
                  {reopenMutation.isPending
                    ? "Submitting..."
                    : "Request Reopening"}
                </button>
              </form>
            </div>
          )}

          {/* Reopening Requests History */}
          {reopenRequests.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Reopening Requests
              </h2>
              {reopenRequests.map((r) => (
                <div
                  key={r._id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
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
                      {new Date(r.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{r.reason}</p>
                  {r.reviewComment && (
                    <p className="text-xs text-slate-600">
                      Staff review ({r.reviewedBy?.name}): {r.reviewComment}
                    </p>
                  )}
                  {isStaff && r.requestStatus === "Pending" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setReviewTarget({ req: r, action: "Approved" })
                        }
                        className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-md"
                      >
                        Approve Reopen
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReviewTarget({ req: r, action: "Rejected" })
                        }
                        className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Student Feedback Section (Closed Tickets) */}
          {ticket.status === "Closed" && (
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-base font-semibold text-slate-900">
                Support Feedback
              </h2>
              {feedback ? (
                <div className="mt-3 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center gap-1 text-amber-500">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= feedback.rating ? "fill-amber-400" : "text-slate-300"
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-xs font-medium text-slate-700">
                      {feedback.rating} / 5
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{feedback.comment}</p>
                </div>
              ) : !isStaff ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!feedbackComment.trim()) {
                      toast.error("Please enter your feedback comment");
                      return;
                    }
                    feedbackMutation.mutate({
                      rating: feedbackRating,
                      comment: feedbackComment.trim(),
                    });
                  }}
                  className="mt-3 space-y-3"
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Rating (1–5)
                    </label>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFeedbackRating(star)}
                          className="p-1"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`w-6 h-6 ${
                              star <= feedbackRating
                                ? "text-amber-400 fill-amber-400"
                                : "text-slate-300"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Comment <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={feedbackComment}
                      onChange={(e) => setFeedbackComment(e.target.value)}
                      placeholder="Share your experience with the resolution..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={feedbackMutation.isPending}
                    className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-60"
                  >
                    {feedbackMutation.isPending
                      ? "Submitting..."
                      : "Submit Feedback"}
                  </button>
                </form>
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  Student has not submitted feedback yet.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Ticket Properties & Staff Controls */}
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
              Ticket Details
            </h2>

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  <StatusBadge status={ticket.status} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Priority</dt>
                <dd>
                  <PriorityBadge priority={ticket.priority} />
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900">{ticket.department}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Category</dt>
                <dd className="font-medium text-slate-900">{ticket.category}</dd>
              </div>
              {isStaff && student && (
                <div className="pt-2 border-t border-slate-100">
                  <dt className="text-slate-500 text-xs">Submitted By</dt>
                  <dd className="font-medium text-slate-900 mt-0.5">
                    {student.name}
                  </dd>
                  <dd className="text-xs text-slate-500">{student.email}</dd>
                </div>
              )}
              <div className="pt-2 border-t border-slate-100">
                <dt className="text-slate-500 text-xs">Assigned Staff</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {ticket.assignedTo ? ticket.assignedTo.name : "Unassigned"}
                </dd>
              </div>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                <div>Created: {new Date(ticket.createdAt).toLocaleString()}</div>
                <div>Updated: {new Date(ticket.updatedAt).toLocaleString()}</div>
                {ticket.resolvedAt && (
                  <div>
                    Resolved: {new Date(ticket.resolvedAt).toLocaleString()}
                  </div>
                )}
                {ticket.closedAt && (
                  <div>Closed: {new Date(ticket.closedAt).toLocaleString()}</div>
                )}
              </div>
            </dl>
          </div>

          {ticket.resolutionSummary && (
            <div className="bg-emerald-50/60 rounded-xl border border-emerald-200 p-5">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Resolution Summary
              </div>
              <p className="mt-2 text-sm text-slate-800 whitespace-pre-wrap">
                {ticket.resolutionSummary}
              </p>
            </div>
          )}

          {/* Staff Controls */}
          {isStaff && ticket.status !== "Closed" && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
                Staff Controls
              </h2>

              {/* Assignment */}
              <div className="space-y-2">
                <label
                  htmlFor="assign-staff"
                  className="block text-xs font-medium text-slate-700"
                >
                  Assign Ticket
                </label>
                <select
                  id="assign-staff"
                  value={ticket.assignedTo?._id || ""}
                  disabled={assignMutation.isPending}
                  onChange={(e) => {
                    if (e.target.value) {
                      assignMutation.mutate(e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="" disabled>
                    Select staff member...
                  </option>
                  {staffUsers.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.name}
                    </option>
                  ))}
                </select>
                {user && ticket.assignedTo?._id !== user.id && (
                  <button
                    type="button"
                    disabled={assignMutation.isPending}
                    onClick={() => assignMutation.mutate(user.id)}
                    className="w-full py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg"
                  >
                    Assign to Me
                  </button>
                )}
              </div>

              {/* Valid Next Status Transitions */}
              {nextStatuses.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-200">
                  <p className="text-xs font-medium text-slate-700">
                    Update Status
                  </p>
                  {ticket.status === "New" && !ticket.assignedTo && (
                    <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
                      Assign this ticket to a staff member before moving to In
                      Progress.
                    </p>
                  )}
                  <div className="flex flex-col gap-2">
                    {nextStatuses.map((next) => {
                      const needsAssign =
                        next === "In Progress" && !ticket.assignedTo;
                      const blockedByReopen =
                        next === "Closed" && Boolean(pendingReopen);
                      return (
                        <button
                          key={next}
                          type="button"
                          disabled={
                            statusMutation.isPending ||
                            needsAssign ||
                            blockedByReopen
                          }
                          onClick={() => handleStatusAction(next)}
                          className={`w-full py-2 px-3 text-sm font-medium rounded-lg border transition-colors disabled:opacity-50 ${
                            next === "Resolved"
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                              : next === "Closed"
                              ? "bg-slate-800 hover:bg-slate-900 text-white border-slate-800"
                              : "bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600"
                          }`}
                        >
                          Move to {next}
                        </button>
                      );
                    })}
                  </div>
                  {pendingReopen && ticket.status === "Resolved" && (
                    <p className="text-xs text-amber-700">
                      Cannot close while a reopening request is pending review.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Resolve Ticket Modal */}
      <ConfirmModal
        isOpen={resolveOpen}
        title="Resolve Ticket"
        description="Provide a clear resolution summary before marking this ticket as Resolved."
        confirmLabel="Mark as Resolved"
        isLoading={statusMutation.isPending}
        onCancel={() => setResolveOpen(false)}
        onConfirm={() => {
          if (!resolutionText.trim()) {
            toast.error("Resolution summary is required");
            return;
          }
          statusMutation.mutate({
            status: "Resolved",
            summary: resolutionText.trim(),
          });
        }}
      >
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Resolution Summary <span className="text-red-500">*</span>
        </label>
        <textarea
          rows={4}
          value={resolutionText}
          onChange={(e) => setResolutionText(e.target.value)}
          placeholder="Describe how the issue was resolved..."
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </ConfirmModal>

      {/* Close Ticket Modal */}
      <ConfirmModal
        isOpen={closeOpen}
        title="Close Ticket?"
        description="Closing a ticket finalizes it. No further conversation replies or reopening requests will be allowed."
        confirmLabel="Close Ticket"
        variant="danger"
        isLoading={statusMutation.isPending}
        onCancel={() => setCloseOpen(false)}
        onConfirm={() => statusMutation.mutate({ status: "Closed" })}
      />

      {/* Review Reopen Modal */}
      <ConfirmModal
        isOpen={Boolean(reviewTarget)}
        title={
          reviewTarget?.action === "Approved"
            ? "Approve Reopening Request?"
            : "Reject Reopening Request?"
        }
        description={
          reviewTarget?.action === "Approved"
            ? "Approving moves the ticket back to In Progress."
            : "Rejecting keeps the ticket in Resolved status."
        }
        confirmLabel={
          reviewTarget?.action === "Approved" ? "Approve" : "Reject"
        }
        variant={reviewTarget?.action === "Rejected" ? "danger" : "primary"}
        isLoading={reviewReopenMutation.isPending}
        onCancel={() => {
          setReviewTarget(null);
          setReviewComment("");
        }}
        onConfirm={() => {
          if (!reviewTarget) return;
          reviewReopenMutation.mutate({
            requestId: reviewTarget.req._id,
            action: reviewTarget.action,
            comment: reviewComment.trim() || undefined,
          });
        }}
      >
        <textarea
          rows={3}
          value={reviewComment}
          onChange={(e) => setReviewComment(e.target.value)}
          placeholder="Optional review comment..."
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
      </ConfirmModal>

      {/* Delete Ticket Modal */}
      <ConfirmModal
        isOpen={deleteOpen}
        title="Delete Ticket?"
        description="This is permanent and cannot be undone. All messages, notes, activity logs, and feedback for this ticket will be deleted."
        confirmLabel="Delete Ticket"
        variant="danger"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
};
