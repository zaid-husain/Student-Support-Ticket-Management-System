import React, { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";
import { DEPARTMENTS, CATEGORIES, PRIORITIES } from "../../constants";
import { createTicket } from "../../services/ticketService";
import { parseApiError } from "../../services/api";

const schema = z.object({
  subject: z
    .string()
    .trim()
    .min(1, "Subject is required")
    .max(200, "Subject must be 200 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(5000, "Description must be 5000 characters or fewer"),
  department: z.enum([
    "Academics",
    "Placement",
    "Finance",
    "Technical Support",
    "Administration",
  ]),
  category: z.string().min(1, "Category is required"),
  priority: z.enum(["Low", "Medium", "High", "Urgent"]),
});

type FormValues = z.infer<typeof schema>;

export const CreateTicketPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      department: "Academics",
      category: CATEGORIES.Academics[0],
      priority: "Medium",
    },
  });

  const selectedDept = watch("department");
  const availableCategories = CATEGORIES[selectedDept] || [];

  useEffect(() => {
    const cats = CATEGORIES[selectedDept] || [];
    if (cats.length > 0) {
      setValue("category", cats[0]);
    }
  }, [selectedDept, setValue]);

  const mutation = useMutation({
    mutationFn: createTicket,
    onSuccess: (ticket) => {
      toast.success(`Ticket ${ticket.reference} created`);
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      navigate(`/student/tickets/${ticket._id}`);
    },
    onError: (err) => {
      toast.error(parseApiError(err).message);
    },
  });

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <Link
        to="/student/tickets"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to My Tickets
      </Link>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">
          Create Support Ticket
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Describe your issue clearly so support staff can assist you promptly.
        </p>

        <form
          onSubmit={handleSubmit((vals) => mutation.mutate(vals))}
          className="mt-6 space-y-5"
          noValidate
        >
          <div>
            <label
              htmlFor="subject"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              id="subject"
              type="text"
              placeholder="Brief summary of your issue"
              {...register("subject")}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.subject && (
              <p className="mt-1 text-xs text-red-600">
                {errors.subject.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="department"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Department <span className="text-red-500">*</span>
              </label>
              <select
                id="department"
                {...register("department")}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="category"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Category <span className="text-red-500">*</span>
              </label>
              <select
                id="category"
                {...register("category")}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.category.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="priority"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Priority <span className="text-red-500">*</span>
              </label>
              <select
                id="priority"
                {...register("priority")}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="description"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              id="description"
              rows={5}
              placeholder="Provide detailed information, relevant IDs, or steps to reproduce..."
              {...register("description")}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link
              to="/student/tickets"
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-60"
            >
              {mutation.isPending ? "Submitting..." : "Submit Ticket"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
