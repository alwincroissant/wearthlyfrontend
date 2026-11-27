import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { DataGrid } from "@mui/x-data-grid";
import { toast } from "react-toastify";
import { getAdminOrders } from "../../../actions/orderActions";
import {
  assignRider,
  getRiders,
  reviewShipmentProof,
} from "../../../actions/riderActions";
import { adminDataGridSx } from "../../../utils/adminDataGridTheme";

const fmtDate = (value) =>
  value
    ? new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

const statusLabel = (value) =>
  value === "completed"
    ? "Delivered"
    : String(value || "")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "—";

const proofInfo = (status) =>
  ({
    not_uploaded: { label: "Not Uploaded", className: "border-zinc-200 bg-zinc-100 text-zinc-600" },
    pending_review: { label: "Pending Review", className: "border-amber-200 bg-amber-50 text-amber-700" },
    approved: { label: "Approved", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
    rejected: { label: "Rejected", className: "border-red-200 bg-red-50 text-red-700" },
  })[status] || { label: "Not Uploaded", className: "border-zinc-200 bg-zinc-100 text-zinc-600" };

const addressOf = (shipping) =>
  [shipping?.address, shipping?.barangay, shipping?.city, shipping?.province, shipping?.postalCode]
    .filter(Boolean)
    .join(", ") || "Address not provided";

const itemSummary = (items = []) =>
  items.length
    ? `${items.reduce((sum, item) => sum + (item.quantity || 0), 0)} item(s) · ${items
        .map((item) => item.name)
        .join(", ")}`
    : "No items listed";

const riderName = (rider) =>
  [rider?.firstName, rider?.lastName].filter(Boolean).join(" ").trim() ||
  rider?.email ||
  "Unnamed rider";

const orderRiderId = (order) => {
  const value = order?.assignedRider;
  if (!value) return "";
  return typeof value === "object" ? value._id || "" : String(value);
};

export const AdminDispatch = () => {
  const dispatch = useDispatch();
  const { orders = [], loading, error } = useSelector((state) => state.adminOrders);
  const { riders = [], loading: ridersLoading } = useSelector((state) => state.riders);
  const { loading: assigning } = useSelector((state) => state.assignRider);
  const { loading: reviewing } = useSelector((state) => state.proofReview);

  const [activeFilter, setActiveFilter] = useState("unassigned");
  const [riderSelections, setRiderSelections] = useState({});
  const [reviewOrder, setReviewOrder] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [viewImage, setViewImage] = useState(null);

  useEffect(() => {
    dispatch(getAdminOrders());
    dispatch(getRiders());
  }, [dispatch]);

  const filteredOrders = useMemo(() => {
    if (activeFilter === "unassigned") {
      return orders.filter((order) => order.orderStatus === "processing" && !orderRiderId(order));
    }
    if (activeFilter === "review") {
      return orders.filter((order) => order.shipmentProof?.status === "pending_review");
    }
    if (activeFilter === "shipped") {
      return orders.filter((order) => order.orderStatus === "shipped");
    }
    if (activeFilter === "completed") {
      return orders.filter((order) => order.orderStatus === "completed");
    }
    return orders;
  }, [activeFilter, orders]);

  const handleAssign = useCallback(async (order) => {
    const currentRiderId = orderRiderId(order);
    const riderId = riderSelections[order._id] ?? currentRiderId;
    if (riderId === currentRiderId) return;

    const result = await dispatch(assignRider(order._id, riderId));
    if (result?.success) {
      toast.success(result.message || "Rider assignment updated.");
      setRiderSelections((current) => {
        const next = { ...current };
        delete next[order._id];
        return next;
      });
      dispatch(getAdminOrders());
    } else {
      toast.error(result?.message || "Unable to update the rider assignment.");
    }
  }, [dispatch, riderSelections]);

  const submitReview = async (decision) => {
    if (!reviewOrder) return;
    const result = await dispatch(reviewShipmentProof(reviewOrder._id, decision, reviewNote));
    if (result?.success) {
      toast.success(result.message || "Pickup evidence reviewed.");
      setReviewOrder(null);
      setReviewNote("");
      dispatch(getAdminOrders());
    } else {
      toast.error(result?.message || "Unable to review the pickup evidence.");
    }
  };

  const filters = [
    ["unassigned", "Unassigned (Processing)"],
    ["review", "Awaiting Proof Review"],
    ["shipped", "Out for Delivery (Shipped)"],
    ["completed", "Completed (Delivered)"],
    ["all", "All"],
  ];

  const columns = useMemo(
    () => [
      {
        field: "order",
        headerName: "Order ID & Date",
        flex: 1.1,
        minWidth: 175,
        valueGetter: (_value, row) => row.orderNumber,
        renderCell: (params) => (
          <div className="flex min-w-0 w-full flex-col justify-center leading-tight">
            <span className="truncate font-semibold text-zinc-900">{params.row.orderNumber}</span>
            <span className="mt-1 text-[11px] text-zinc-500">{fmtDate(params.row.createdAt)}</span>
          </div>
        ),
      },
      {
        field: "customer",
        headerName: "Customer & Address",
        flex: 1.4,
        minWidth: 230,
        renderCell: (params) => (
          <div className="flex min-w-0 w-full flex-col justify-center leading-tight">
            <span className="truncate font-semibold text-zinc-900">
              {params.row.shippingInfo?.recipientName ||
                [params.row.user?.firstName, params.row.user?.lastName].filter(Boolean).join(" ") ||
                "Customer"}
            </span>
            <span className="mt-1 line-clamp-2 text-[11px] text-zinc-600" title={addressOf(params.row.shippingInfo)}>
              {addressOf(params.row.shippingInfo)}
            </span>
            <span className="mt-1 truncate text-[11px] text-zinc-500">
              {params.row.shippingInfo?.contactNumber || params.row.user?.contactNumber || "No contact"}
            </span>
          </div>
        ),
      },
      {
        field: "items",
        headerName: "Items / Parcel Summary",
        flex: 1.2,
        minWidth: 200,
        renderCell: (params) => (
          <span className="line-clamp-3 text-[11px] leading-relaxed text-zinc-700" title={itemSummary(params.row.orderItems)}>
            {itemSummary(params.row.orderItems)}
          </span>
        ),
      },
      {
        field: "orderStatus",
        headerName: "Order Status",
        width: 135,
        renderCell: (params) => (
          <span className="admin-table-badge border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700">
            {statusLabel(params.row.orderStatus)}
          </span>
        ),
      },
      {
        field: "assignedRider",
        headerName: "Assigned Rider",
        minWidth: 205,
        flex: 1,
        renderCell: (params) => {
          const currentRiderId = orderRiderId(params.row);
          const selected = riderSelections[params.row._id] ?? currentRiderId;
          return (
            <div className="flex w-full min-w-0 flex-col gap-1.5 py-2">
              <select
                value={selected}
                onChange={(event) =>
                  setRiderSelections((current) => ({ ...current, [params.row._id]: event.target.value }))
                }
                disabled={ridersLoading || assigning}
                className="h-8 w-full rounded border border-zinc-300 bg-white px-2 text-[11px] text-zinc-700 focus:border-emerald-600 focus:outline-none disabled:bg-zinc-100"
                aria-label={`Assign rider to ${params.row.orderNumber}`}
              >
                <option value="">Unassigned</option>
                {riders.map((rider) => (
                  <option key={rider._id} value={rider._id}>{riderName(rider)}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleAssign(params.row)}
                disabled={assigning || selected === currentRiderId}
                className="h-7 rounded border border-zinc-200 bg-white text-[11px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {currentRiderId ? "Reassign" : "Assign"}
              </button>
            </div>
          );
        },
      },
      {
        field: "shipmentProof",
        headerName: "Shipment Proof",
        width: 160,
        renderCell: (params) => {
          const status = params.row.shipmentProof?.status || "not_uploaded";
          const info = proofInfo(status);
          return (
            <div className="flex w-full flex-col gap-1.5 py-2">
              <span className={`admin-table-badge text-[11px] font-semibold ${info.className}`}>{info.label}</span>
              {status === "pending_review" && (
                <button
                  type="button"
                  onClick={() => {
                    setReviewOrder(params.row);
                    setReviewNote("");
                  }}
                  className="h-7 rounded border border-amber-200 bg-amber-50 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                >
                  Review Photo
                </button>
              )}
              {status === "approved" && params.row.shipmentProof?.image?.url && (
                <button
                  type="button"
                  onClick={() =>
                    setViewImage({ url: params.row.shipmentProof.image.url, title: "Verified pickup evidence" })
                  }
                  className="h-7 text-left text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  View Photo
                </button>
              )}
            </div>
          );
        },
      },
      {
        field: "deliveryProof",
        headerName: "Delivery Proof",
        width: 130,
        renderCell: (params) =>
          params.row.deliveryProof?.image?.url ? (
            <button
              type="button"
              onClick={() =>
                setViewImage({ url: params.row.deliveryProof.image.url, title: "Proof of delivery" })
              }
              className="flex items-center gap-2 rounded border border-zinc-200 bg-white p-1 transition-colors hover:border-emerald-300"
              title="View proof of delivery"
            >
              <img src={params.row.deliveryProof.image.url} alt="Proof of delivery thumbnail" className="h-9 w-12 rounded object-cover" />
              <span className="text-[11px] font-semibold text-zinc-700">View POD</span>
            </button>
          ) : (
            <span className="text-[11px] text-zinc-400">Not uploaded</span>
          ),
      },
    ],
    [assigning, handleAssign, riderSelections, riders, ridersLoading, setViewImage],
  );

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Dispatch & Riders</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Assign riders, verify pickup evidence, and review proof of delivery.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/rider-applications"
            className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            Review applications
          </Link>
          <Link
            to="/admin/customers?role=rider"
            className="rounded-md bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            Create rider
          </Link>
          <Link
            to="/admin/orders"
            className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            Back to orders
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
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

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
        <DataGrid
          rows={filteredOrders}
          columns={columns}
          getRowId={(row) => row._id}
          loading={loading}
          rowHeight={88}
          autoHeight
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          sx={adminDataGridSx}
        />
      </div>

      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 p-5">
              <div>
                <h2 className="text-sm font-bold text-zinc-900">Review pickup evidence</h2>
                <p className="mt-1 text-xs text-zinc-500">Order {reviewOrder.orderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="text-xl text-zinc-500 hover:text-zinc-900"
                aria-label="Close review"
              >
                ×
              </button>
            </div>
            <div className="space-y-4 p-5">
              {reviewOrder.shipmentProof?.image?.url ? (
                <img
                  src={reviewOrder.shipmentProof.image.url}
                  alt="Pickup evidence under review"
                  className="max-h-[45vh] w-full rounded-lg border border-zinc-200 object-contain"
                />
              ) : (
                <p className="rounded border border-zinc-200 bg-zinc-50 p-4 text-center text-xs text-zinc-500">
                  No photo was attached to this submission.
                </p>
              )}
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-zinc-800">Review note (optional)</span>
                <textarea
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  rows={3}
                  placeholder="Needed only if you reject the photo, so the rider knows what to fix."
                  className="w-full resize-none rounded border border-zinc-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
                />
              </label>
              <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setReviewOrder(null)}
                  className="rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => submitReview("rejected")}
                  disabled={reviewing}
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-40"
                >
                  Reject photo
                </button>
                <button
                  type="button"
                  onClick={() => submitReview("approved")}
                  disabled={reviewing}
                  className="rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-40"
                >
                  {reviewing ? "Saving..." : "Approve & mark shipped"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewImage(null)}
        >
          <div className="w-full max-w-2xl rounded-xl bg-white p-3 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-4 pb-3">
              <p className="text-sm font-bold text-zinc-900">{viewImage.title}</p>
              <button
                type="button"
                onClick={() => setViewImage(null)}
                className="text-xl text-zinc-500 hover:text-zinc-900"
                aria-label="Close photo"
              >
                ×
              </button>
            </div>
            <img src={viewImage.url} alt={viewImage.title} className="max-h-[75vh] w-full rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
  );
};
