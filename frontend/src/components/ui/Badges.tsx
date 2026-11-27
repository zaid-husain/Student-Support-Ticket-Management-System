import React from "react";
import { STATUS_STYLES, PRIORITY_STYLES } from "../../constants";
import type { TicketStatus, TicketPriority } from "../../types";

export const StatusBadge: React.FC<{ status: TicketStatus }> = React.memo(
  ({ status }) => {
    const style = STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}
      >
        {status}
      </span>
    );
  }
);

export const PriorityBadge: React.FC<{ priority: TicketPriority }> = React.memo(
  ({ priority }) => {
    const style =
      PRIORITY_STYLES[priority] || "bg-slate-100 text-slate-700 border-slate-200";
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${style}`}
      >
        {priority}
      </span>
    );
  }
);
