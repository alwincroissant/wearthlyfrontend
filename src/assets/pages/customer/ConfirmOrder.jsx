import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { submitCheckout, resetCheckout } from "../../../actions/orderActions";
import { clearSuccessfulItems } from "../../../actions/cartActions";
import { ProductImagePlaceholder } from "../../components/ProductImagePlaceholder";
import { CheckoutStepper } from "../../components/CheckoutStepper";
import { toast } from "react-toastify";

const fmt = (n) => `₱${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

export const ConfirmOrder = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { cartItems = [], shippingInfo } = useSelector((state) => state.cart);
  const { loading, success, results, error } = useSelector((state) => state.checkout);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [paymentProof, setPaymentProof] = useState("");
  const [paymentProofName, setPaymentProofName] = useState("");
  const [showQrModal, setShowQrModal] = useState(false);
  const notified = useRef(false);
  const selectedItems = useMemo(() => cartItems.filter((item) => item.selected), [cartItems]);
  const shippingFee = shippingInfo?.fulfillmentMethod === "delivery" ? 350 : 0;
  const itemsTotal = selectedItems.reduce(
    (sum, item) => sum + (item.price || 0) * (item.quantity || 1),
    0,
  );
  const total = itemsTotal + shippingFee;
  const requiresDeliveryAddress = true;
  const isFilled = (value) => typeof value === "string" && value.trim().length > 0;
  const missingDeliveryFields = [
    !isFilled(shippingInfo?.address) && "street address",
    !isFilled(shippingInfo?.region) && "region",
    !isFilled(shippingInfo?.province) && "province",
    !isFilled(shippingInfo?.barangay) && "barangay",
    !isFilled(shippingInfo?.city) && "city",
    !/^\d{4}$/.test(String(shippingInfo?.postalCode || "").trim()) && "4-digit postal code",
  ].filter(Boolean);
  const hasCompleteDeliveryAddress = missingDeliveryFields.length === 0;
  const missingDeliveryMessage = missingDeliveryFields.length
    ? `Missing or invalid: ${missingDeliveryFields.join(", ")}.`
    : "";

  const fullAddress = [
    shippingInfo?.address,
    shippingInfo?.barangay,
    shippingInfo?.city,
    shippingInfo?.province,
    shippingInfo?.region,
    shippingInfo?.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  useEffect(() => {
    // Once the order is placed the cart is intentionally emptied. Do not run
    // the pre-checkout guard again or it will bounce the customer off the
    // success screen with a "complete your delivery details" warning.
    if (success) return;

    if (
      selectedItems.length === 0 ||
      !shippingInfo ||
      (requiresDeliveryAddress && !hasCompleteDeliveryAddress)
    ) {
      toast.warning(
        `Please complete your delivery details before continuing. ${missingDeliveryMessage}`.trim(),
      );
      navigate("/checkout/shipping", { replace: true });
    }
  }, [
    hasCompleteDeliveryAddress,
    navigate,
    requiresDeliveryAddress,
    selectedItems.length,
    shippingInfo,
    missingDeliveryMessage,
    success,
  ]);

  const handleProofUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file (PNG, JPG, etc.).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Screenshot must be 5 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPaymentProof(String(reader.result || ""));
      setPaymentProofName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const placeOrder = () => {
    if (!shippingInfo || (requiresDeliveryAddress && !hasCompleteDeliveryAddress)) {
      toast.warning(
        `Please complete your delivery details before placing the order. ${missingDeliveryMessage}`.trim(),
      );
      navigate("/checkout/shipping", { replace: true });
      return;
    }
    if (paymentMethod === "qr_payment" && !paymentProof) {
      toast.warning("Please upload your QR payment screenshot before placing the order.");
      return;
    }
    if (!agreedTerms) {
      toast.warning("Please agree to the checkout terms.");
      return;
    }
    dispatch(
      submitCheckout({
        checkoutSessionId: `wearthly-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        items: selectedItems.map((item) => ({
          productId: item.productId,
          quantity: item.isVehicle ? 1 : item.quantity,
          size: item.size || null,
          purchaseMethod: "cash",
        })),
        shippingInfo,
        paymentMethod,
        paymentDetails: {},
        ...(paymentMethod === "qr_payment" ? { paymentProof } : {}),
      }),
    );
  };

  useEffect(() => {
    if (!success || !results || notified.current) return;
    const checkoutResults = (results?.data || results)?.results || [];
    const itemIds = checkoutResults
      .filter((item) => item.status === "success")
      .map((item) => item.productId);
    if (itemIds.length) {
      notified.current = true;
      dispatch(
        clearSuccessfulItems(
          cartItems
            .filter((item) => itemIds.includes(item.productId))
            .map((item) => item.cartItemId),
        ),
      );
      toast.success("Order placed successfully.");
    }
  }, [cartItems, dispatch, results, success]);

  useEffect(() => {
    if (error) toast.error(error);
    return () => dispatch(resetCheckout());
  }, [dispatch, error]);

  if (success && results) {
    return (
      <div className="min-h-screen bg-zinc-50 py-16 px-4">
        <div className="max-w-lg mx-auto bg-white border border-zinc-200 rounded-xl p-8 text-center shadow-xs">
          <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
            <svg
              className="w-5 h-5 text-emerald-700"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold mt-4">Order received</h1>
          <p className="text-sm text-zinc-500 mt-2 leading-relaxed">
            Your Wearthly order has been recorded. We will confirm the next fulfillment step with
            you.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
            <span className="text-xs text-zinc-500">Payment method</span>
            <span className="text-xs font-bold text-zinc-900">COD</span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 mt-6">
            <Link
              to="/orders"
              className="flex-1 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors"
            >
              View my orders
            </Link>
            <Link
              to="/shop"
              className="flex-1 py-2.5 rounded-lg border border-zinc-300 hover:bg-zinc-50 text-zinc-700 text-sm font-semibold transition-colors"
            >
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 py-8 px-4 sm:px-6">
      <main className="max-w-6xl mx-auto">
        <CheckoutStepper activeStep={2} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl shadow-xs divide-y divide-zinc-100 overflow-hidden">
            <div className="p-6">
              <h1 className="text-xl font-bold tracking-tight text-zinc-900">Review and place order</h1>
              <p className="text-xs text-zinc-500 mt-1">
                Check your delivery details and confirm your order.
              </p>
            </div>

            <div className="p-6 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  Delivery details
                </h2>
                <Link
                  to="/checkout/shipping"
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  Edit
                </Link>
              </div>

              <div className="rounded-lg border border-zinc-200 p-4">
                <p className="text-sm font-semibold text-zinc-900">
                  {shippingInfo?.recipientName || "—"}
                </p>
                <p className="text-xs text-zinc-500 mt-1">{shippingInfo?.contactNumber || "—"}</p>
                {shippingInfo?.email && (
                  <p className="text-xs text-zinc-500 mt-0.5">{shippingInfo.email}</p>
                )}
                <p className="text-xs text-zinc-600 mt-3 leading-relaxed">{fullAddress || "—"}</p>
                {shippingInfo?.deliveryNotes && (
                  <p className="text-[11px] text-zinc-400 mt-2">
                    Note: {shippingInfo.deliveryNotes}
                  </p>
                )}
              </div>
            </div>

            <div className="p-6 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Payment method
              </h2>

              <label
                className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors ${
                  paymentMethod === "cod"
                    ? "border-emerald-600 bg-emerald-50/40"
                    : "border-zinc-200 bg-white hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cod"
                  checked={paymentMethod === "cod"}
                  onChange={() => setPaymentMethod("cod")}
                  className="mt-0.5 accent-emerald-600"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-zinc-900">COD</span>
                  <span className="block text-xs text-zinc-500 mt-0.5 leading-relaxed">
                    Cash on Delivery. Pay the full amount when your order arrives.
                  </span>
                </span>
              </label>

              <label
                className={`flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors ${
                  paymentMethod === "qr_payment"
                    ? "border-emerald-600 bg-emerald-50/40"
                    : "border-zinc-200 bg-white hover:border-zinc-300"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="qr_payment"
                  checked={paymentMethod === "qr_payment"}
                  onChange={() => setPaymentMethod("qr_payment")}
                  className="mt-0.5 accent-emerald-600"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-zinc-900">
                    QR / Online Payment
                  </span>
                  <span className="block text-xs text-zinc-500 mt-0.5 leading-relaxed">
                    Scan our QR code to pay via GCash, Maya, or bank app, then upload your payment
                    screenshot for admin verification.
                  </span>
                </span>
              </label>

              {paymentMethod === "qr_payment" && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="shrink-0 flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowQrModal(true)}
                        className="rounded-lg border border-zinc-200 bg-white p-3 hover:border-emerald-500 transition-colors cursor-pointer"
                        title="Click to enlarge QR code"
                      >
                        <svg
                          viewBox="0 0 100 100"
                          className="h-32 w-32 text-zinc-900"
                          aria-label="Wearthly QR Payment Code"
                        >
                          <rect width="100" height="100" fill="white" />
                          <rect x="6" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="5" />
                          <rect x="14" y="14" width="10" height="10" fill="currentColor" />
                          <rect x="68" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="5" />
                          <rect x="76" y="14" width="10" height="10" fill="currentColor" />
                          <rect x="6" y="68" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="5" />
                          <rect x="14" y="76" width="10" height="10" fill="currentColor" />
                          <rect x="40" y="10" width="6" height="6" fill="currentColor" />
                          <rect x="52" y="10" width="6" height="6" fill="currentColor" />
                          <rect x="40" y="22" width="12" height="6" fill="currentColor" />
                          <rect x="10" y="40" width="6" height="12" fill="currentColor" />
                          <rect x="24" y="46" width="10" height="6" fill="currentColor" />
                          <rect x="40" y="40" width="20" height="20" fill="currentColor" />
                          <rect x="46" y="46" width="8" height="8" fill="white" />
                          <rect x="68" y="40" width="10" height="6" fill="currentColor" />
                          <rect x="84" y="40" width="10" height="12" fill="currentColor" />
                          <rect x="40" y="68" width="6" height="12" fill="currentColor" />
                          <rect x="54" y="68" width="12" height="6" fill="currentColor" />
                          <rect x="74" y="68" width="16" height="6" fill="currentColor" />
                          <rect x="46" y="84" width="14" height="6" fill="currentColor" />
                          <rect x="68" y="80" width="10" height="10" fill="currentColor" />
                          <rect x="84" y="84" width="10" height="6" fill="currentColor" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowQrModal(true)}
                        className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        View larger QR
                      </button>
                    </div>
                    <div className="space-y-1.5 text-xs text-zinc-600">
                      <p className="font-semibold text-zinc-900">Scan to Pay: Wearthly Store</p>
                      <p>
                        Amount due:{" "}
                        <span className="font-bold text-emerald-700">{fmt(total)}</span>
                      </p>
                      <p className="text-[11px] text-zinc-500 leading-relaxed">
                        After completing the transfer, attach a clear screenshot of your receipt
                        below. Orders without proof cannot be submitted.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-zinc-200 pt-3">
                    <label className="block text-xs font-semibold text-zinc-800">
                      Payment proof screenshot <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofUpload}
                      className="block w-full text-xs text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-700 hover:file:bg-zinc-100 cursor-pointer"
                    />
                    {paymentProof ? (
                      <div className="flex items-center gap-3 rounded-md border border-emerald-200 bg-emerald-50/50 p-2.5">
                        <img
                          src={paymentProof}
                          alt="Payment proof preview"
                          className="h-14 w-14 rounded object-cover border border-zinc-200"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-zinc-800">
                            {paymentProofName || "Payment screenshot attached"}
                          </p>
                          <p className="text-[11px] text-emerald-700">Ready for admin review</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentProof("");
                            setPaymentProofName("");
                          }}
                          className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-700">
                        Please attach your payment screenshot to continue to checkout.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 bg-zinc-50">
              <label className="flex items-start gap-3 text-xs text-zinc-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={agreedTerms}
                  onChange={(event) => setAgreedTerms(event.target.checked)}
                  className="mt-0.5 accent-emerald-600"
                />
                <span className="leading-relaxed">
                  I confirm that my order and delivery details are accurate and agree to the store
                  terms.
                </span>
              </label>

              <div className="flex flex-col sm:flex-row gap-3 mt-5">
                <Link
                  to="/checkout/shipping"
                  className="flex-1 text-center py-2.5 border border-zinc-300 hover:bg-zinc-100 rounded-lg text-xs font-semibold text-zinc-700 transition-colors"
                >
                  Back
                </Link>
                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={loading || (paymentMethod === "qr_payment" && !paymentProof)}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? "Processing..." : "Place order"}
                </button>
              </div>
            </div>
          </section>

          <aside className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 sticky top-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="font-bold text-sm text-zinc-900">
                Order summary ({selectedItems.length}{" "}
                {selectedItems.length === 1 ? "item" : "items"})
              </h2>
              <Link to="/cart" className="text-xs font-semibold text-emerald-700 hover:underline">
                Edit cart
              </Link>
            </div>

            <div className="divide-y divide-zinc-100 max-h-80 overflow-y-auto pr-1">
              {selectedItems.map((item) => (
                <div key={item.cartItemId || item.productId} className="py-3 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-zinc-100 border border-zinc-200 shrink-0 overflow-hidden flex items-center justify-center">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ProductImagePlaceholder
                        name={item.name}
                        category={item.category}
                        compact
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-zinc-900 truncate">{item.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      Qty: {item.isVehicle ? 1 : item.quantity || 1}
                    </p>
                  </div>

                  <span className="text-xs font-semibold text-zinc-900 shrink-0">
                    {fmt((item.price || 0) * (item.isVehicle ? 1 : item.quantity || 1))}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-zinc-100 pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="font-medium text-zinc-900">{fmt(itemsTotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>Shipping fee</span>
                <span className="font-medium text-zinc-900">
                  {shippingFee > 0 ? fmt(shippingFee) : "Free"}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-zinc-900 pt-2 border-t border-zinc-100">
                <span>Total due</span>
                <span className="text-emerald-700">{fmt(total)}</span>
              </div>
            </div>

            <div className="rounded-lg bg-zinc-50 border border-zinc-200 px-3 py-2.5 flex items-center justify-between text-xs">
              <span className="text-zinc-500">Payment method</span>
              <span className="font-bold text-zinc-900">
                {paymentMethod === "qr_payment" ? "QR / Online Payment" : "COD"}
              </span>
            </div>
          </aside>
        </div>
      </main>

      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900">Wearthly QR Payment</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="mx-auto inline-block rounded-xl border border-zinc-200 bg-white p-4">
              <svg
                viewBox="0 0 100 100"
                className="h-64 w-64 sm:h-72 sm:w-72 text-zinc-900"
                aria-label="Wearthly QR Payment Code Enlarged"
              >
                <rect width="100" height="100" fill="white" />
                <rect x="6" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="5" />
                <rect x="14" y="14" width="10" height="10" fill="currentColor" />
                <rect x="68" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="5" />
                <rect x="76" y="14" width="10" height="10" fill="currentColor" />
                <rect x="6" y="68" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="5" />
                <rect x="14" y="76" width="10" height="10" fill="currentColor" />
                <rect x="40" y="10" width="6" height="6" fill="currentColor" />
                <rect x="52" y="10" width="6" height="6" fill="currentColor" />
                <rect x="40" y="22" width="12" height="6" fill="currentColor" />
                <rect x="10" y="40" width="6" height="12" fill="currentColor" />
                <rect x="24" y="46" width="10" height="6" fill="currentColor" />
                <rect x="40" y="40" width="20" height="20" fill="currentColor" />
                <rect x="46" y="46" width="8" height="8" fill="white" />
                <rect x="68" y="40" width="10" height="6" fill="currentColor" />
                <rect x="84" y="40" width="10" height="12" fill="currentColor" />
                <rect x="40" y="68" width="6" height="12" fill="currentColor" />
                <rect x="54" y="68" width="12" height="6" fill="currentColor" />
                <rect x="74" y="68" width="16" height="6" fill="currentColor" />
                <rect x="46" y="84" width="14" height="6" fill="currentColor" />
                <rect x="68" y="80" width="10" height="10" fill="currentColor" />
                <rect x="84" y="84" width="10" height="6" fill="currentColor" />
              </svg>
            </div>
            <p className="text-xs text-zinc-600">
              Amount due: <span className="font-bold text-emerald-700">{fmt(total)}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
