import { useState, useMemo, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  buildShippingSchema,
  shippingAddressSchema,
} from "../../schema/shippingSchema.js";
import { saveShippingInfo } from "../../../actions/cartActions";
import {
  getAddresses,
  addAddress,
  updateAddress,
  setDefaultAddress,
} from "../../../actions/profileActions";
import { ProductImagePlaceholder } from "../../components/ProductImagePlaceholder";
import { CheckoutStepper } from "../../components/CheckoutStepper";
import { toast } from "react-toastify";
import { PhilippineAddressSelector } from "../../components/PhilippineAddressSelector";

const fmt = (n) =>
  `₱${Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const clean = (value) => (typeof value === "string" ? value.trim() : value || "");

// Stored numbers may be formatted as +63 9xx, 09xx-xxx-xxxx, etc.
// Normalize them to the 11-digit 09XXXXXXXXX format the form validates.
const normalizePhone = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("63") && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith("9") && digits.length === 10) return `0${digits}`;
  return digits;
};

const FIELD_LABELS = {
  recipientName: "Full name",
  contactNumber: "Mobile number",
  email: "Email address",
  address: "Street address",
  street: "Street address",
  region: "Region",
  province: "Province",
  barangay: "Barangay",
  city: "City / Municipality",
  postalCode: "Postal code",
};

const ADDRESS_ERROR_FIELDS = [
  "postalCode",
  "address",
  "region",
  "province",
  "barangay",
  "city",
];

export const Shipping = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { cartItems = [], shippingInfo } = useSelector((state) => state.cart);
  const { user } = useSelector((state) => state.auth);
  const {
    addresses = [],
    addressesLoading = false,
    addressesUpdating = false,
  } = useSelector((state) => state.profile);

  const selectedItems = useMemo(
    () => cartItems.filter((i) => i.selected),
    [cartItems]
  );

  const selectedMotorcycles = useMemo(
    () => selectedItems.filter((i) => i.isVehicle),
    [selectedItems]
  );

  const selectedParts = useMemo(
    () => selectedItems.filter((i) => !i.isVehicle),
    [selectedItems]
  );

  // Only reuse saved checkout details that belong to the signed-in account.
  // Older persisted data has no ownerId, so it is treated as someone else's.
  const ownShippingInfo =
    shippingInfo?.ownerId && user?._id && shippingInfo.ownerId === user._id
      ? shippingInfo
      : {};

  // Address selection & inline management state
  const [explicitAddressId, setExplicitAddressId] = useState(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const defaultAddress =
    addresses.find((a) => a.isDefault) || addresses[0] || null;
  const selectedAddressId = explicitAddressId ?? defaultAddress?._id ?? null;

  const shippingSchema = useMemo(
    () =>
      buildShippingSchema({
        requireAddress: !isAddingNew && addresses.length > 0,
      }),
    [isAddingNew, addresses.length],
  );

  const accountFullName = user
    ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
    : "";

  const {
    control,
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm({
    mode: "onTouched",
    resolver: yupResolver(shippingSchema),
    defaultValues: {
      recipientName:
        accountFullName || clean(ownShippingInfo.recipientName),
      contactNumber: normalizePhone(
        ownShippingInfo.contactNumber || user?.contactNumber || "",
      ),
      email: clean(ownShippingInfo.email) || user?.email || "",

      // Fulfillment
      fulfillmentMethod: "delivery",
      partsFulfillmentMethod: "delivery",

      // Courier delivery address (if parts delivery chosen)
      address: clean(ownShippingInfo.address),
      region: clean(ownShippingInfo.region),
      province: clean(ownShippingInfo.province),
      barangay: clean(ownShippingInfo.barangay),
      city: clean(ownShippingInfo.city),
      postalCode: clean(ownShippingInfo.postalCode),
      deliveryNotes: clean(ownShippingInfo.deliveryNotes),

    },
  });

  const form = useWatch({ control });

  const {
    control: addressControl,
    register: registerAddress,
    setValue: setAddressValue,
    watch: watchAddress,
    handleSubmit: handleSubmitAddress,
    reset: resetAddress,
    trigger: triggerAddress,
    getFieldState: getAddressFieldState,
    formState: { errors: addressFormErrors },
  } = useForm({
    mode: "onTouched",
    resolver: yupResolver(shippingAddressSchema),
    defaultValues: {
      label: "Home",
      street: "",
      region: "",
      province: "",
      barangay: "",
      city: "",
      postalCode: "",
      isDefault: false,
    },
  });

  const addressForm = useWatch({ control: addressControl });

  // Fetch saved user addresses on mount
  useEffect(() => {
    if (user) {
      dispatch(getAddresses());
    }
  }, [dispatch, user]);

  const applyAddressToForm = (addr) => {
    setValue("address", clean(addr.street));
    setValue("region", clean(addr.region));
    setValue("province", clean(addr.province));
    setValue("barangay", clean(addr.barangay));
    setValue("city", clean(addr.city));
    setValue("postalCode", clean(addr.postalCode));
    clearErrors(["address", "region", "province", "barangay", "city", "postalCode"]);
  };

  // Synchronize saved addresses with the selected address (explicit or default)
  useEffect(() => {
    if (!addresses || addresses.length === 0) return;

    const activeAddress =
      addresses.find((a) => a._id === selectedAddressId) || defaultAddress;
    if (activeAddress) applyAddressToForm(activeAddress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses]);

  const selectAddress = (addr) => {
    setExplicitAddressId(addr._id);
    applyAddressToForm(addr);
    setIsAddingNew(false);
    setEditingAddressId(null);
  };

  const handleSetDefaultAddress = async (e, addressId) => {
    e.stopPropagation();
    const success = await dispatch(setDefaultAddress(addressId));
    if (success) {
      setExplicitAddressId(null);
      toast.success("Default address updated!");
    }
  };

  const startAddAddress = () => {
    setIsAddingNew(true);
    setEditingAddressId(null);
    resetAddress({
      label: "Home",
      street: "",
      region: "",
      province: "",
      barangay: "",
      city: "",
      postalCode: "",
      isDefault: addresses.length === 0,
    });
  };

  const startEditAddress = (addr) => {
    setEditingAddressId(addr._id);
    setIsAddingNew(false);
    resetAddress({
      label: addr.label || "Home",
      street: addr.street || "",
      region: addr.region || "",
      province: addr.province || "",
      barangay: addr.barangay || "",
      city: addr.city || "",
      postalCode: addr.postalCode || "",
      isDefault: addr.isDefault || false,
    });
  };

  const cancelAddressForm = () => {
    setIsAddingNew(false);
    setEditingAddressId(null);
  };

  const handleSaveNewAddress = async (data) => {
    const res = await dispatch(addAddress(data));
    if (!res) return;

    toast.success("Delivery address saved!");
    const saved = typeof res === "object" ? res : null;
    const newId = saved?._id || null;

    if (newId) setExplicitAddressId(newId);
    setValue("address", saved?.street || data.street);
    setValue("region", saved?.region || data.region);
    setValue("province", saved?.province || data.province);
    setValue("barangay", saved?.barangay || data.barangay);
    setValue("city", saved?.city || data.city);
    setValue("postalCode", saved?.postalCode || data.postalCode);
    clearErrors(["address", "barangay", "city", "postalCode"]);

    setIsAddingNew(false);
    setEditingAddressId(null);
  };

  const handleUpdateAddress = async (data) => {
    const res = await dispatch(updateAddress(editingAddressId, data));
    if (!res) return;

    toast.success("Address updated successfully!");
    if (selectedAddressId === editingAddressId) {
      setValue("address", data.street);
      setValue("region", data.region);
      setValue("province", data.province);
      setValue("barangay", data.barangay);
      setValue("city", data.city);
      setValue("postalCode", data.postalCode);
      clearErrors(["address", "barangay", "city", "postalCode"]);
    }
    setIsAddingNew(false);
    setEditingAddressId(null);
  };

  // Calculations
  const partsTotal = selectedParts.reduce(
    (sum, i) => sum + (i.price || 0) * (i.quantity || 1),
    0
  );
  const motoCashTotal = selectedMotorcycles.reduce(
    (sum, m) => sum + (m.price || 0),
    0,
  );

  const shippingFee =
    350;
  const grandTotal =
    partsTotal + motoCashTotal + shippingFee;

  const handleInvalid = (formErrors) => {
    const invalid = Object.entries(formErrors).filter(([, error]) => error?.message);
    if (!invalid.length) {
      toast.error("Please fill in all required fields before proceeding.");
      return;
    }
    const [field, error] = invalid[0];
    const label = FIELD_LABELS[field] || field;
    toast.error(
      invalid.length === 1
        ? `${label}: ${error.message}`
        : `${label}: ${error.message} (${invalid.length} fields need attention)`,
    );
  };

  const handleContinue = async (data) => {
    const payload = {
      ...data,
      fulfillmentMethod: "delivery",
      partsFulfillmentMethod: "delivery",
      ownerId: user?._id || null,
    };

    // If adding a new address (or none saved yet), validate and save it first
    if (isAddingNew || addresses.length === 0) {
      const addressValid = await triggerAddress();
      if (!addressValid) {
        const addressFields = ["street", "region", "province", "barangay", "city", "postalCode"];
        const firstInvalid = addressFields.find(
          (field) => getAddressFieldState(field).invalid,
        );
        const label = FIELD_LABELS[firstInvalid] || "Delivery address";
        const message = firstInvalid
          ? getAddressFieldState(firstInvalid)?.error?.message
          : null;
        toast.error(message ? `${label}: ${message}` : "Please fill in all required delivery address fields.");
        return;
      }

      const addressDraft = shippingAddressSchema.cast(addressForm);
      const res = await dispatch(addAddress(addressDraft));
      if (!res) {
        toast.error("Failed to save delivery address.");
        return;
      }

      const saved = typeof res === "object" ? res : null;
      payload.address = saved?.street || addressDraft.street;
      payload.region = saved?.region || addressDraft.region;
      payload.province = saved?.province || addressDraft.province;
      payload.barangay = saved?.barangay || addressDraft.barangay;
      payload.city = saved?.city || addressDraft.city;
      payload.postalCode = saved?.postalCode || addressDraft.postalCode;

      if (saved?._id) setExplicitAddressId(saved._id);
      setIsAddingNew(false);
      setEditingAddressId(null);
    }

    dispatch(saveShippingInfo(payload));
    navigate("/checkout/confirm");
  };

  if (selectedItems.length === 0) {
    return (
      <div className="min-h-[70vh] bg-zinc-50 flex items-center justify-center p-6">
        <div className="bg-white border border-zinc-200 rounded-xl p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center mx-auto text-zinc-500">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-zinc-900">Your Checkout is Empty</h2>
          <p className="text-sm text-zinc-500">
            You don't have any items selected for checkout. Return to your shopping cart to select products.
          </p>
          <Link
            to="/cart"
            className="inline-block w-full py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-sm rounded-lg transition-colors"
          >
            Return to Cart
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 antialiased py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Progress Stepper Bar */}
        <CheckoutStepper activeStep={1} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Form (7 cols) */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit(handleContinue, handleInvalid)}
              className="bg-white border border-zinc-200 rounded-xl shadow-xs divide-y divide-zinc-100 overflow-hidden"
              noValidate
            >
              {/* Header */}
              <div className="p-6">
                <h1 className="text-xl font-bold tracking-tight text-zinc-900">
                  Fulfillment & Contact Details
                </h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Please provide your contact details and delivery address.
                </p>
              </div>

              {/* Section 1: Customer Contact */}
              <div className="p-6 space-y-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  1. Contact Information
                </h2>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-medium text-zinc-700">
                      Full Name
                    </label>
                    <Link
                      to="/profile/personal-info"
                      className="text-[11px] font-medium text-emerald-700 hover:underline"
                    >
                      Change in personal info
                    </Link>
                  </div>
                  <input type="hidden" {...register("recipientName")} />
                  <div className="w-full px-3 py-2 text-sm border border-zinc-200 bg-zinc-50 text-zinc-800 rounded-lg">
                    {form.recipientName || accountFullName || "—"}
                  </div>
                  {errors.recipientName && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.recipientName.message}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      placeholder="09171234567"
                      {...register("contactNumber")}
                      className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-1 transition-colors ${
                        errors.contactNumber
                          ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                          : "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-900"
                      }`}
                    />
                    {errors.contactNumber && (
                      <p className="text-[11px] text-red-600 mt-1">{errors.contactNumber.message}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      placeholder="juan@example.com"
                      {...register("email")}
                      className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-1 transition-colors ${
                        errors.email
                          ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                          : "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-900"
                      }`}
                    />
                    {errors.email && (
                      <p className="text-[11px] text-red-600 mt-1">{errors.email.message}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Fulfillment & Logistics */}
              <div className="p-6 space-y-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                  2. Delivery Details
                </h2>
                <div className="space-y-4">
                    <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-4 mt-3">
                        {/* Header */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                          <div>
                            <span className="text-xs font-bold text-zinc-900 block">
                              Delivery Address
                            </span>
                            <span className="text-[11px] text-zinc-500">
                              {editingAddressId
                                ? "Modify the selected address details below."
                                : isAddingNew || addresses.length === 0
                                ? "Enter address details below to save and use for this order."
                                : "Select a delivery destination from your saved address book."}
                            </span>
                          </div>

                          {!editingAddressId && !isAddingNew && addresses.length > 0 && (
                            <button
                              type="button"
                              onClick={startAddAddress}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                              </svg>
                              Add New Address
                            </button>
                          )}
                        </div>

                        {/* Loading State */}
                        {addressesLoading && (
                          <div className="p-4 border border-zinc-200 bg-white rounded-lg text-center text-xs text-zinc-500 animate-pulse">
                            Loading saved addresses...
                          </div>
                        )}

                        {/* Mode 1: Select saved addresses */}
                        {!addressesLoading && !editingAddressId && !isAddingNew && addresses.length > 0 && (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {addresses.map((addr) => {
                                const isSelected =
                                  selectedAddressId === addr._id ||
                                  (form.address &&
                                    form.address.trim().toLowerCase() === addr.street?.trim().toLowerCase() &&
                                    form.city &&
                                    form.city.trim().toLowerCase() === addr.city?.trim().toLowerCase());

                                return (
                                  <div
                                    key={addr._id}
                                    onClick={() => selectAddress(addr)}
                                    className={`relative p-3.5 border rounded-lg cursor-pointer transition-all text-xs flex flex-col justify-between ${
                                      isSelected
                                        ? "border-emerald-600 bg-emerald-50/25 ring-1 ring-emerald-600 shadow-xs"
                                        : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/50"
                                    }`}
                                  >
                                    <div>
                                      <div className="flex items-center justify-between gap-2 mb-1.5">
                                        <div className="flex items-center gap-2">
                                          <input
                                            type="radio"
                                            name="selectedAddressCard"
                                            checked={Boolean(isSelected)}
                                            onChange={() => selectAddress(addr)}
                                            className="accent-emerald-600 cursor-pointer"
                                          />
                                          <span className="font-bold text-zinc-900 uppercase text-[11px] tracking-wide">
                                            {addr.label || "Address"}
                                          </span>
                                        </div>
                                        {addr.isDefault && (
                                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 border border-emerald-200/60 px-1.5 py-0.5 rounded">
                                            DEFAULT
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-zinc-800 font-medium leading-snug pl-5">
                                        {addr.street}
                                      </p>
                                      <p className="text-zinc-500 text-[11px] mt-0.5 pl-5">
                                        {addr.barangay}, {addr.city} {addr.postalCode}
                                      </p>
                                      {!/^\d{4}$/.test(clean(addr.postalCode)) && (
                                        <p className="text-[11px] text-red-600 mt-0.5 pl-5">
                                          Postal code missing. Edit this address to fix it.
                                        </p>
                                      )}
                                    </div>

                                    <div className="mt-3 pt-2 border-t border-zinc-100 flex items-center justify-between pl-5">
                                      <span className="text-[11px] text-zinc-400">
                                        {isSelected ? "Delivering here" : "Click to select"}
                                      </span>
                                      <div className="flex items-center gap-3">
                                        {!addr.isDefault && (
                                          <button
                                            type="button"
                                            onClick={(e) => handleSetDefaultAddress(e, addr._id)}
                                            className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                                          >
                                            Set as default
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            startEditAddress(addr);
                                          }}
                                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 hover:text-zinc-900 hover:underline cursor-pointer"
                                        >
                                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                          </svg>
                                          Edit
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            {ADDRESS_ERROR_FIELDS.some((field) => errors[field]) && (
                              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 space-y-1">
                                {ADDRESS_ERROR_FIELDS.filter((field) => errors[field]).map(
                                  (field) => (
                                    <p key={field} className="text-[11px] text-red-700">
                                      {FIELD_LABELS[field]}: {errors[field].message}
                                    </p>
                                  ),
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Mode 2: Add New Address */}
                        {!addressesLoading && !editingAddressId && (isAddingNew || addresses.length === 0) && (
                          <div className="p-4 bg-white border border-zinc-200 rounded-lg space-y-3.5 text-xs">
                            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                              <span className="font-bold text-zinc-900 uppercase tracking-wide text-[11px]">
                                {addresses.length === 0 ? "Add Delivery Address" : "New Delivery Address"}
                              </span>
                              {addresses.length > 0 && (
                                <button
                                  type="button"
                                  onClick={cancelAddressForm}
                                  className="text-zinc-500 hover:text-zinc-800 font-medium cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>

                            {addresses.length === 0 && (
                              <p className="text-zinc-500 text-[11px] bg-zinc-50 p-2.5 rounded border border-zinc-200">
                                No delivery address on file. Please enter your address below — it will be saved to your address book and used for this shipment.
                              </p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-zinc-600 font-medium mb-1">
                                  Address Label
                                </label>
                                <select
                                  {...registerAddress("label")}
                                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
                                >
                                  <option value="Home">Home</option>
                                  <option value="Work">Work / Office</option>
                                  <option value="Warehouse">Warehouse</option>
                                  <option value="Other">Other</option>
                                </select>
                              </div>

                            </div>

                            <PhilippineAddressSelector
                              register={registerAddress}
                              setValue={setAddressValue}
                              watch={watchAddress}
                              errors={addressFormErrors}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-zinc-600 font-medium mb-1">
                                  Postal Code <span className="text-red-500">*</span>
                                </label>
                                <input
                                  type="text"
                                  {...registerAddress("postalCode")}
                                  placeholder="1630"
                                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none ${
                                    addressFormErrors.postalCode ? "border-red-500" : "border-zinc-300 focus:border-zinc-900"
                                  }`}
                                />
                                {addressFormErrors.postalCode && (
                                  <p className="text-[11px] text-red-600 mt-1">{addressFormErrors.postalCode.message}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                              <label className="flex items-center gap-2 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  {...registerAddress("isDefault")}
                                  className="accent-emerald-600 rounded"
                                />
                                <span className="text-[11px] text-zinc-600">Save as default delivery address</span>
                              </label>

                              <div className="flex items-center gap-2">
                                {addresses.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={cancelAddressForm}
                                    className="px-3 py-1.5 border border-zinc-300 rounded-lg text-zinc-700 hover:bg-zinc-50 font-medium text-xs cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={addressesUpdating}
                                  onClick={handleSubmitAddress(handleSaveNewAddress)}
                                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                                >
                                  {addressesUpdating && (
                                    <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                                    </svg>
                                  )}
                                  Save & Use Address
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Mode 3: Edit Existing Address */}
                        {!addressesLoading && Boolean(editingAddressId) && (
                          <div className="p-4 bg-white border border-emerald-600/40 rounded-lg space-y-3.5 text-xs ring-1 ring-emerald-600/20">
                            <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                              <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                                <span className="font-bold text-zinc-900 uppercase tracking-wide text-[11px]">
                                  Edit Delivery Address
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={cancelAddressForm}
                                className="text-zinc-500 hover:text-zinc-800 font-medium cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-zinc-600 font-medium mb-1">
                                  Address Label
                                </label>
                                <select
                                  {...registerAddress("label")}
                                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
                                >
                                  <option value="Home">Home</option>
                                  <option value="Work">Work / Office</option>
                                  <option value="Warehouse">Warehouse</option>
                                  <option value="Other">Other</option>
                                </select>
                              </div>

                            </div>

                            <PhilippineAddressSelector
                              register={registerAddress}
                              setValue={setAddressValue}
                              watch={watchAddress}
                              errors={addressFormErrors}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block text-zinc-600 font-medium mb-1">
                                  Postal Code <span className="text-red-500">*</span>
                                </label>
                                <input
                                  type="text"
                                  {...registerAddress("postalCode")}
                                  className={`w-full px-3 py-2 text-xs bg-white border rounded-lg focus:outline-none ${
                                    addressFormErrors.postalCode ? "border-red-500" : "border-zinc-300 focus:border-zinc-900"
                                  }`}
                                />
                                {addressFormErrors.postalCode && (
                                  <p className="text-[11px] text-red-600 mt-1">{addressFormErrors.postalCode.message}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                              <button
                                type="button"
                                onClick={cancelAddressForm}
                                className="px-3 py-1.5 border border-zinc-300 rounded-lg text-zinc-700 hover:bg-zinc-50 font-medium text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={addressesUpdating}
                                onClick={handleSubmitAddress(handleUpdateAddress)}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                              >
                                {addressesUpdating && (
                                  <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                                  </svg>
                                )}
                                Save Changes
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Delivery Notes */}
                        <div className="pt-1">
                          <label className="block text-xs text-zinc-600 mb-1">
                            Delivery Notes (Optional)
                          </label>
                          <input
                            type="text"
                            placeholder="Landmark, gate access, or recipient instructions"
                            {...register("deliveryNotes")}
                            className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-zinc-900"
                          />
                        </div>
                    </div>
                </div>
              </div>

              {/* Section 3: Financing Verification (Only if installment motorcycle in cart) */}
              {/* Submit Button & Back Action */}
              <div className="p-6 bg-zinc-50 flex flex-col sm:flex-row items-center justify-between gap-3">
                <Link
                  to="/cart"
                  className="w-full sm:w-auto px-4 py-2.5 border border-zinc-300 hover:bg-zinc-100 text-zinc-700 font-semibold text-xs rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                  </svg>
                  Back to Cart
                </Link>

                <button
                  type="submit"
                  className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer text-center"
                >
                  Continue to Payment & Review →
                </button>
              </div>
            </form>
          </div>

          {/* Sticky Order Summary (5 cols) */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-zinc-200 rounded-xl p-6 sticky top-6 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <h3 className="font-bold text-sm text-zinc-900">
                  Order Summary ({selectedItems.length} {selectedItems.length === 1 ? "item" : "items"})
                </h3>
                <Link to="/cart" className="text-xs text-emerald-700 hover:underline font-semibold">
                  Edit Cart
                </Link>
              </div>

              {/* Items List */}
              <div className="divide-y divide-zinc-100 max-h-72 overflow-y-auto pr-1">
                {selectedItems.map((item) => (
                  <div key={item.cartItemId || item.productId} className="py-3 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-zinc-100 border border-zinc-200 shrink-0 overflow-hidden flex items-center justify-center">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <ProductImagePlaceholder
                          name={item.name}
                          category={item.isVehicle ? "motorcycle" : "parts"}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-zinc-900 truncate">{item.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {item.isVehicle ? "Full Cash SRP" : `Qty: ${item.quantity}`}
                      </p>
                    </div>

                    <span className="text-xs font-mono font-semibold text-zinc-900 shrink-0">
                      {fmt(item.price * (item.isVehicle ? 1 : item.quantity))}
                    </span>
                  </div>
                ))}
              </div>

              {/* Price Breakdown */}
              <div className="border-t border-zinc-100 pt-3 space-y-2 text-xs">
                {partsTotal > 0 && (
                  <div className="flex justify-between text-zinc-600">
                    <span>Total Price</span>
                    <span className="font-mono text-zinc-900">{fmt(partsTotal)}</span>
                  </div>
                )}

                {motoCashTotal > 0 && (
                  <div className="flex justify-between text-zinc-600">
                    <span>Featured Pieces Subtotal</span>
                    <span className="font-mono text-zinc-900">{fmt(motoCashTotal)}</span>
                  </div>
                )}

                <div className="flex justify-between text-zinc-600">
                  <span>Shipping Fee</span>
                  <span className="font-mono text-zinc-900">
                    {shippingFee > 0 ? fmt(shippingFee) : "Free (Pickup)"}
                  </span>
                </div>

                <div className="flex justify-between text-sm font-bold text-zinc-900 pt-2 border-t border-zinc-100">
                  <span>Total Due</span>
                  <span className="font-mono text-emerald-700">{fmt(grandTotal)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
