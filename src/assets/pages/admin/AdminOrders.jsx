import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import { toast } from "react-toastify";
import { getAdminOrders, updateOrderStatus } from "../../../actions/orderActions";

const API = import.meta.env.VITE_API;
const statusOptions = [
  ["pending", "Pending"],
  ["processing", "Processing"],
  ["completed", "Delivered"],
  ["canceled", "Canceled"],
];

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

const statusLabel = (value) =>
  value === "completed"
    ? "Delivered"
    : String(value || "").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export const AdminOrders = () => {
  const dispatch = useDispatch();
  const { loading, orders = [], error } = useSelector((state) => state.adminOrders);
  const [savingId, setSavingId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState("");
  const [actionError, setActionError] = useState("");
  const [reviewingProof, setReviewingProof] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    dispatch(getAdminOrders());
  }, [dispatch]);

  const handleReviewPaymentProof = async (decision, reviewNote = "") => {
    if (!selectedOrder) return;
    setReviewingProof(true);
    try {
      const { data } = await axios.put(
        `${API}/admin/order/${selectedOrder._id}/payment-proof`,
        { decision, reviewNote },
        { withCredentials: true },
      );
      toast.success(
        data?.message || (decision === "approve" ? "QR payment approved." : "QR payment rejected."),
      );
      if (data?.order) {
        setSelectedOrder(data.order);
      }
      if (decision === "reject") {
        setShowRejectModal(false);
        setRejectReason("");
      }
      dispatch(getAdminOrders());
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update payment proof status.");
    } finally {
      setReviewingProof(false);
    }
  };

  const showDetails = (order) => {
    setActionError("");
    setSelectedOrder(order);
    setSelectedStatus(order.orderStatus);
  };

  const submitStatus = async () => {
    const order = selectedOrder;
    const nextStatus = selectedStatus;
    if (!order || nextStatus === order.orderStatus) return;
    if (nextStatus === order.orderStatus) return;

    setSavingId(order._id);
    setActionError("");
    const result = await dispatch(updateOrderStatus(order._id, { orderStatus: nextStatus }));
    setSavingId(null);

    if (result?.success) {
      setSelectedOrder((current) => current ? { ...current, orderStatus: nextStatus } : current);
      dispatch(getAdminOrders());
    } else {
      setActionError(result?.message || "The order status could not be updated.");
    }
  };

  const openReceipt = (orderId) => {
    window.open(`${API}/order/${orderId}/receipt?format=pdf`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Orders</h1>
          <p className="text-xs text-zinc-500 mt-1">
            Review customer information and submit fulfillment updates.
          </p>
        </div>
        <Link
          to="/admin/dispatch"
          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
        >
          Dispatch & Riders
        </Link>
      </div>

      {(error || actionError) && (
        <p className="p-3 bg-red-50 border border-red-200 text-red-700 rounded text-sm">
          {actionError || error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-zinc-500">Loading orders...</p>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50 border-b">
              <tr>
                <th className="p-4">Order</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Items</th>
                <th className="p-4">Total</th>
                <th className="p-4">Fulfillment</th>
                <th className="p-4">Order info</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                return (
                  <tr key={order._id} className="border-b last:border-0 align-top">
                    <td className="p-4 font-semibold whitespace-nowrap">{order.orderNumber}</td>
                    <td className="p-4">
                      <p>{order.user?.firstName} {order.user?.lastName}</p>
                      <p className="text-zinc-500">{order.user?.email || order.shippingInfo?.email}</p>
                    </td>
                    <td className="p-4">{order.orderItems?.reduce((sum, item) => sum + (item.quantity || 0), 0) || 0}</td>
                    <td className="p-4 whitespace-nowrap">{money(order.totalPrice)}</td>
                    <td className="p-4 capitalize whitespace-nowrap">{statusLabel(order.orderStatus)}</td>
                    <td className="p-4">
                      <div className="flex gap-2 whitespace-nowrap">
                        <button type="button" onClick={() => showDetails(order)} className="border rounded px-2.5 py-1.5 font-semibold hover:bg-zinc-50">
                          View details
                        </button>
                        <button type="button" onClick={() => openReceipt(order._id)} className="border rounded px-2.5 py-1.5 font-semibold hover:bg-zinc-50">
                          PDF receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!orders.length && <p className="p-6 text-center text-sm text-zinc-500">No orders yet.</p>}
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b flex items-start justify-between gap-4">
              <div>
                <h2 className="font-bold text-lg">Order {selectedOrder.orderNumber}</h2>
                <p className="text-xs text-zinc-500 mt-1">{statusLabel(selectedOrder.orderStatus)}</p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="text-zinc-500 hover:text-zinc-900 text-xl" aria-label="Close order details">×</button>
            </div>
            <div className="p-5 space-y-5 text-sm">
              <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <h3 className="text-xs uppercase tracking-wider font-bold text-emerald-800 mb-2">Fulfillment Status</h3>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <select
                    value={selectedStatus}
                    onChange={(event) => setSelectedStatus(event.target.value)}
                    disabled={savingId === selectedOrder._id || ["completed", "canceled"].includes(selectedOrder.orderStatus)}
                    className="border rounded px-3 py-2 bg-white flex-1"
                  >
                    {statusOptions.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={submitStatus}
                    disabled={selectedStatus === selectedOrder.orderStatus || savingId === selectedOrder._id || ["completed", "canceled"].includes(selectedOrder.orderStatus)}
                    className="rounded bg-emerald-700 px-4 py-2 text-white font-semibold disabled:opacity-40"
                  >
                    {savingId === selectedOrder._id ? "Saving..." : "Submit status"}
                  </button>
                </div>
                {["completed", "canceled"].includes(selectedOrder.orderStatus) && (
                  <p className="text-xs text-emerald-800 mt-2">This order is {selectedOrder.orderStatus === "completed" ? "delivered" : "canceled"} and can no longer be changed.</p>
                )}
              </section>
              <section>
                <h3 className="text-xs uppercase tracking-wider font-bold text-zinc-500 mb-2">Payment</h3>
                <p className="text-xs text-zinc-700">
                  Method:{" "}
                  <span className="font-semibold">
                    {selectedOrder.paymentMethod === "qr_payment"
                      ? "QR / Online Payment"
                      : selectedOrder.paymentMethod}
                  </span>
                  {" · "}
                  Status:{" "}
                  <span className="font-semibold capitalize">
                    {selectedOrder.paymentStatus || "pending"}
                  </span>
                </p>
                {selectedOrder.paymentMethod === "qr_payment" && selectedOrder.paymentProof?.url && (
                  <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-800">
                        QR Payment Proof (
                        {selectedOrder.paymentProof.status?.replace(/_/g, " ") || "pending review"})
                      </span>
                      <a
                        href={selectedOrder.paymentProof.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        Open full image
                      </a>
                    </div>
                    <img
                      src={selectedOrder.paymentProof.url}
                      alt="Customer QR payment proof"
                      className="max-h-64 w-auto rounded border border-zinc-200 object-contain bg-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleReviewPaymentProof("approve")}
                        disabled={
                          reviewingProof ||
                          selectedOrder.paymentProof.status === "approved" ||
                          ["completed", "delivered", "canceled"].includes(selectedOrder.orderStatus)
                        }
                        className="rounded bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
                      >
                        {reviewingProof ? "Saving..." : "Approve Payment"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectReason("");
                          setShowRejectModal(true);
                        }}
                        disabled={
                          reviewingProof ||
                          selectedOrder.paymentProof.status === "rejected" ||
                          ["completed", "delivered", "canceled"].includes(selectedOrder.orderStatus)
                        }
                        className="rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                      >
                        Reject Payment
                      </button>
                    </div>
                    {["completed", "delivered", "canceled"].includes(selectedOrder.orderStatus) && (
                      <p className="text-[11px] text-zinc-500">
                        Payment verification is locked because this order is already{" "}
                        {selectedOrder.orderStatus === "completed" ? "delivered" : selectedOrder.orderStatus}.
                      </p>
                    )}
                  </div>
                )}
              </section>
              <section>
                <h3 className="text-xs uppercase tracking-wider font-bold text-zinc-500 mb-2">Customer</h3>
                <p>{selectedOrder.user?.firstName} {selectedOrder.user?.lastName}</p>
                <p className="text-zinc-600">{selectedOrder.shippingInfo?.email || selectedOrder.user?.email}</p>
                <p className="text-zinc-600">{selectedOrder.shippingInfo?.contactNumber || selectedOrder.user?.contactNumber}</p>
              </section>
              <section>
                <h3 className="text-xs uppercase tracking-wider font-bold text-zinc-500 mb-2">Fulfillment</h3>
                <p>{selectedOrder.shippingInfo?.fulfillmentMethod === "pickup" ? "Pickup" : "Delivery"}</p>
                <p className="text-zinc-600">{selectedOrder.shippingInfo?.address}, {selectedOrder.shippingInfo?.barangay}, {selectedOrder.shippingInfo?.city} {selectedOrder.shippingInfo?.postalCode}</p>
                {selectedOrder.shippingInfo?.branch && <p className="text-zinc-600">Branch: {selectedOrder.shippingInfo.branch}</p>}
              </section>
              <section>
                <h3 className="text-xs uppercase tracking-wider font-bold text-zinc-500 mb-2">Items</h3>
                <div className="divide-y border rounded-lg">
                  {selectedOrder.orderItems?.map((item, index) => (
                    <div key={`${item.product?._id || item.name}-${index}`} className="p-3 flex justify-between gap-4">
                      <span className="flex flex-wrap items-center gap-2">
                        {item.name} × {item.quantity}
                        {item.size && (
                          <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700">
                            Size: {item.size}
                          </span>
                        )}
                      </span>
                      <span className="font-semibold">{money(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between font-bold mt-3"><span>Total</span><span>{money(selectedOrder.totalPrice)}</span></div>
              </section>
              <button type="button" onClick={() => openReceipt(selectedOrder._id)} className="w-full rounded bg-zinc-900 text-white py-2.5 font-semibold">
                Open PDF receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {showRejectModal && selectedOrder && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !reviewingProof && setShowRejectModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Reject QR Payment</h3>
              <p className="text-xs text-zinc-500 mt-1">
                Rejecting this payment will automatically cancel the order due to payment issues.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Reason for rejection
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Screenshot is unclear, wrong amount, or invalid reference..."
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs text-zinc-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                disabled={reviewingProof}
                className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleReviewPaymentProof("reject", rejectReason)}
                disabled={reviewingProof}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40 cursor-pointer"
              >
                {reviewingProof ? "Rejecting..." : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
