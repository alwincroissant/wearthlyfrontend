import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { DataGrid } from "@mui/x-data-grid";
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

const dataGridSx = {
  border: 0,
  fontSize: "0.75rem",
  "& .MuiDataGrid-columnHeaders": {
    backgroundColor: "#f4f4f5",
    color: "#52525b",
    fontSize: "0.6875rem",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  "& .MuiDataGrid-cell": {
    display: "flex",
    alignItems: "center",
    py: 1.25,
    borderColor: "#f4f4f5",
  },
  "& .MuiDataGrid-row:hover": {
    backgroundColor: "#fafafa",
  },
};

export const AdminRiderApplications = () => {
  const dispatch = useDispatch();
  const { applications = [], loading, error } = useSelector(
    (state) => state.riderApplications,
  );
  const { loading: reviewing } = useSelector((state) => state.riderApplicationReview);

  const [activeFilter, setActiveFilter] = useState("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [reviewingItem, setReviewingItem] = useState(null);
  const [zoomImage, setZoomImage] = useState(null);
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

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return applications;
    return applications.filter((applicant) => {
      const app = applicant.application || {};
      return (
        fullName(applicant).toLowerCase().includes(q) ||
        (applicant.email || "").toLowerCase().includes(q) ||
        (app.contactNumber || "").toLowerCase().includes(q) ||
        (app.plateNumber || "").toLowerCase().includes(q) ||
        (app.licenseNumber || "").toLowerCase().includes(q) ||
        (app.vehicleType || "").toLowerCase().includes(q)
      );
    });
  }, [applications, searchQuery]);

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

  const columns = useMemo(
    () => [
      {
        field: "applicant",
        headerName: "Applicant",
        flex: 1.3,
        minWidth: 210,
        valueGetter: (_value, row) => fullName(row),
        renderCell: ({ row }) => (
          <div className="min-w-0 py-0.5">
            <p className="truncate font-semibold text-zinc-900">{fullName(row)}</p>
            <p className="truncate text-[11px] text-zinc-500">{row.email}</p>
            <p className="text-[11px] font-mono text-zinc-500">
              {row.application?.contactNumber || "No contact"}
            </p>
          </div>
        ),
      },
      {
        field: "vehicle",
        headerName: "Vehicle & License",
        flex: 1.1,
        minWidth: 180,
        valueGetter: (_value, row) =>
          `${row.application?.vehicleType || ""} ${row.application?.plateNumber || ""}`,
        renderCell: ({ row }) => {
          const app = row.application || {};
          return (
            <div className="min-w-0 py-0.5">
              <p className="font-semibold capitalize text-zinc-800">
                {app.vehicleType || "—"}
              </p>
              {app.plateNumber && (
                <p className="text-[11px] font-mono text-zinc-600">
                  Plate: {app.plateNumber}
                </p>
              )}
              {app.licenseNumber && (
                <p className="text-[11px] font-mono text-zinc-500">
                  Lic: {app.licenseNumber}
                </p>
              )}
            </div>
          );
        },
      },
      {
        field: "documents",
        headerName: "Requirements",
        width: 170,
        sortable: false,
        renderCell: ({ row }) => {
          const app = row.application || {};
          const docs = [
            { label: "ID", url: app.verificationImage?.url },
            { label: "License", url: app.licenseImage?.url },
            { label: "OR/CR", url: app.orcrImage?.url },
          ];
          return (
            <div className="flex flex-wrap gap-1">
              {docs.map((doc) => (
                <span
                  key={doc.label}
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    doc.url
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-zinc-200 bg-zinc-50 text-zinc-400"
                  }`}
                >
                  {doc.label}
                </span>
              ))}
            </div>
          );
        },
      },
      {
        field: "submittedAt",
        headerName: "Submitted",
        width: 165,
        valueGetter: (_value, row) => row.application?.submittedAt || "",
        renderCell: ({ row }) => (
          <span className="text-[11px] text-zinc-600">
            {fmtDateTime(row.application?.submittedAt)}
          </span>
        ),
      },
      {
        field: "status",
        headerName: "Status",
        width: 135,
        valueGetter: (_value, row) => row.application?.status || "none",
        renderCell: ({ row }) => {
          const badge = statusInfo(row.application?.status);
          return (
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
            >
              {badge.label}
            </span>
          );
        },
      },
      {
        field: "actions",
        headerName: "Action",
        width: 130,
        sortable: false,
        renderCell: ({ row }) => {
          const isPending = row.application?.status === "pending";
          return (
            <button
              type="button"
              onClick={() => {
                setReviewingItem(row);
                setNote("");
                dispatch(resetRiderApplicationReview());
              }}
              className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer"
            >
              {isPending ? "Review" : "View"}
            </button>
          );
        },
      },
    ],
    [dispatch],
  );

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Rider Applications</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Verify applicant ID, driver&apos;s license, and vehicle OR/CR before approving rider access.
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

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-2">
        <div className="flex gap-2 overflow-x-auto">
          {filters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setActiveFilter(value)}
              className={`shrink-0 border-b-2 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeFilter === value
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-zinc-500 hover:text-zinc-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search name, email, plate, license..."
          className="w-full sm:w-64 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs focus:border-zinc-900 focus:outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xs">
        <DataGrid
          rows={filteredApplications}
          columns={columns}
          getRowId={(row) => row._id}
          loading={loading}
          getRowHeight={() => "auto"}
          pageSizeOptions={[10, 25, 50]}
          initialState={{
            pagination: { paginationModel: { pageSize: 10, page: 0 } },
          }}
          disableRowSelectionOnClick
          sx={dataGridSx}
          localeText={{
            noRowsLabel: "No rider applications found in this tab.",
          }}
        />
      </div>

      {reviewingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeModal}
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-xl"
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
                className="text-xl text-zinc-500 hover:text-zinc-900 cursor-pointer"
                aria-label="Close application review"
              >
                ×
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 sm:grid-cols-2 text-xs">
                <div>
                  <span className="text-zinc-500">Contact number:</span>{" "}
                  <span className="font-semibold text-zinc-900">
                    {reviewingItem.application?.contactNumber || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Vehicle type:</span>{" "}
                  <span className="font-semibold capitalize text-zinc-900">
                    {reviewingItem.application?.vehicleType || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Plate number:</span>{" "}
                  <span className="font-mono font-semibold text-zinc-900">
                    {reviewingItem.application?.plateNumber || "N/A"}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500">Driver&apos;s license:</span>{" "}
                  <span className="font-mono font-semibold text-zinc-900">
                    {reviewingItem.application?.licenseNumber || "N/A"}
                  </span>
                </div>
              </div>

              {reviewingItem.application?.statement && (
                <div className="rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-700">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Applicant note
                  </p>
                  <p className="italic">“{reviewingItem.application.statement}”</p>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs font-semibold text-zinc-700">
                  Submitted documents <span className="font-normal text-zinc-400">(click to enlarge)</span>
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      label: "Selfie / Valid ID",
                      url: reviewingItem.application?.verificationImage?.url,
                    },
                    {
                      label: "Driver's License",
                      url: reviewingItem.application?.licenseImage?.url,
                    },
                    {
                      label: "Vehicle OR/CR",
                      url: reviewingItem.application?.orcrImage?.url,
                    },
                  ].map((doc) => (
                    <div
                      key={doc.label}
                      className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50"
                    >
                      <p className="border-b border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700">
                        {doc.label}
                      </p>
                      {doc.url ? (
                        <button
                          type="button"
                          onClick={() => setZoomImage({ url: doc.url, label: doc.label })}
                          className="block w-full cursor-zoom-in"
                        >
                          <img
                            src={doc.url}
                            alt={doc.label}
                            className="h-36 w-full object-cover transition-transform hover:scale-105"
                          />
                        </button>
                      ) : (
                        <div className="flex h-36 items-center justify-center text-[11px] text-zinc-400">
                          Not provided
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {reviewingItem.application?.status === "pending" ? (
                <div className="space-y-3 border-t border-zinc-200 pt-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                      Review note <span className="font-normal text-zinc-400">(optional, sent to applicant)</span>
                    </label>
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={2}
                      placeholder="Add a note for the applicant..."
                      className="w-full resize-none rounded-md border border-zinc-300 px-3 py-2 text-xs focus:border-zinc-900 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => submitReview("rejected")}
                      className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => submitReview("approved")}
                      className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                    >
                      {reviewing ? "Saving..." : "Approve rider"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
                  <p>
                    <span className="font-semibold text-zinc-800">Decision:</span>{" "}
                    {statusInfo(reviewingItem.application?.status).label}
                  </p>
                  <p className="mt-1">
                    <span className="font-semibold text-zinc-800">Reviewed:</span>{" "}
                    {fmtDateTime(reviewingItem.application?.reviewedAt)}
                  </p>
                  {reviewingItem.application?.note && (
                    <p className="mt-1">
                      <span className="font-semibold text-zinc-800">Note:</span>{" "}
                      {reviewingItem.application.note}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {zoomImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomImage(null)}
        >
          <div className="relative max-h-[90vh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="absolute -top-9 right-0 text-sm font-semibold text-white hover:text-zinc-300 cursor-pointer"
            >
              Close ×
            </button>
            <img
              src={zoomImage.url}
              alt={zoomImage.label}
              className="max-h-[85vh] rounded-lg object-contain shadow-2xl"
            />
            <p className="mt-2 text-center text-xs font-medium text-white/90">
              {zoomImage.label}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
