import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  getMyOrders,
  getOrderDetails,
  cancelOrder,
} from "../../../actions/orderActions";
import { ProductImagePlaceholder } from "../../components/ProductImagePlaceholder";
import { toast } from "react-toastify";

const API = import.meta.env.VITE_API;

const fmt = (n) =>
  `₱${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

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

const statusLabel = (value) =>
  value === "completed"
    ? "Delivered"
    : String(value || "")
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()) || "—";

const statusCopy = {
  pending: "Your order is waiting for payment confirmation.",
  processing: "Your order has been acknowledged and packed, and is waiting for rider pickup.",
  shipped:
    "Your rider has picked up the parcel, Wearthly verified the pickup evidence, and it is on the way to you.",
  completed: "Your order was delivered. Proof of delivery is available below.",
  canceled: "This order was canceled.",
};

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

// Matches backend cancelMyOrder: once handed to a rider it can no longer be canceled.
const CANCELABLE_STATUSES = ["pending", "processing"];
const canCancelOrder = (order) => CANCELABLE_STATUSES.includes(order?.orderStatus);

const addressOf = (shipping) =>
  [
    shipping?.address,
    shipping?.barangay,
    shipping?.city,
    shipping?.province,
    shipping?.region,
    shipping?.postalCode,
  ]
    .filter(Boolean)
    .join(", ") || "Address not provided";

const riderName = (rider) =>
  [rider?.firstName, rider?.lastName].filter(Boolean).join(" ").trim() ||
  rider?.email ||
  "Rider";

export const Orders = () => {
  const dispatch = useDispatch();
  const [activeFilter, setActiveFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [viewProofImage, setViewProofImage] = useState(null);

  const { loading, orders = [], error } = useSelector((state) => state.myOrders);
  const {
    order: detailOrder,
    loading: detailsLoading,
    error: detailsError,
  } = useSelector((state) => state.orderDetails);
  const activeOrder =
    detailOrder?._id === selectedOrder?._id ? detailOrder : selectedOrder;

  const filters = [
    ["all", "All"],
    ["pending", "To Pay"],
    ["processing", "To Ship"],
    ["shipped", "To Receive"],
    ["completed", "Completed"],
    ["canceled", "Cancelled"],
  ];

  const filteredOrders = useMemo(
    () =>
      activeFilter === "all"
        ? orders
        : orders.filter((order) =>
            activeFilter === "completed"
              ? ["completed", "delivered"].includes(order.orderStatus)
              : order.orderStatus === activeFilter,
          ),
    [activeFilter, orders],
  );

  useEffect(() => {
    dispatch(getMyOrders());
  }, [dispatch]);

  const openDetails = async (order) => {
    setSelectedOrder(order);
    await dispatch(getOrderDetails(order._id));
  };

  const handleCancel = async (order) => {
    if (!canCancelOrder(order)) return;

    setCancellingId(order._id);
    const result = await dispatch(cancelOrder(order._id));
    setCancellingId(null);

    if (result?.success) {
      toast.success("Order canceled.");
      setSelectedOrder(null);
      dispatch(getMyOrders());
    } else {
      toast.error(result?.message || "Unable to cancel order.");
    }
  };

  const openReceipt = (order, format = "html") => {
    // Default view is the printable official report (the existing HTML invoice
    // with a "Print / Save PDF" action); ?format=pdf streams the same receipt
    // as a direct PDF file. Both are owner-protected server-side.
    const url =
      format === "pdf"
        ? `${API}/order/${order._id}/receipt?format=pdf`
        : `${API}/order/${order._id}/receipt`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-zinc-50 py-8 px-4">
      <main className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-emerald-700 font-semibold">
              Wearthly account
            </p>
            <h1 className="mt-1 text-2xl font-bold">My Orders</h1>
          </div>
          <Link to="/shop" className="text-xs text-emerald-700 hover:underline">
            Continue shopping
          </Link>
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto border-b border-zinc-200">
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
            Loading orders...
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}
        {!loading && !error && !filteredOrders.length && (
          <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center">
            <h2 className="font-bold">
              {orders.length ? "No orders in this status" : "No orders yet"}
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              {orders.length
                ? "Try another status filter."
                : "Your completed purchases will appear here."}
            </p>
          </div>
        )}

        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const shipmentStatus = order.shipmentProof?.status || "not_uploaded";
            const proofAvailable =
              shipmentStatus === "approved" || Boolean(order.deliveryProof?.image?.url);

            return (
              <article key={order._id} className="rounded-xl border border-zinc-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-zinc-500">
                      Order {order.orderNumber} · {fmtDateTime(order.createdAt)}
                    </p>
                    <h2 className="mt-1 font-bold text-zinc-900">
                      {statusLabel(order.orderStatus)}
                    </h2>
                  </div>
                  <span className="whitespace-nowrap font-bold">{fmt(order.totalPrice)}</span>
                </div>

                <div className="mt-4 divide-y border-t border-zinc-100">
                  {(order.orderItems || []).slice(0, 3).map((item) => (
                    <div key={`${order._id}-${item.product}`} className="flex gap-3 py-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded bg-zinc-100">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          <ProductImagePlaceholder name={item.name} category={item.itemType} compact />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{item.name}</p>
                        <p className="text-[11px] text-zinc-500">Qty: {item.quantity}</p>
                        {item.size && (
                          <span className="mt-1 inline-block rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                            Size: {item.size}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="whitespace-nowrap text-xs font-semibold">
                          {fmt(item.price * item.quantity)}
                        </span>
                        {["completed", "delivered"].includes(order.orderStatus) && (item.product?._id || item.product) && (
                          <Link
                            to={`/product/${item.product?._id || item.product}#reviews`}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                          >
                            Write Review
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                  {(order.orderItems || []).length > 3 && (
                    <p className="pt-3 text-[11px] text-zinc-500">
                      + {(order.orderItems || []).length - 3} more item(s)
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="admin-table-badge border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700">
                      {statusLabel(order.orderStatus)}
                    </span>
                    {proofAvailable && (
                      <span className="admin-table-badge border border-zinc-200 bg-zinc-50 text-[11px] font-medium text-zinc-600">
                        Rider proof available
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {order.orderStatus === "completed" && (
                      <button
                        type="button"
                        onClick={() => openReceipt(order, "html")}
                        className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer"
                      >
                        View receipt
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openDetails(order)}
                      className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer"
                    >
                      View order details
                    </button>
                  </div>
                </div>

                {canCancelOrder(order) && (
                  <button
                    type="button"
                    onClick={() => handleCancel(order)}
                    disabled={cancellingId === order._id}
                    className="mt-3 text-xs text-red-600 hover:underline disabled:opacity-40"
                  >
                    {cancellingId === order._id ? "Canceling..." : "Cancel order"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </main>

      {selectedOrder && activeOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-zinc-200 bg-white p-5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Order details
                </p>
                <h2 className="mt-1 text-lg font-bold text-zinc-900">
                  {activeOrder.orderNumber}
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Placed {fmtDateTime(activeOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="text-xl text-zinc-500 hover:text-zinc-900"
                aria-label="Close order details"
              >
                ×
              </button>
            </div>

            <div className="space-y-5 p-5 text-sm">
              {detailsLoading && (
                <p className="rounded border border-zinc-200 bg-zinc-50 p-2 text-center text-[11px] text-zinc-500">
                  Refreshing the latest order details...
                </p>
              )}
              {detailsError && (
                <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700">
                  {detailsError} Showing the saved order summary instead.
                </p>
              )}

              <section className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    Current status
                  </h3>
                  <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    {statusLabel(activeOrder.orderStatus)}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-700">
                  {activeOrder.orderStatus === "canceled" &&
                  activeOrder.paymentMethod === "qr_payment" &&
                  activeOrder.paymentProof?.status === "rejected"
                    ? activeOrder.paymentProof?.reviewNote ||
                      "This order failed and was automatically canceled due to QR payment verification issues."
                    : statusCopy[activeOrder.orderStatus] || "Your order status has been updated."}
                </p>
              </section>

              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-lg border border-zinc-200 p-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Delivery address
                  </h3>
                  <p className="mt-2 text-xs font-semibold text-zinc-900">
                    {activeOrder.shippingInfo?.recipientName ||
                      "Recipient not specified"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                    {addressOf(activeOrder.shippingInfo)}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {activeOrder.shippingInfo?.contactNumber || "No contact number"}
                  </p>
                  <p className="mt-1 break-all text-[11px] text-zinc-500">
                    {activeOrder.shippingInfo?.email || "No email provided"}
                  </p>
                </section>

                <section className="rounded-lg border border-zinc-200 p-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Assigned rider
                  </h3>
                  {activeOrder.assignedRider ? (
                    <div className="mt-2 space-y-1">
                      <p className="text-xs font-semibold text-zinc-900">
                        {riderName(activeOrder.assignedRider)}
                      </p>
                      {activeOrder.assignedRider?.contactNumber && (
                        <p className="text-[11px] text-zinc-600">
                          <a
                            href={`tel:${activeOrder.assignedRider.contactNumber}`}
                            className="text-emerald-700 hover:underline"
                          >
                            {activeOrder.assignedRider.contactNumber}
                          </a>
                        </p>
                      )}
                      <p className="text-[11px] text-zinc-500">
                        Assigned {fmtDateTime(activeOrder.assignedAt)}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-zinc-500">
                      No rider has been assigned yet.
                    </p>
                  )}
                </section>
              </div>

              <section>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Items
                </h3>
                <div className="divide-y rounded-lg border border-zinc-200">
                  {(activeOrder.orderItems || []).map((item) => (
                    <div key={`${activeOrder._id}-${item.product}`} className="flex gap-3 p-3">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded bg-zinc-100">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          <ProductImagePlaceholder name={item.name} category={item.itemType} compact />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-zinc-900">{item.name}</p>
                        <p className="text-[11px] text-zinc-500">
                          {fmt(item.price)} × {item.quantity}
                        </p>
                        {item.size && (
                          <span className="mt-1 inline-block rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                            Size: {item.size}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="whitespace-nowrap text-xs font-semibold">
                          {fmt(item.price * item.quantity)}
                        </span>
                        {["completed", "delivered"].includes(activeOrder.orderStatus) && (item.product?._id || item.product) && (
                          <Link
                            to={`/product/${item.product?._id || item.product}#reviews`}
                            onClick={() => setSelectedOrder(null)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                          >
                            Write Review
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-1.5 rounded-lg bg-zinc-50 p-3 text-xs">
                  <div className="flex justify-between text-zinc-600">
                    <span>Subtotal</span>
                    <span>{fmt(activeOrder.itemsPrice)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-600">
                    <span>Shipping</span>
                    <span>{fmt(activeOrder.shippingPrice)}</span>
                  </div>
                  <div className="flex justify-between border-t border-zinc-200 pt-2 font-bold text-zinc-900">
                    <span>Total</span>
                    <span>{fmt(activeOrder.totalPrice)}</span>
                  </div>
                </div>
              </section>

              <section className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-zinc-200 p-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Payment
                  </h3>
                  <p className="mt-2 text-xs font-semibold capitalize text-zinc-900">
                    {String(activeOrder.paymentMethod || "—").replaceAll("_", " ")}
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-600">
                    Status:{" "}
                    <span className="font-semibold capitalize">{activeOrder.paymentStatus || "—"}</span>
                  </p>
                  {activeOrder.paidAt && (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Paid {fmtDateTime(activeOrder.paidAt)}
                    </p>
                  )}
                  {activeOrder.paymentDetails?.referenceNumber && (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Reference: {activeOrder.paymentDetails.referenceNumber}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-zinc-200 p-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Fulfillment
                  </h3>
                  <p className="mt-2 text-xs font-semibold text-zinc-900">
                    {activeOrder.shippingInfo?.fulfillmentMethod === "pickup"
                      ? "Dealership pickup"
                      : "Door-to-door delivery"}
                  </p>
                  {activeOrder.shippingInfo?.branch && (
                    <p className="mt-1 text-[11px] text-zinc-600">
                      Branch: {activeOrder.shippingInfo.branch}
                    </p>
                  )}
                  {activeOrder.deliveredAt && (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Delivered {fmtDateTime(activeOrder.deliveredAt)}
                    </p>
                  )}
                </div>
              </section>

              <section className="space-y-3 rounded-lg border border-zinc-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Rider proof
                  </h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${proofBadgeClass(
                      activeOrder.shipmentProof?.status,
                    )}`}
                  >
                    {proofLabel(activeOrder.shipmentProof?.status)}
                  </span>
                </div>

                {(activeOrder.shipmentProof?.status === "approved" ||
                  activeOrder.shipmentProof?.status === "pending_review") &&
                activeOrder.shipmentProof?.image?.url ? (
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setViewProofImage({
                          url: activeOrder.shipmentProof.image.url,
                          title: `Pickup evidence · ${activeOrder.orderNumber}`,
                        })
                      }
                      className="group relative h-20 w-20 shrink-0 overflow-hidden rounded border border-zinc-200 transition-colors hover:border-emerald-400 cursor-pointer"
                      title="Click to view full photo"
                    >
                      <img
                        src={activeOrder.shipmentProof.image.url}
                        alt="Rider pickup evidence"
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900">
                        {activeOrder.shipmentProof.status === "approved"
                          ? "Pickup evidence verified by Wearthly"
                          : "Pickup evidence submitted"}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                        Uploaded {fmtDateTime(activeOrder.shipmentProof?.uploadedAt)}
                        {activeOrder.shipmentProof.status === "approved"
                          ? ` · Verified ${fmtDateTime(activeOrder.shipmentProof?.reviewedAt)}`
                          : " · Awaiting admin verification"}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setViewProofImage({
                            url: activeOrder.shipmentProof.image.url,
                            title: `Pickup evidence · ${activeOrder.orderNumber}`,
                          })
                        }
                        className="mt-1.5 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        View full photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    {activeOrder.shipmentProof?.status === "rejected"
                      ? "The submitted pickup evidence was rejected. Your rider will upload a new photo."
                      : "No pickup evidence has been uploaded yet."}
                  </p>
                )}

                {activeOrder.deliveryProof?.image?.url && (
                  <div className="flex items-start gap-3 border-t border-zinc-200 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setViewProofImage({
                          url: activeOrder.deliveryProof.image.url,
                          title: `Proof of delivery · ${activeOrder.orderNumber}`,
                        })
                      }
                      className="group relative h-20 w-20 shrink-0 overflow-hidden rounded border border-zinc-200 transition-colors hover:border-emerald-400 cursor-pointer"
                      title="Click to view full photo"
                    >
                      <img
                        src={activeOrder.deliveryProof.image.url}
                        alt="Proof of delivery"
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900">Proof of delivery</p>
                      <p className="mt-1 text-[11px] text-zinc-500">
                        Delivered{" "}
                        {fmtDateTime(
                          activeOrder.deliveryProof?.deliveredAt || activeOrder.deliveredAt,
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setViewProofImage({
                            url: activeOrder.deliveryProof.image.url,
                            title: `Proof of delivery · ${activeOrder.orderNumber}`,
                          })
                        }
                        className="mt-1.5 text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        View full photo
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {(activeOrder.orderStatus === "completed" || canCancelOrder(activeOrder)) && (
                <div className="border-t border-zinc-200 pt-4">
                  {activeOrder.orderStatus === "completed" && (
                    <p className="mb-2 text-[11px] text-zinc-500">
                      Your official Wearthly receipt can be printed or saved as a PDF.
                    </p>
                  )}
                  <div className="flex flex-wrap justify-end gap-2">
                    {activeOrder.orderStatus === "completed" && (
                      <>
                        <button
                          type="button"
                          onClick={() => openReceipt(activeOrder, "html")}
                          className="rounded-md border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer"
                        >
                          View receipt
                        </button>
                        <button
                          type="button"
                          onClick={() => openReceipt(activeOrder, "pdf")}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 cursor-pointer"
                        >
                          Download PDF
                        </button>
                      </>
                    )}
                    {canCancelOrder(activeOrder) && (
                      <button
                        type="button"
                        onClick={() => handleCancel(activeOrder)}
                        disabled={cancellingId === activeOrder._id}
                        className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                      >
                        {cancellingId === activeOrder._id ? "Canceling..." : "Cancel order"}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {viewProofImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewProofImage(null)}
        >
          <div
            className="w-full max-w-2xl rounded-xl bg-white p-3 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-3">
              <p className="text-sm font-bold text-zinc-900">{viewProofImage.title}</p>
              <button
                type="button"
                onClick={() => setViewProofImage(null)}
                className="text-xl text-zinc-500 hover:text-zinc-900 cursor-pointer"
                aria-label="Close photo"
              >
                ×
              </button>
            </div>
            <img
              src={viewProofImage.url}
              alt={viewProofImage.title}
              className="max-h-[75vh] w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
