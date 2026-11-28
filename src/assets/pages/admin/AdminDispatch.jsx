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

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

const statusLabel = (value) =>
  value === "completed"
    ? "Delivered"
    : String(value || "")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "—";

const orderStatusBadgeClass = (status) => {
  switch (status) {
    case "completed":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "shipped":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "ready_for_pickup":
      return "border-indigo-200 bg-indigo-50 text-indigo-700";
    case "processing":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "canceled":
      return "border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border-zinc-200 bg-zinc-100 text-zinc-600";
  }
};

const proofInfo = (status) =>
  ({
    not_uploaded: {
      label: "Not Uploaded",
      className: "border-zinc-200 bg-zinc-100 text-zinc-600",
    },
    pending_review: {
      label: "Pending Review",
      className: "border-amber-200 bg-amber-50 text-amber-800",
    },
    approved: {
      label: "Approved",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
    rejected: {
      label: "Rejected",
      className: "border-rose-200 bg-rose-50 text-rose-700",
    },
  })[status] || {
    label: "Not Uploaded",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600",
  };

const addressOf = (shipping) =>
  [
    shipping?.address,
    shipping?.barangay,
    shipping?.city,
    shipping?.province,
    shipping?.postalCode,
  ]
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

const isAssignable = (order) =>
  ["processing", "ready_for_pickup", "shipped"].includes(order?.orderStatus);

const isPickupPhase = (order) =>
  ["processing", "ready_for_pickup"].includes(order?.orderStatus);

const isCodUnpaid = (order) =>
  ["cod", "cash_on_delivery", "cash_on_releasing"].includes(
    String(order?.paymentMethod || "").toLowerCase(),
  ) && order?.paymentStatus !== "paid";

const dispatchGridSx = {
  ...adminDataGridSx,
  "& .MuiDataGrid-cell": {
    ...adminDataGridSx["& .MuiDataGrid-cell"],
    py: 1.5,
    alignItems: "center",
  },
};

export const AdminDispatch = () => {
  const dispatch = useDispatch();
  const { orders = [], loading, error } = useSelector((state) => state.adminOrders);
  const { riders = [], loading: ridersLoading } = useSelector((state) => state.riders);
  const { loading: assigning } = useSelector((state) => state.assignRider);
  const { loading: reviewing } = useSelector((state) => state.proofReview);

  const [activeFilter, setActiveFilter] = useState("unassigned");
  const [searchQuery, setSearchQuery] = useState("");
  const [riderSelections, setRiderSelections] = useState({});
  const [reviewOrder, setReviewOrder] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [detailOrder, setDetailOrder] = useState(null);
  const [viewImage, setViewImage] = useState(null);

  const refreshData = useCallback(() => {
    dispatch(getAdminOrders());
    dispatch(getRiders());
  }, [dispatch]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const riderById = useMemo(() => {
    const map = new Map();
    riders.forEach((rider) => map.set(String(rider._id), rider));
    return map;
  }, [riders]);

  const resolveAssignedRiderLabel = useCallback(
    (order) => {
      if (order?.assignedRider && typeof order.assignedRider === "object") {
        return riderName(order.assignedRider);
      }
      const id = orderRiderId(order);
      if (!id) return "Unassigned";
      const found = riderById.get(String(id));
      return found ? riderName(found) : "Assigned rider";
    },
    [riderById],
  );

  const counts = useMemo(() => {
    const unassigned = orders.filter(
      (order) => isPickupPhase(order) && !orderRiderId(order),
    ).length;
    const awaitingPickup = orders.filter(
      (order) =>
        isPickupPhase(order) &&
        Boolean(orderRiderId(order)) &&
        order.shipmentProof?.status !== "pending_review",
    ).length;
    const review = orders.filter(
      (order) => order.shipmentProof?.status === "pending_review",
    ).length;
    const shipped = orders.filter((order) => order.orderStatus === "shipped").length;
    const completed = orders.filter((order) => order.orderStatus === "completed").length;
    return {
      unassigned,
      awaiting_pickup: awaitingPickup,
      review,
      shipped,
      completed,
      all: orders.length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const byTab = orders.filter((order) => {
      if (activeFilter === "unassigned") {
        return isPickupPhase(order) && !orderRiderId(order);
      }
      if (activeFilter === "awaiting_pickup") {
        return (
          isPickupPhase(order) &&
          Boolean(orderRiderId(order)) &&
          order.shipmentProof?.status !== "pending_review"
        );
      }
      if (activeFilter === "review") {
        return order.shipmentProof?.status === "pending_review";
      }
      if (activeFilter === "shipped") {
        return order.orderStatus === "shipped";
      }
      if (activeFilter === "completed") {
        return order.orderStatus === "completed";
      }
      return true;
    });

    const query = searchQuery.trim().toLowerCase();
    if (!query) return byTab;

    return byTab.filter((order) => {
      const customerName =
        order.shippingInfo?.recipientName ||
        [order.user?.firstName, order.user?.lastName].filter(Boolean).join(" ");
      const assignedName = resolveAssignedRiderLabel(order);
      const haystack = [
        order.orderNumber,
        customerName,
        order.shippingInfo?.contactNumber,
        order.user?.contactNumber,
        addressOf(order.shippingInfo),
        assignedName,
        itemSummary(order.orderItems),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [activeFilter, orders, resolveAssignedRiderLabel, searchQuery]);

  const handleAssign = useCallback(
    async (order, explicitRiderId) => {
      const currentRiderId = orderRiderId(order);
      const riderId =
        explicitRiderId !== undefined
          ? explicitRiderId
          : (riderSelections[order._id] ?? currentRiderId);
      if (riderId === currentRiderId) return;

      const result = await dispatch(assignRider(order._id, riderId));
      if (result?.success) {
        toast.success(result.message || "Rider assignment updated.");
        setRiderSelections((current) => {
          const next = { ...current };
          delete next[order._id];
          return next;
        });
        if (detailOrder?._id === order._id && result.order) {
          setDetailOrder((prev) =>
            prev ? { ...prev, assignedRider: result.order.assignedRider, assignedAt: result.order.assignedAt } : prev,
          );
        }
        dispatch(getAdminOrders());
      } else {
        toast.error(result?.message || "Unable to update the rider assignment.");
      }
    },
    [detailOrder?._id, dispatch, riderSelections],
  );

  const submitReview = async (decision) => {
    if (!reviewOrder) return;
    const result = await dispatch(
      reviewShipmentProof(reviewOrder._id, decision, reviewNote),
    );
    if (result?.success) {
      toast.success(result.message || "Pickup evidence reviewed.");
      setReviewOrder(null);
      setReviewNote("");
      if (detailOrder?._id === reviewOrder._id) {
        setDetailOrder(null);
      }
      dispatch(getAdminOrders());
    } else {
      toast.error(result?.message || "Unable to review the pickup evidence.");
    }
  };

  const filters = [
    ["unassigned", "Needs Rider", counts.unassigned],
    ["awaiting_pickup", "Awaiting Pickup", counts.awaiting_pickup],
    ["review", "Proof Review", counts.review],
    ["shipped", "Out for Delivery", counts.shipped],
    ["completed", "Delivered", counts.completed],
    ["all", "All Orders", counts.all],
  ];

  const columns = useMemo(
    () => [
      {
        field: "order",
        headerName: "Order",
        flex: 0.95,
        minWidth: 165,
        valueGetter: (_value, row) => row.orderNumber,
        renderCell: (params) => (
          <div className="flex min-w-0 w-full flex-col justify-center gap-1 leading-tight">
            <button
              type="button"
              onClick={() => setDetailOrder(params.row)}
              className="truncate text-left text-xs font-bold text-zinc-900 hover:text-emerald-700 hover:underline cursor-pointer"
            >
              {params.row.orderNumber}
            </button>
            <span className="text-[11px] text-zinc-500">
              {fmtDate(params.row.createdAt)}
            </span>
            <span
              className={`inline-flex w-fit items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                isCodUnpaid(params.row)
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-zinc-100 text-zinc-600 border border-zinc-200"
              }`}
            >
              {isCodUnpaid(params.row)
                ? `COD · ${money(params.row.totalPrice)}`
                : `Paid · ${money(params.row.totalPrice)}`}
            </span>
          </div>
        ),
      },
      {
        field: "customer",
        headerName: "Customer & Destination",
        flex: 1.35,
        minWidth: 230,
        valueGetter: (_value, row) =>
          row.shippingInfo?.recipientName ||
          [row.user?.firstName, row.user?.lastName].filter(Boolean).join(" "),
        renderCell: (params) => (
          <div className="flex min-w-0 w-full flex-col justify-center gap-0.5 leading-snug">
            <span className="truncate text-xs font-semibold text-zinc-900">
              {params.row.shippingInfo?.recipientName ||
                [params.row.user?.firstName, params.row.user?.lastName]
                  .filter(Boolean)
                  .join(" ") ||
                "Customer"}
            </span>
            <span
              className="line-clamp-2 text-[11px] text-zinc-600"
              title={addressOf(params.row.shippingInfo)}
            >
              {addressOf(params.row.shippingInfo)}
            </span>
            <span className="truncate text-[11px] text-zinc-500">
              {params.row.shippingInfo?.contactNumber ||
                params.row.user?.contactNumber ||
                "No contact number"}
            </span>
          </div>
        ),
      },
      {
        field: "items",
        headerName: "Parcel",
        flex: 1.05,
        minWidth: 180,
        valueGetter: (_value, row) => itemSummary(row.orderItems),
        renderCell: (params) => (
          <div className="flex min-w-0 w-full flex-col justify-center gap-1 leading-snug">
            <span
              className="line-clamp-2 text-[11px] text-zinc-700"
              title={itemSummary(params.row.orderItems)}
            >
              {itemSummary(params.row.orderItems)}
            </span>
            <span className="text-[10px] font-medium text-zinc-500">
              {params.row.shippingInfo?.fulfillmentMethod === "pickup"
                ? "Store pickup"
                : "Door-to-door delivery"}
            </span>
          </div>
        ),
      },
      {
        field: "orderStatus",
        headerName: "Order Status",
        width: 145,
        renderCell: (params) => (
          <span
            className={`admin-table-badge border text-[11px] font-semibold ${orderStatusBadgeClass(
              params.row.orderStatus,
            )}`}
          >
            {statusLabel(params.row.orderStatus)}
          </span>
        ),
      },
      {
        field: "assignedRider",
        headerName: "Assigned Rider",
        minWidth: 235,
        flex: 1.15,
        sortable: false,
        renderCell: (params) => {
          const currentRiderId = orderRiderId(params.row);
          const selected = riderSelections[params.row._id] ?? currentRiderId;
          const canAssign = isAssignable(params.row);

          if (!canAssign) {
            return (
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-xs font-medium text-zinc-700">
                  {currentRiderId
                    ? resolveAssignedRiderLabel(params.row)
                    : "Unassigned"}
                </span>
                <span className="text-[10px] text-zinc-400">
                  {params.row.orderStatus === "pending"
                    ? "Move to processing first"
                    : "Locked"}
                </span>
              </div>
            );
          }

          return (
            <div className="flex w-full min-w-0 items-center gap-1.5">
              <select
                value={selected}
                onChange={(event) =>
                  setRiderSelections((current) => ({
                    ...current,
                    [params.row._id]: event.target.value,
                  }))
                }
                disabled={ridersLoading || assigning}
                className="h-8 min-w-0 flex-1 rounded border border-zinc-300 bg-white px-2 text-[11px] text-zinc-800 focus:border-emerald-600 focus:outline-none disabled:bg-zinc-100"
                aria-label={`Assign rider to ${params.row.orderNumber}`}
              >
                <option value="">Unassigned</option>
                {riders.map((rider) => (
                  <option key={rider._id} value={rider._id}>
                    {riderName(rider)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleAssign(params.row)}
                disabled={assigning || selected === currentRiderId}
                className="h-8 shrink-0 rounded bg-emerald-700 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 cursor-pointer"
              >
                {currentRiderId ? "Save" : "Assign"}
              </button>
            </div>
          );
        },
      },
      {
        field: "proofs",
        headerName: "Pickup & Delivery Proof",
        minWidth: 195,
        flex: 0.95,
        sortable: false,
        renderCell: (params) => {
          const status = params.row.shipmentProof?.status || "not_uploaded";
          const info = proofInfo(status);
          const hasPod = Boolean(params.row.deliveryProof?.image?.url);
          const hasPickupImg = Boolean(params.row.shipmentProof?.image?.url);

          return (
            <div className="flex min-w-0 flex-col items-start gap-1.5">
              <span
                className={`admin-table-badge border text-[11px] font-semibold ${info.className}`}
              >
                {info.label}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {status === "pending_review" && (
                  <button
                    type="button"
                    onClick={() => {
                      setReviewOrder(params.row);
                      setReviewNote("");
                    }}
                    className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 cursor-pointer"
                  >
                    Review photo
                  </button>
                )}
                {status !== "pending_review" && hasPickupImg && (
                  <button
                    type="button"
                    onClick={() =>
                      setViewImage({
                        url: params.row.shipmentProof.image.url,
                        title: `Pickup evidence · ${params.row.orderNumber}`,
                      })
                    }
                    className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    View pickup
                  </button>
                )}
                {hasPod && (
                  <button
                    type="button"
                    onClick={() =>
                      setViewImage({
                        url: params.row.deliveryProof.image.url,
                        title: `Proof of delivery · ${params.row.orderNumber}`,
                      })
                    }
                    className="text-[11px] font-semibold text-zinc-700 hover:text-emerald-700 hover:underline cursor-pointer"
                  >
                    View POD
                  </button>
                )}
              </div>
            </div>
          );
        },
      },
      {
        field: "actions",
        headerName: "Details",
        width: 96,
        align: "right",
        headerAlign: "right",
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: (params) => (
          <button
            type="button"
            onClick={() => setDetailOrder(params.row)}
            className="inline-flex h-8 items-center rounded border border-zinc-200 bg-white px-2.5 text-[11px] font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 cursor-pointer"
          >
            Manage
          </button>
        ),
      },
    ],
    [
      assigning,
      handleAssign,
      resolveAssignedRiderLabel,
      riderSelections,
      riders,
      ridersLoading,
    ],
  );

  const summaryCards = [
    { key: "unassigned", label: "Needs rider", value: counts.unassigned },
    { key: "awaiting_pickup", label: "Awaiting pickup", value: counts.awaiting_pickup },
    {
      key: "review",
      label: "Proof review",
      value: counts.review,
      highlight: counts.review > 0,
    },
    { key: "shipped", label: "Out for delivery", value: counts.shipped },
    { key: "completed", label: "Delivered", value: counts.completed },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Dispatch Operations
          </p>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Dispatch &amp; Riders
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Assign riders to packed orders, verify pickup evidence, and inspect proof of delivery.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={refreshData}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer"
          >
            Refresh
          </button>
          <Link
            to="/admin/rider-applications"
            className="inline-flex h-9 items-center rounded-md border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
          >
            Rider applications
          </Link>
          <Link
            to="/admin/customers?role=rider"
            className="inline-flex h-9 items-center rounded-md bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            + Create rider
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={refreshData}
            className="font-semibold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 sm:grid-cols-5">
        {summaryCards.map((card) => {
          const isActive = activeFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveFilter(card.key)}
              className={`bg-white px-4 py-3 text-left transition-colors hover:bg-zinc-50 cursor-pointer ${
                isActive ? "ring-2 ring-inset ring-emerald-600/40 bg-emerald-50/30" : ""
              }`}
            >
              <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {card.label}
              </span>
              <span
                className={`mt-1 block text-xl font-bold ${
                  card.highlight ? "text-amber-700" : "text-zinc-900"
                }`}
              >
                {loading ? "—" : card.value}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-x-auto border-b border-zinc-200 pb-px lg:border-b-0">
          {filters.map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              onClick={() => setActiveFilter(value)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeFilter === value
                  ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                  : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  activeFilter === value
                    ? "bg-emerald-700 text-white"
                    : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {count}
              </span>
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search order #, customer, address, or rider..."
          className="h-9 w-full rounded-md border border-zinc-300 bg-white px-3 text-xs focus:border-emerald-600 focus:outline-none lg:max-w-xs"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
        <DataGrid
          rows={filteredOrders}
          columns={columns}
          getRowId={(row) => row._id}
          loading={loading}
          getRowHeight={() => "auto"}
          autoHeight
          disableRowSelectionOnClick
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          localeText={{
            noRowsLabel: "No orders match this dispatch filter.",
          }}
          sx={dispatchGridSx}
        />
      </div>

      {detailOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailOrder(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 p-5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Dispatch Record
                </p>
                <h2 className="mt-0.5 text-base font-bold text-zinc-900">
                  {detailOrder.orderNumber}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Placed {fmtDate(detailOrder.createdAt)} ·{" "}
                  {statusLabel(detailOrder.orderStatus)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="text-xl leading-none text-zinc-500 hover:text-zinc-900 cursor-pointer"
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Customer &amp; Delivery Address
                  </p>
                  <p className="mt-1.5 font-semibold text-zinc-900">
                    {detailOrder.shippingInfo?.recipientName ||
                      [detailOrder.user?.firstName, detailOrder.user?.lastName]
                        .filter(Boolean)
                        .join(" ") ||
                      "Customer"}
                  </p>
                  <p className="mt-1 leading-relaxed text-zinc-600">
                    {addressOf(detailOrder.shippingInfo)}
                  </p>
                  <p className="mt-1 text-zinc-500">
                    {detailOrder.shippingInfo?.contactNumber ||
                      detailOrder.user?.contactNumber ||
                      "No contact number"}
                  </p>
                </div>

                <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Payment &amp; Fulfillment
                  </p>
                  <p className="mt-1.5 font-semibold text-zinc-900">
                    {money(detailOrder.totalPrice)} ·{" "}
                    {isCodUnpaid(detailOrder) ? "Collect COD" : "Paid"}
                  </p>
                  <p className="mt-1 text-zinc-600">
                    Method: {statusLabel(detailOrder.paymentMethod)}
                  </p>
                  <p className="mt-1 text-zinc-600">
                    Assigned Rider: {resolveAssignedRiderLabel(detailOrder)}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-200 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Items ({detailOrder.orderItems?.length || 0})
                </p>
                <div className="mt-2 divide-y divide-zinc-100">
                  {(detailOrder.orderItems || []).map((item, index) => (
                    <div
                      key={`${item.product?._id || item.name}-${index}`}
                      className="flex items-center justify-between gap-4 py-1.5"
                    >
                      <span className="text-zinc-800">
                        {item.name} × {item.quantity}
                      </span>
                      <span className="font-semibold text-zinc-900">
                        {money(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {isAssignable(detailOrder) && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Assign / Reassign Rider
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <select
                      value={
                        riderSelections[detailOrder._id] ??
                        orderRiderId(detailOrder)
                      }
                      onChange={(event) =>
                        setRiderSelections((current) => ({
                          ...current,
                          [detailOrder._id]: event.target.value,
                        }))
                      }
                      disabled={ridersLoading || assigning}
                      className="h-9 flex-1 rounded border border-zinc-300 bg-white px-2.5 text-xs text-zinc-800 focus:border-emerald-600 focus:outline-none"
                    >
                      <option value="">Unassigned</option>
                      {riders.map((rider) => (
                        <option key={rider._id} value={rider._id}>
                          {riderName(rider)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAssign(detailOrder)}
                      disabled={
                        assigning ||
                        (riderSelections[detailOrder._id] ??
                          orderRiderId(detailOrder)) ===
                          orderRiderId(detailOrder)
                      }
                      className="h-9 rounded bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-500 cursor-pointer"
                    >
                      {orderRiderId(detailOrder) ? "Save rider" : "Assign rider"}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-zinc-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      Pickup Evidence
                    </span>
                    <span
                      className={`admin-table-badge border text-[10px] font-semibold ${
                        proofInfo(detailOrder.shipmentProof?.status).className
                      }`}
                    >
                      {proofInfo(detailOrder.shipmentProof?.status).label}
                    </span>
                  </div>
                  {detailOrder.shipmentProof?.image?.url ? (
                    <button
                      type="button"
                      onClick={() =>
                        setViewImage({
                          url: detailOrder.shipmentProof.image.url,
                          title: `Pickup evidence · ${detailOrder.orderNumber}`,
                        })
                      }
                      className="mt-2 block w-full overflow-hidden rounded border border-zinc-200 cursor-pointer"
                    >
                      <img
                        src={detailOrder.shipmentProof.image.url}
                        alt="Pickup evidence"
                        className="h-28 w-full object-cover"
                      />
                    </button>
                  ) : (
                    <p className="mt-2 text-[11px] text-zinc-400">
                      Not uploaded yet.
                    </p>
                  )}
                  {detailOrder.shipmentProof?.status === "pending_review" && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewOrder(detailOrder);
                        setReviewNote("");
                      }}
                      className="mt-2 w-full rounded bg-amber-600 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
                    >
                      Review pickup photo
                    </button>
                  )}
                </div>

                <div className="rounded-lg border border-zinc-200 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Proof of Delivery (POD)
                  </span>
                  {detailOrder.deliveryProof?.image?.url ? (
                    <button
                      type="button"
                      onClick={() =>
                        setViewImage({
                          url: detailOrder.deliveryProof.image.url,
                          title: `Proof of delivery · ${detailOrder.orderNumber}`,
                        })
                      }
                      className="mt-2 block w-full overflow-hidden rounded border border-zinc-200 cursor-pointer"
                    >
                      <img
                        src={detailOrder.deliveryProof.image.url}
                        alt="Proof of delivery"
                        className="h-28 w-full object-cover"
                      />
                    </button>
                  ) : (
                    <p className="mt-2 text-[11px] text-zinc-400">
                      Uploaded by rider upon delivery.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {reviewOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 p-5">
              <div>
                <h2 className="text-sm font-bold text-zinc-900">
                  Review pickup evidence
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Order {reviewOrder.orderNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="text-xl text-zinc-500 hover:text-zinc-900 cursor-pointer"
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
                <span className="text-xs font-semibold text-zinc-800">
                  Review note (optional)
                </span>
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
                  className="rounded-md border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => submitReview("rejected")}
                  disabled={reviewing}
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                >
                  Reject photo
                </button>
                <button
                  type="button"
                  onClick={() => submitReview("approved")}
                  disabled={reviewing}
                  className="rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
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
          <div
            className="w-full max-w-2xl rounded-xl bg-white p-3 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-3">
              <p className="text-sm font-bold text-zinc-900">{viewImage.title}</p>
              <button
                type="button"
                onClick={() => setViewImage(null)}
                className="text-xl text-zinc-500 hover:text-zinc-900 cursor-pointer"
                aria-label="Close photo"
              >
                ×
              </button>
            </div>
            <img
              src={viewImage.url}
              alt={viewImage.title}
              className="max-h-[75vh] w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
