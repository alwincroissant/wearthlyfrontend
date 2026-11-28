import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  applyForRider,
  getMyRiderApplication,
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

const statusCopy = {
  none: {
    label: "Not applied",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600",
  },
  pending: {
    label: "Awaiting review",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  approved: {
    label: "Approved",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  rejected: {
    label: "Not approved",
    className: "border-red-200 bg-red-50 text-red-700",
  },
};

export const RiderApplication = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { application = {}, loading, error } = useSelector(
    (state) => state.riderApplication,
  );

  const [contactNumber, setContactNumber] = useState("");
  const [vehicleType, setVehicleType] = useState("motorcycle");
  const [plateNumber, setPlateNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [statement, setStatement] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [licenseFile, setLicenseFile] = useState(null);
  const [licensePreview, setLicensePreview] = useState("");
  const [orcrFile, setOrcrFile] = useState(null);
  const [orcrPreview, setOrcrPreview] = useState("");

  useEffect(() => {
    dispatch(getMyRiderApplication());
  }, [dispatch]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
      if (licensePreview) URL.revokeObjectURL(licensePreview);
      if (orcrPreview) URL.revokeObjectURL(orcrPreview);
    },
    [preview, licensePreview, orcrPreview],
  );

  // Pick up an admin decision without requiring a manual page reload.
  useEffect(() => {
    if (application.status !== "pending") return undefined;
    const intervalId = setInterval(() => {
      dispatch(getMyRiderApplication());
    }, 15000);
    return () => clearInterval(intervalId);
  }, [application.status, dispatch]);

  if (user?.role === "admin") {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const status = application.status || "none";
  const badge = statusCopy[status] || statusCopy.none;
  const isRider = user?.role === "rider" || status === "approved";
  const showForm = !isRider && (status === "none" || status === "rejected");
  const contactValue = contactNumber || user?.contactNumber || "";

  const refresh = () => {
    dispatch(getMyRiderApplication());
  };

  const handleImageSelect = (setter, previewSetter, currentPreview) => (event) => {
    const selected = event.target.files?.[0] || null;
    if (currentPreview) URL.revokeObjectURL(currentPreview);
    setter(selected);
    previewSetter(selected ? URL.createObjectURL(selected) : "");
  };

  const isBicycle = vehicleType === "bicycle";

  const onSubmit = async (event) => {
    event.preventDefault();
    if (!file) {
      toast.error("Please upload a selfie / valid ID verification photo.");
      return;
    }
    if (!isBicycle && (!plateNumber.trim() || !licenseNumber.trim())) {
      toast.error("Please enter your plate number and driver's license number.");
      return;
    }
    if (!isBicycle && (!licenseFile || !orcrFile)) {
      toast.error("Please upload both your Driver's License and Vehicle OR/CR photos.");
      return;
    }

    const result = await dispatch(
      applyForRider({
        contactNumber: contactValue,
        vehicleType,
        plateNumber: isBicycle ? "" : plateNumber.trim(),
        licenseNumber: isBicycle ? "" : licenseNumber.trim(),
        statement,
        file,
        licenseFile: isBicycle ? null : licenseFile,
        orcrFile: isBicycle ? null : orcrFile,
      }),
    );

    if (result?.success) {
      toast.success(result.message || "Application submitted.");
      setFile(null);
      setPreview("");
      setLicenseFile(null);
      setLicensePreview("");
      setOrcrFile(null);
      setOrcrPreview("");
      setPlateNumber("");
      setLicenseNumber("");
      setStatement("");
      refresh();
    } else {
      toast.error(result?.message || "Unable to submit your application.");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 py-8 px-4">
      <main className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Wearthly account
            </p>
            <h1 className="mt-1 text-2xl font-bold text-zinc-900">
              Become a Wearthly rider
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              Deliver customer orders and earn per completed trip.
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Application status</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Submitted {fmtDateTime(application.submittedAt)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
              <button
                type="button"
                onClick={refresh}
                className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-600 hover:bg-zinc-50"
              >
                Refresh
              </button>
            </div>
          </div>
          {error && (
            <p className="mt-3 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700">
              {error}
            </p>
          )}

          {isRider && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
              <p className="text-sm font-semibold text-emerald-900">
                You’re approved as a Wearthly rider.
              </p>
              <p className="mt-1 text-xs text-zinc-700">
                {application.note || "Your account is ready for dispatch assignments."}
              </p>
              <Link
                to="/rider/dashboard"
                className="mt-3 inline-flex rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Open rider dashboard
              </Link>
            </div>
          )}

          {status === "pending" && !isRider && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
              <p className="text-sm font-semibold text-amber-900">
                Your application is being reviewed.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-700">
                An admin is verifying your photo. We’ll update this page once a decision is
                made — you can also use Refresh above.
              </p>
            </div>
          )}

          {status === "rejected" && !isRider && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50/70 p-4">
              <p className="text-sm font-semibold text-red-800">
                Your previous application was not approved.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-700">
                {application.note || "You may submit a new photo and try again."}
              </p>
              <p className="mt-1 text-[11px] text-zinc-500">
                Reviewed {fmtDateTime(application.reviewedAt)}
              </p>
            </div>
          )}
        </section>

        {showForm && (
          <form
            onSubmit={onSubmit}
            className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5"
          >
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                {status === "rejected" ? "Apply again" : "Submit your application"}
              </h2>
              <p className="mt-1 text-xs text-zinc-500">
                We only use the photo below to verify your identity before activation. It is
                reviewed by Wearthly admin and is not shown to customers.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Mobile number <span className="text-red-600">*</span>
                </label>
                <input
                  type="tel"
                  value={contactValue}
                  onChange={(event) => setContactNumber(event.target.value)}
                  placeholder="09XXXXXXXXX"
                  className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Vehicle type <span className="text-red-600">*</span>
                </label>
                <select
                  value={vehicleType}
                  onChange={(event) => setVehicleType(event.target.value)}
                  className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                >
                  <option value="motorcycle">Motorcycle</option>
                  <option value="car">Car / Sedan</option>
                  <option value="van">Van / MPV</option>
                  <option value="bicycle">Bicycle / E-Bike</option>
                </select>
              </div>
            </div>

            {!isBicycle && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Plate number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(event) => setPlateNumber(event.target.value.toUpperCase())}
                    placeholder="e.g. ABC 1234"
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm uppercase focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">
                    Driver&apos;s license number <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(event) => setLicenseNumber(event.target.value.toUpperCase())}
                    placeholder="e.g. N01-12-345678"
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm uppercase focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Short note <span className="font-normal text-zinc-400">(optional)</span>
              </label>
              <textarea
                value={statement}
                onChange={(event) => setStatement(event.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Tell us briefly why you'd like to ride for Wearthly."
                className="w-full resize-none rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
              />
            </div>

            <div className="space-y-4 rounded-lg border border-zinc-200 bg-zinc-50/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Required documents
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Selfie / Valid ID verification photo <span className="text-red-600">*</span>
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageSelect(setFile, setPreview, preview)}
                  className="w-full text-xs text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-zinc-700 hover:file:bg-zinc-50"
                />
                {preview && (
                  <div className="mt-2 flex items-center gap-3">
                    <img
                      src={preview}
                      alt="Verification preview"
                      className="h-16 w-16 rounded border border-zinc-200 object-cover"
                    />
                    <p className="text-[11px] text-zinc-500">
                      Make sure your face or valid ID is clear and well-lit.
                    </p>
                  </div>
                )}
              </div>

              {!isBicycle && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                      Driver&apos;s License photo <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageSelect(setLicenseFile, setLicensePreview, licensePreview)}
                      className="w-full text-xs text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-zinc-700 hover:file:bg-zinc-50"
                    />
                    {licensePreview && (
                      <div className="mt-2 flex items-center gap-3">
                        <img
                          src={licensePreview}
                          alt="Driver's license preview"
                          className="h-16 w-24 rounded border border-zinc-200 object-cover"
                        />
                        <p className="text-[11px] text-zinc-500">
                          Ensure your license number and expiration date are readable.
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                      Vehicle OR/CR photo <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageSelect(setOrcrFile, setOrcrPreview, orcrPreview)}
                      className="w-full text-xs text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-zinc-700 hover:file:bg-zinc-50"
                    />
                    {orcrPreview && (
                      <div className="mt-2 flex items-center gap-3">
                        <img
                          src={orcrPreview}
                          alt="OR/CR preview"
                          className="h-16 w-24 rounded border border-zinc-200 object-cover"
                        />
                        <p className="text-[11px] text-zinc-500">
                          Upload a clear photo of your Official Receipt / Certificate of Registration.
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {loading ? "Submitting..." : "Submit application"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
