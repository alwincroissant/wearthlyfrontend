import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  getRiderOrders,
  resetRiderUpload,
  uploadDeliveryProof,
  uploadShipmentProof,
} from "../../../actions/riderActions";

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

const proofLabel = (value) =>
  ({
    not_uploaded: "Not Uploaded",
    pending_review: "Pending Review",
    approved: "Approved",
    rejected: "Rejected",
  })[value] || "Not Uploaded";

const proofBadgeClass = (value) => {
  if (value === "approved") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (value === "pending_review") return "border-amber-200 bg-amber-50 text-amber-700";
  if (value === "rejected") return "border-red-200 bg-red-50 text-red-700";
  return "border-zinc-200 bg-zinc-100 text-zinc-600";
};

const addressOf = (shipping) =>
  [shipping?.address, shipping?.barangay, shipping?.city, shipping?.province, shipping?.postalCode]
    .filter(Boolean)
    .join(", ") || "Delivery address not provided";

const itemSummary = (items = []) =>
  items.length
    ? `${items.reduce((sum, item) => sum + (item.quantity || 0), 0)} item(s) · ${items
        .map((item) => item.name)
        .join(", ")}`
    : "No items listed";

export const RiderDashboard = () => {
  const dispatch = useDispatch();
  const { orders = [], loading, error } = useSelector((state) => state.riderOrders);
  const { loading: uploading } = useSelector((state) => state.riderUpload);

  const [activeFilter, setActiveFilter] = useState("processing");
  const [files, setFiles] = useState({});
  const [previews, setPreviews] = useState({});
  const [viewImage, setViewImage] = useState(null);
  const previewsRef = useRef({});

  useEffect(() => {
    dispatch(getRiderOrders());
    return () => dispatch(resetRiderUpload());
  }, [dispatch]);

  useEffect(() => {
    previewsRef.current = previews;
  }, [previews]);

  useEffect(
    () => () => {
      Object.values(previewsRef.current).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    },
    [],
  );

  const filters = [
    ["processing", "To pick up"],
    ["shipped", "On the way"],
    ["completed", "Delivered"],
    ["all", "All"],
  ];

  const filteredOrders = useMemo(
    () => (activeFilter === "all" ? orders : orders.filter((order) => order.orderStatus === activeFilter)),
    [activeFilter, orders],
  );

  const handleFileChange = (orderId, event) => {
    const file = event.target.files?.[0];
    setFiles((current) => ({ ...current, [orderId]: file || null }));
    setPreviews((current) => {
      if (current[orderId]) URL.revokeObjectURL(current[orderId]);
      return { ...current, [orderId]: file ? URL.createObjectURL(file) : null };
    });
    event.target.value = "";
  };

  const submitProof = async (order, kind) => {
    const file = files[order._id];
    if (!file) {
      toast.error("Choose a photo first.");
      return;
    }

    const result = await dispatch(
      kind === "shipment"
        ? uploadShipmentProof(order._id, file)
        : uploadDeliveryProof(order._id, file),
    );

    if (result?.success) {
      toast.success(result.message || "Photo uploaded.");
      setFiles((current) => ({ ...current, [order._id]: null }));
      setPreviews((current) => {
        if (current[order._id]) URL.revokeObjectURL(current[order._id]);
        return { ...current, [order._id]: null };
      });
    } else {
      toast.error(result?.message || "Unable to upload the photo.");
    }
  };

  const uploadControl = (order, kind) => (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border border-zinc-300 bg-white px-3.5 text-xs font-semibold text-zinc-700 shadow-2xs transition-colors hover:bg-zinc-50 focus-within:ring-2 focus-within:ring-emerald-600/30">
        Choose photo
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(event) => handleFileChange(order._id, event)}
        />
      </label>
      <span className="min-w-0 flex-1 truncate text-[11px] text-zinc-500">
        {files[order._id]?.name || "PNG, JPG, or WEBP · max 2 MB"}
      </span>
      <button
        type="button"
        onClick={() => submitProof(order, kind)}
        disabled={uploading || !files[order._id]}
        className="h-9 rounded-md bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {uploading ? "Uploading..." : kind === "shipment" ? "Upload pickup evidence" : "Confirm delivery"}
      </button>
    </div>
  );

  const proofThumbnail = (image, title, onClick) =>
    image?.url ? (
      <button
        type="button"
        onClick={() => onClick({ url: image.url, title })}
        className="group mt-3 flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-2 text-left transition-colors hover:border-emerald-300"
      >
        <img
          src={image.url}
          alt={title}
          className="h-12 w-12 shrink-0 rounded object-cover"
        />
        <span className="text-[11px] font-semibold text-emerald-700 group-hover:underline">View {title.toLowerCase()}</span>
      </button>
    ) : null;

  return (
    <div className="min-h-screen bg-zinc-50 py-6 px-3 sm:px-6">
      <main className="mx-auto max-w-4xl space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Wearthly rider</p>
          <h1 className="mt-1 text-2xl font-bold text-zinc-900">My deliveries</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Upload pickup evidence, then confirm delivery with a final photo.
          </p>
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

        {loading && (
          <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
            Loading assigned orders...
          </div>
        )}

        {!loading && !filteredOrders.length && (
          <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center">
            <h2 className="font-bold text-zinc-900">No orders here</h2>
            <p className="mt-2 text-sm text-zinc-500">Orders assigned to you will appear here.</p>
          </div>
        )}

        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const shipmentStatus = order.shipmentProof?.status || "not_uploaded";
            const canUploadShipment = ["not_uploaded", "rejected"].includes(shipmentStatus);

            return (
              <article key={order._id} className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-zinc-500">{fmtDate(order.createdAt)}</p>
                    <h2 className="mt-1 font-bold text-zinc-900">{order.orderNumber}</h2>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    {statusLabel(order.orderStatus)}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <section className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Customer & address</h3>
                    <p className="mt-1.5 text-xs font-semibold text-zinc-900">
                      {order.shippingInfo?.recipientName ||
                        [order.user?.firstName, order.user?.lastName].filter(Boolean).join(" ") ||
                        "Customer"}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">{addressOf(order.shippingInfo)}</p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {order.shippingInfo?.contactNumber || order.user?.contactNumber || "No contact number"}
                    </p>
                  </section>
                  <section className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Parcel</h3>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-700">{itemSummary(order.orderItems)}</p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {order.shippingInfo?.fulfillmentMethod === "pickup" ? "Dealership pickup" : "Door-to-door delivery"}
                    </p>
                  </section>
                </div>

                {shipmentStatus === "rejected" && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                    <p className="text-xs font-semibold text-red-700">Pickup evidence rejected</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-red-600">
                      {order.shipmentProof?.note || "Please upload a clearer pickup photo."}
                    </p>
                  </div>
                )}

                {order.orderStatus === "processing" && (
                  <section className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-zinc-900">Step 1 · Pickup evidence</p>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${proofBadgeClass(shipmentStatus)}`}>
                        {proofLabel(shipmentStatus)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
                      Photograph the packed parcel at pickup. Admin must approve it before you can deliver.
                    </p>
                    {shipmentStatus === "approved" &&
                      proofThumbnail(order.shipmentProof?.image, "verified pickup evidence", setViewImage)}
                    {canUploadShipment ? (
                      uploadControl(order, "shipment")
                    ) : (
                      <p className="mt-2 text-[11px] text-zinc-500">
                        Uploaded {fmtDate(order.shipmentProof?.uploadedAt)} · awaiting admin review
                      </p>
                    )}
                    {previews[order._id] && (
                      <img
                        src={previews[order._id]}
                        alt="Selected pickup evidence preview"
                        className="mt-3 h-28 w-full rounded-lg border border-zinc-200 object-cover"
                      />
                    )}
                  </section>
                )}

                {order.orderStatus === "shipped" && (
                  <section className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-zinc-900">Step 2 · Proof of delivery</p>
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Pickup verified
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-zinc-600">
                      Upload a photo of the parcel at the customer to complete this delivery.
                    </p>
                    {uploadControl(order, "delivery")}
                    {previews[order._id] && (
                      <img
                        src={previews[order._id]}
                        alt="Selected proof of delivery preview"
                        className="mt-3 h-28 w-full rounded-lg border border-zinc-200 object-cover"
                      />
                    )}
                  </section>
                )}

                {order.orderStatus === "completed" && (
                  <section className="rounded-lg border border-zinc-200 bg-zinc-50/60 p-3">
                    <p className="text-xs font-semibold text-zinc-900">Delivery completed</p>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Confirmed {fmtDate(order.deliveryProof?.deliveredAt || order.deliveredAt)}
                    </p>
                    {proofThumbnail(order.deliveryProof?.image, "proof of delivery", setViewImage)}
                  </section>
                )}
              </article>
            );
          })}
        </div>
      </main>

      {viewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewImage(null)}
        >
          <div className="w-full max-w-lg rounded-xl bg-white p-3 shadow-xl" onClick={(event) => event.stopPropagation()}>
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
