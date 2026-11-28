import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { DataGrid } from "@mui/x-data-grid";
import { toast } from "react-toastify";
import {
  getRiderOrders,
  resetRiderUpload,
  uploadDeliveryProof,
  uploadShipmentProof,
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

const isPickupPhase = (order) =>
  ["processing", "ready_for_pickup"].includes(order?.orderStatus);

const isCodUnpaid = (order) =>
  ["cod", "cash_on_delivery", "cash_on_releasing"].includes(
    String(order?.paymentMethod || "").toLowerCase(),
  ) && order?.paymentStatus !== "paid";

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

const proofStepInfo = (order) => {
  if (order.orderStatus === "completed") {
    return {
      label: "POD Verified",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }
  if (order.orderStatus === "shipped") {
    return {
      label: "Step 2 · Upload POD",
      className: "border-sky-200 bg-sky-50 text-sky-700",
    };
  }
  if (isPickupPhase(order)) {
    const status = order.shipmentProof?.status || "not_uploaded";
    if (status === "rejected") {
      return {
        label: "Pickup Rejected",
        className: "border-rose-200 bg-rose-50 text-rose-700",
      };
    }
    if (status === "pending_review") {
      return {
        label: "Pending Review",
        className: "border-amber-200 bg-amber-50 text-amber-800",
      };
    }
    if (status === "approved") {
      return {
        label: "Pickup Approved",
        className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      };
    }
    return {
      label: "Step 1 · Upload Pickup",
      className: "border-zinc-200 bg-zinc-100 text-zinc-700",
    };
  }
  return {
    label: statusLabel(order.orderStatus),
    className: "border-zinc-200 bg-zinc-100 text-zinc-600",
  };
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
    .join(", ") || "Delivery address not provided";

const itemSummary = (items = []) =>
  items.length
    ? `${items.reduce((sum, item) => sum + (item.quantity || 0), 0)} item(s) · ${items
        .map((item) => item.name)
        .join(", ")}`
    : "No items listed";

const riderGridSx = {
  ...adminDataGridSx,
  "& .MuiDataGrid-cell": {
    ...adminDataGridSx["& .MuiDataGrid-cell"],
    py: 1.5,
    alignItems: "center",
  },
};

export const RiderDashboard = () => {
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { orders = [], loading, error } = useSelector((state) => state.riderOrders);
  const { loading: uploading } = useSelector((state) => state.riderUpload);

  const [activeFilter, setActiveFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeOrderId, setActiveOrderId] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [viewImage, setViewImage] = useState(null);
  const previewRef = useRef(null);

  useEffect(() => {
    dispatch(getRiderOrders());
    return () => dispatch(resetRiderUpload());
  }, [dispatch]);

  useEffect(() => {
    previewRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  // Support deep-linking from RiderOverview: /rider/deliveries?order=ORD-...
  const targetOrderParam = searchParams.get("order");
  useEffect(() => {
    if (!targetOrderParam || !orders.length) return;
    const match = orders.find((o) => o.orderNumber === targetOrderParam);
    if (match) {
      setActiveOrderId(match._id);
      const next = new URLSearchParams(searchParams);
      next.delete("order");
      setSearchParams(next, { replace: true });
    }
  }, [orders, searchParams, setSearchParams, targetOrderParam]);

  const activeOrder = useMemo(
    () => orders.find((o) => o._id === activeOrderId) || null,
    [activeOrderId, orders],
  );

  const clearSelectedFile = useCallback(() => {
    setSelectedFile(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
  }, []);

  const openOrderModal = useCallback(
    (order) => {
      clearSelectedFile();
      setActiveOrderId(order._id);
    },
    [clearSelectedFile],
  );

  const closeOrderModal = useCallback(() => {
    clearSelectedFile();
    setActiveOrderId(null);
  }, [clearSelectedFile]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    setSelectedFile(file);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return file ? URL.createObjectURL(file) : null;
    });
    event.target.value = "";
  };

  const submitProof = async (order, kind) => {
    if (!selectedFile) {
      toast.error("Choose a photo first.");
      return;
    }

    const result = await dispatch(
      kind === "shipment"
        ? uploadShipmentProof(order._id, selectedFile)
        : uploadDeliveryProof(order._id, selectedFile),
    );

    if (result?.success) {
      toast.success(result.message || "Photo uploaded.");
      clearSelectedFile();
    } else {
      toast.error(result?.message || "Unable to upload the photo.");
    }
  };

  const counts = useMemo(() => {
    const toPickup = orders.filter(
      (order) =>
        isPickupPhase(order) &&
        order.shipmentProof?.status !== "pending_review",
    ).length;
    const awaitingReview = orders.filter(
      (order) =>
        isPickupPhase(order) &&
        order.shipmentProof?.status === "pending_review",
    ).length;
    const shipped = orders.filter((order) => order.orderStatus === "shipped").length;
    const completed = orders.filter((order) => order.orderStatus === "completed").length;
    return {
      to_pickup: toPickup,
      awaiting_review: awaitingReview,
      shipped,
      completed,
      all: orders.length,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const byTab = orders.filter((order) => {
      if (activeFilter === "to_pickup") {
        return (
          isPickupPhase(order) &&
          order.shipmentProof?.status !== "pending_review"
        );
      }
      if (activeFilter === "awaiting_review") {
        return (
          isPickupPhase(order) &&
          order.shipmentProof?.status === "pending_review"
        );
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
      const haystack = [
        order.orderNumber,
        customerName,
        order.shippingInfo?.contactNumber,
        order.user?.contactNumber,
        addressOf(order.shippingInfo),
        itemSummary(order.orderItems),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [activeFilter, orders, searchQuery]);

  const filters = [
    ["all", "All Assigned", counts.all],
    ["to_pickup", "To Pick Up", counts.to_pickup],
    ["awaiting_review", "Pending Review", counts.awaiting_review],
    ["shipped", "Out for Delivery", counts.shipped],
    ["completed", "Delivered", counts.completed],
  ];

  const columns = useMemo(
    () => [
      {
        field: "order",
        headerName: "Order",
        minWidth: 155,
        flex: 0.9,
        valueGetter: (_value, row) => row.orderNumber,
        renderCell: (params) => (
          <div className="flex min-w-0 flex-col gap-0.5 leading-tight">
            <button
              type="button"
              onClick={() => openOrderModal(params.row)}
              className="truncate text-left text-xs font-bold text-zinc-900 hover:text-emerald-700 hover:underline cursor-pointer"
            >
              {params.row.orderNumber}
            </button>
            <span className="text-[11px] text-zinc-500">
              {fmtDate(params.row.createdAt)}
            </span>
          </div>
        ),
      },
      {
        field: "customer",
        headerName: "Customer & Destination",
        minWidth: 230,
        flex: 1.4,
        valueGetter: (_value, row) =>
          row.shippingInfo?.recipientName ||
          [row.user?.firstName, row.user?.lastName].filter(Boolean).join(" "),
        renderCell: (params) => {
          const contact =
            params.row.shippingInfo?.contactNumber ||
            params.row.user?.contactNumber;
          return (
            <div className="flex min-w-0 flex-col gap-0.5 leading-snug">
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
              {contact ? (
                <a
                  href={`tel:${contact}`}
                  className="w-fit text-[11px] font-medium text-emerald-700 hover:underline"
                >
                  {contact}
                </a>
              ) : (
                <span className="text-[11px] text-zinc-400">No contact</span>
              )}
            </div>
          );
        },
      },
      {
        field: "parcel",
        headerName: "Parcel & Collection",
        minWidth: 185,
        flex: 1.1,
        valueGetter: (_value, row) => itemSummary(row.orderItems),
        renderCell: (params) => (
          <div className="flex min-w-0 flex-col gap-1 leading-snug">
            <span
              className="line-clamp-2 text-[11px] text-zinc-700"
              title={itemSummary(params.row.orderItems)}
            >
              {itemSummary(params.row.orderItems)}
            </span>
            {isCodUnpaid(params.row) ? (
              <span className="inline-flex w-fit items-center rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Collect COD · {money(params.row.totalPrice)}
              </span>
            ) : (
              <span className="inline-flex w-fit items-center rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                Paid · {money(params.row.totalPrice)}
              </span>
            )}
          </div>
        ),
      },
      {
        field: "orderStatus",
        headerName: "Status",
        width: 135,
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
        field: "proofStep",
        headerName: "Proof Step",
        minWidth: 165,
        flex: 0.9,
        sortable: false,
        renderCell: (params) => {
          const step = proofStepInfo(params.row);
          return (
            <div className="flex flex-col items-start gap-1">
              <span
                className={`admin-table-badge border text-[11px] font-semibold ${step.className}`}
              >
                {step.label}
              </span>
              {params.row.shipmentProof?.status === "rejected" &&
                params.row.shipmentProof?.note && (
                  <span
                    className="line-clamp-1 text-[10px] text-rose-600"
                    title={params.row.shipmentProof.note}
                  >
                    {params.row.shipmentProof.note}
                  </span>
                )}
            </div>
          );
        },
      },
      {
        field: "actions",
        headerName: "Action",
        width: 155,
        align: "right",
        headerAlign: "right",
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: (params) => {
          const order = params.row;
          const shipmentStatus = order.shipmentProof?.status || "not_uploaded";

          if (isPickupPhase(order) && shipmentStatus === "rejected") {
            return (
              <button
                type="button"
                onClick={() => openOrderModal(order)}
                className="inline-flex h-8 items-center rounded bg-rose-700 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-rose-800 cursor-pointer"
              >
                Re-upload pickup
              </button>
            );
          }
          if (isPickupPhase(order) && shipmentStatus === "not_uploaded") {
            return (
              <button
                type="button"
                onClick={() => openOrderModal(order)}
                className="inline-flex h-8 items-center rounded bg-emerald-700 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 cursor-pointer"
              >
                Upload pickup
              </button>
            );
          }
          if (order.orderStatus === "shipped") {
            return (
              <button
                type="button"
                onClick={() => openOrderModal(order)}
                className="inline-flex h-8 items-center rounded bg-emerald-700 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800 cursor-pointer"
              >
                Confirm delivery
              </button>
            );
          }
          return (
            <button
              type="button"
              onClick={() => openOrderModal(order)}
              className="inline-flex h-8 items-center rounded border border-zinc-200 bg-white px-3 text-[11px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer"
            >
              View details
            </button>
          );
        },
      },
    ],
    [openOrderModal],
  );

  const shipmentStatus = activeOrder?.shipmentProof?.status || "not_uploaded";
  const canUploadShipment =
    Boolean(activeOrder) &&
    isPickupPhase(activeOrder) &&
    ["not_uploaded", "rejected"].includes(shipmentStatus);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Rider Deliveries
          </p>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl">
            My deliveries
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Upload pickup evidence for admin approval, then confirm delivery with a final photo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => dispatch(getRiderOrders())}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
          title="Refresh assigned orders"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => dispatch(getRiderOrders())}
            className="font-semibold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0">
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
          placeholder="Search order #, customer, address, or item..."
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
            noRowsLabel: "No deliveries match this filter.",
          }}
          sx={riderGridSx}
        />
      </div>

      {activeOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeOrderModal}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 p-5">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Delivery Task
                </p>
                <h2 className="mt-0.5 text-base font-bold text-zinc-900">
                  {activeOrder.orderNumber}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {fmtDate(activeOrder.createdAt)} ·{" "}
                  {statusLabel(activeOrder.orderStatus)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeOrderModal}
                className="text-xl leading-none text-zinc-500 hover:text-zinc-900 cursor-pointer"
                aria-label="Close modal"
              >
                ×
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              {isCodUnpaid(activeOrder) ? (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                    Cash on Delivery — Collect Payment
                  </p>
                  <p className="mt-0.5 text-base font-bold text-amber-950">
                    {money(activeOrder.totalPrice)}
                  </p>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
                  <span className="font-semibold text-emerald-900">
                    Payment already settled
                  </span>
                  <span className="font-bold text-emerald-900">
                    {money(activeOrder.totalPrice)}
                  </span>
                </div>
              )}

              <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Customer &amp; Address
                </p>
                <p className="mt-1.5 font-semibold text-zinc-900">
                  {activeOrder.shippingInfo?.recipientName ||
                    [activeOrder.user?.firstName, activeOrder.user?.lastName]
                      .filter(Boolean)
                      .join(" ") ||
                    "Customer"}
                </p>
                <p className="mt-1 leading-relaxed text-zinc-600">
                  {addressOf(activeOrder.shippingInfo)}
                </p>
                {(activeOrder.shippingInfo?.contactNumber ||
                  activeOrder.user?.contactNumber) && (
                  <a
                    href={`tel:${
                      activeOrder.shippingInfo?.contactNumber ||
                      activeOrder.user?.contactNumber
                    }`}
                    className="mt-1.5 inline-block font-semibold text-emerald-700 hover:underline"
                  >
                    Call{" "}
                    {activeOrder.shippingInfo?.contactNumber ||
                      activeOrder.user?.contactNumber}
                  </a>
                )}
              </div>

              <div className="rounded-lg border border-zinc-200 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Parcel Items
                </p>
                <div className="mt-2 divide-y divide-zinc-100">
                  {(activeOrder.orderItems || []).map((item, idx) => (
                    <div
                      key={`${item.product?._id || item.name}-${idx}`}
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

              {shipmentStatus === "rejected" && isPickupPhase(activeOrder) && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                  <p className="font-semibold text-rose-800">
                    Pickup evidence rejected
                  </p>
                  <p className="mt-1 leading-relaxed text-rose-700">
                    {activeOrder.shipmentProof?.note ||
                      "Please upload a clearer pickup photo."}
                  </p>
                </div>
              )}

              {isPickupPhase(activeOrder) && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-zinc-900">
                      Step 1 · Pickup evidence
                    </p>
                    <span
                      className={`admin-table-badge border text-[10px] font-semibold ${
                        proofStepInfo(activeOrder).className
                      }`}
                    >
                      {proofStepInfo(activeOrder).label}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
                    Photograph the packed parcel at pickup. Admin must approve it before you can deliver.
                  </p>

                  {activeOrder.shipmentProof?.image?.url &&
                    shipmentStatus === "pending_review" && (
                      <div className="mt-3 space-y-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setViewImage({
                              url: activeOrder.shipmentProof.image.url,
                              title: `Pickup evidence · ${activeOrder.orderNumber}`,
                            })
                          }
                          className="block w-full overflow-hidden rounded-lg border border-zinc-200 cursor-pointer"
                        >
                          <img
                            src={activeOrder.shipmentProof.image.url}
                            alt="Uploaded pickup evidence"
                            className="h-36 w-full object-cover"
                          />
                        </button>
                        <p className="text-[11px] text-zinc-500">
                          Uploaded {fmtDate(activeOrder.shipmentProof?.uploadedAt)}{" "}
                          · awaiting admin review
                        </p>
                      </div>
                    )}

                  {canUploadShipment && (
                    <div className="mt-3 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border border-zinc-300 bg-white px-3.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50">
                          Choose photo
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="sr-only"
                            onChange={handleFileChange}
                          />
                        </label>
                        <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-500">
                          {selectedFile?.name || "PNG, JPG, or WEBP · max 2 MB"}
                        </span>
                        {selectedFile && (
                          <button
                            type="button"
                            onClick={clearSelectedFile}
                            className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      {previewUrl && (
                        <img
                          src={previewUrl}
                          alt="Selected pickup evidence preview"
                          className="h-36 w-full rounded-lg border border-zinc-200 object-cover"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => submitProof(activeOrder, "shipment")}
                        disabled={uploading || !selectedFile}
                        className="h-9 w-full rounded-md bg-emerald-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        {uploading ? "Uploading..." : "Upload pickup evidence"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activeOrder.orderStatus === "shipped" && (
                <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-zinc-900">
                      Step 2 · Proof of delivery
                    </p>
                    <span className="admin-table-badge border border-emerald-200 bg-emerald-50 text-[10px] font-semibold text-emerald-700">
                      Pickup verified
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-zinc-600">
                    Upload a photo of the parcel handed to the customer to complete this delivery.
                  </p>

                  {activeOrder.shipmentProof?.image?.url && (
                    <button
                      type="button"
                      onClick={() =>
                        setViewImage({
                          url: activeOrder.shipmentProof.image.url,
                          title: `Verified pickup · ${activeOrder.orderNumber}`,
                        })
                      }
                      className="flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white p-2 text-left hover:border-emerald-300 cursor-pointer"
                    >
                      <img
                        src={activeOrder.shipmentProof.image.url}
                        alt="Verified pickup"
                        className="h-10 w-10 rounded object-cover"
                      />
                      <span className="text-[11px] font-semibold text-emerald-700">
                        View verified pickup photo
                      </span>
                    </button>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border border-zinc-300 bg-white px-3.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50">
                      Choose photo
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={handleFileChange}
                      />
                    </label>
                    <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-500">
                      {selectedFile?.name || "PNG, JPG, or WEBP · max 2 MB"}
                    </span>
                    {selectedFile && (
                      <button
                        type="button"
                        onClick={clearSelectedFile}
                        className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Selected proof of delivery preview"
                      className="h-36 w-full rounded-lg border border-zinc-200 object-cover"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => submitProof(activeOrder, "delivery")}
                    disabled={uploading || !selectedFile}
                    className="h-9 w-full rounded-md bg-emerald-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    {uploading ? "Uploading..." : "Confirm delivery & upload POD"}
                  </button>
                </div>
              )}

              {activeOrder.orderStatus === "completed" && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-3">
                  <div>
                    <p className="font-semibold text-zinc-900">
                      Delivery completed
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      Confirmed{" "}
                      {fmtDate(
                        activeOrder.deliveryProof?.deliveredAt ||
                          activeOrder.deliveredAt,
                      )}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {activeOrder.shipmentProof?.image?.url && (
                      <button
                        type="button"
                        onClick={() =>
                          setViewImage({
                            url: activeOrder.shipmentProof.image.url,
                            title: `Pickup evidence · ${activeOrder.orderNumber}`,
                          })
                        }
                        className="overflow-hidden rounded-lg border border-zinc-200 bg-white text-left cursor-pointer"
                      >
                        <img
                          src={activeOrder.shipmentProof.image.url}
                          alt="Pickup evidence"
                          className="h-24 w-full object-cover"
                        />
                        <span className="block px-2 py-1 text-[10px] font-semibold text-zinc-700">
                          Pickup evidence
                        </span>
                      </button>
                    )}
                    {activeOrder.deliveryProof?.image?.url && (
                      <button
                        type="button"
                        onClick={() =>
                          setViewImage({
                            url: activeOrder.deliveryProof.image.url,
                            title: `Proof of delivery · ${activeOrder.orderNumber}`,
                          })
                        }
                        className="overflow-hidden rounded-lg border border-zinc-200 bg-white text-left cursor-pointer"
                      >
                        <img
                          src={activeOrder.deliveryProof.image.url}
                          alt="Proof of delivery"
                          className="h-24 w-full object-cover"
                        />
                        <span className="block px-2 py-1 text-[10px] font-semibold text-zinc-700">
                          Proof of delivery
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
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
            className="w-full max-w-lg rounded-xl bg-white p-3 shadow-xl"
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
