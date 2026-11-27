import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  getRiderApplications,
  reviewRiderApplication,
  resetRiderApplicationReview,
} from "../../../actions/riderActions";

const fmtDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

const fullName = (applicant) =>
  [applicant?.firstName, applicant?.lastName].filter(Boolean).join(" ").trim() ||
  applicant?.email ||
  "Applicant";

const statusInfo = (status) =>
  ({
    pending: { label: "Awaiting review", className: "border-amber-200 bg-amber-50 text-amber-700" },
    approved: { label: "Approved", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
    rejected: { label: "Not approved", className: "border-red-200 bg-red-50 text-red-700" },
  })[status] || { label: "Not applied", className: "border-zinc-200 bg-zinc-100 text-zinc-600" };

export const AdminRiderApplications = () => {
  const dispatch = useDispatch();
  const { applications = [], loading, error } = useSelector(
    (state) => state.riderApplications,
  );
  const { loading: reviewing } = useSelector((state) => state.riderApplicationReview);

  const [activeFilter, setActiveFilter] = useState("pending");
  const [reviewingItem, setReviewingItem] = useState(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    dispatch(getRiderApplications(activeFilter));
  }, [activeFilter, dispatch]);

  const filters = useMemo(
    () => [
      ["pending", "Awaiting review"],
      ["approved", "Approved"],
      ["rejected", "Not approved"],
      ["all", "All applications"],
    ],
    [],
  );

  const closeModal = () => {
    setReviewingItem(null);
    setNote("");
    dispatch(resetRiderApplicationReview());
  };

  const submitReview = async (decision) => {
    if (!reviewingItem) return;

    const result = await dispatch(
      reviewRiderApplication(reviewingItem._id, decision, note),
    );

    if (result?.success) {
      toast.success(result.message || "Application updated.");
      closeModal();
      dispatch(getRiderApplications(activeFilter));
    } else {
      toast.error(result?.message || "Unable to review this application.");
    }
  };

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Rider Applications</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Verify applicant photos, then approve or deny rider access.
          </p>
        </div>
        <Link
          to="/admin/dispatch"
          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          Dispatch &amp; Riders
        </Link>
      </div>

      {error && (
        <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex gap-2 overflow-x-auto border-b border-zinc-200">
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setActiveFilter(value)}
            className={`shrink-0 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
              activeFilter === value
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
          Loading applications...
        </div>
      )}

      {!loading && !applications.length && (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center">
          <h2 className="font-bold">No applications here</h2>
          <p className="mt-2 text-sm text-zinc-500">
            Customers who apply to become riders will appear in this tab.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {applications.map((applicant) => {
          const application = applicant.application || {};
          const badge = statusInfo(application.status);
          const imageUrl = application.verificationImage?.url;
          const isPending = application.status === "pending";

          return (
            <article key={applicant._id} className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-zinc-900">
                    {fullName(applicant)}
                  </h2>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                    {applicant.email}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                >
                  {badge.label}
                </span>
              </div>

              <div className="mt-3 flex gap-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded border border-zinc-200 bg-zinc-100">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={`${fullName(applicant)} verification`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-zinc-400">
                      No photo
                    </div>
                  )}
                </div>
                <div className="min-w-0 text-[11px] text-zinc-600">
                  <p>{application.contactNumber || "No contact number"}</p>
                  <p className="mt-1">Applied {fmtDateTime(application.submittedAt)}</p>
                  {application.statement && (
                    <p className="mt-1 line-clamp-2 italic text-zinc-500">
                      “{application.statement}”
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setReviewingItem(applicant);
                  setNote("");
                  dispatch(resetRiderApplicationReview());
                }}
                className="mt-4 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
              >
                {isPending ? "Review application" : "View decision"}
              </button>
            </article>
          );
        })}
      </div>

      {reviewingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeModal}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 p-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Rider application
                </p>
                <h2 className="mt-1 text-lg font-bold text-zinc-900">
                  {fullName(reviewingItem)}
                </h2>
                <p className="mt-1 text-xs text-zinc-500">{reviewingItem.email}</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-xl text-zinc-500 hover:text-zinc-900"
                aria-label="Close application review"
              >
                ×
              </button>
            </div>

            <div className="space-y-4 p-5 text-sm">
              {reviewingItem.application?.verificationImage?.url ? (
                <img
                  src={reviewingItem.application.verificationImage.url}
                  alt="Verification photo"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-100 object-contain"
                />
              ) : (
                <p className="rounded border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-500">
                  No verification photo was submitted.
                </p>
              )}

              <div className="grid gap-3 rounded-lg border border-zinc-200 p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Contact
                  </p>
                  <p className="mt-1 text-zinc-700">
                    {reviewingItem.application?.contactNumber || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Submitted
                  </p>
                  <p className="mt-1 text-zinc-700">
                    {fmtDateTime(reviewingItem.application?.submittedAt)}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Applicant note
                  </p>
                  <p className="mt-1 leading-relaxed text-zinc-700">
                    {reviewingItem.application?.statement || "No note provided."}
                  </p>
                </div>
                {reviewingItem.application?.status !== "pending" && (
                  <div className="sm:col-span-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Decision note
                    </p>
                    <p className="mt-1 leading-relaxed text-zinc-700">
                      {reviewingItem.application?.note || "—"}
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Reviewed {fmtDateTime(reviewingItem.application?.reviewedAt)}
                    </p>
                  </div>
                )}
              </div>

              {reviewingItem.application?.status === "pending" ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                      Note to applicant{" "}
                      <span className="font-normal text-zinc-400">(optional)</span>
                    </label>
                    <textarea
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder="Add context for approval or the reason for denial."
                      className="w-full resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                    />
                  </div>
                  <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200 pt-4">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="rounded-md border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => submitReview("reject")}
                      disabled={reviewing}
                      className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40"
                    >
                      Deny application
                    </button>
                    <button
                      type="button"
                      onClick={() => submitReview("approve")}
                      disabled={reviewing}
                      className="rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
                    >
                      {reviewing ? "Saving..." : "Approve rider"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex justify-end border-t border-zinc-200 pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-md border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
