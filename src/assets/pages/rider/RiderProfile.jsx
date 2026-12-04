import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import { profileInfoSchema } from "../../schema/profileSchema";
import { strongPasswordSchema } from "../../schema/registerSchema";
import PasswordStrengthChecklist from "../../components/PasswordStrengthChecklist";
import { changePassword, getProfile, updateProfile } from "../../../actions/profileActions";
import { getProfilePictureUrl } from "../../../utils/profilePicture";

const passwordSchema = yup.object({
  currentPassword: yup.string().required("Current password is required"),
  newPassword: strongPasswordSchema,
  confirmPassword: yup
    .string()
    .oneOf([yup.ref("newPassword")], "Passwords do not match")
    .required("Confirm your new password"),
});

const inputClass =
  "h-9 w-full rounded border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition-colors focus:border-emerald-500";
const labelClass =
  "block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5";

export const RiderProfile = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const {
    profile,
    loading,
    updating,
    passwordUpdating,
    error,
  } = useSelector((state) => state.profile);

  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [zoomImage, setZoomImage] = useState(null);
  const riderApp = profile?.riderApplication || user?.riderApplication || {};

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm({
    resolver: yupResolver(profileInfoSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      contactNumber: user?.contactNumber || "",
    },
  });

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    watch: watchPassword,
    formState: { errors: passwordErrors },
  } = useForm({
    resolver: yupResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    dispatch(getProfile());
  }, [dispatch]);

  useEffect(() => {
    if (!profile) return;
    resetProfile({
      firstName: profile.firstName ?? "",
      lastName: profile.lastName ?? "",
      contactNumber: profile.contactNumber ?? "",
    });
  }, [profile, resetProfile]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(file);
    setPreview(file ? URL.createObjectURL(file) : "");
    event.target.value = "";
  };

  const onSaveProfile = async (data) => {
    const saved = await dispatch(
      updateProfile({
        ...data,
        ...(photo ? { profilePicture: photo } : {}),
      }),
    );
    if (saved) {
      toast.success("Profile updated.");
      setPhoto(null);
      if (preview) URL.revokeObjectURL(preview);
      setPreview("");
    } else {
      toast.error(error || "Unable to update your profile.");
    }
  };

  const onSavePassword = async (data) => {
    const result = await dispatch(
      changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      }),
    );
    if (result?.success) {
      toast.success(result.message || "Password updated.");
      resetPassword();
    } else {
      toast.error(result?.message || "Unable to update your password.");
    }
  };

  const avatarUrl = getProfilePictureUrl(
    preview || profile?.profilePicture || user?.profilePicture,
  );

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 text-balance">
            Rider profile
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            Update your personal details and account password.
          </p>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 text-red-700 text-xs p-3 rounded">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <div className="pb-2 border-b border-zinc-900">
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight">
            Personal details
          </h2>
        </div>

        <form
          onSubmit={handleProfileSubmit(onSaveProfile)}
          className="rounded-lg border border-zinc-200 bg-white p-4 sm:p-5 space-y-5"
        >
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-zinc-200">
            <img
              src={avatarUrl}
              alt="Profile"
              className="h-14 w-14 rounded-full object-cover border border-zinc-200"
            />
            <div>
              <label className="inline-flex h-8 cursor-pointer items-center rounded border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50">
                Change photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={handlePhotoChange}
                />
              </label>
              <p className="mt-1 text-[11px] text-zinc-500">
                PNG, JPG, or WEBP. Leave empty to keep your current photo.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="rider-first-name">
                First name
              </label>
              <input
                id="rider-first-name"
                className={inputClass}
                {...registerProfile("firstName")}
              />
              {profileErrors.firstName && (
                <p className="mt-1 text-[11px] text-red-600">
                  {profileErrors.firstName.message}
                </p>
              )}
            </div>
            <div>
              <label className={labelClass} htmlFor="rider-last-name">
                Last name
              </label>
              <input
                id="rider-last-name"
                className={inputClass}
                {...registerProfile("lastName")}
              />
              {profileErrors.lastName && (
                <p className="mt-1 text-[11px] text-red-600">
                  {profileErrors.lastName.message}
                </p>
              )}
            </div>
            <div>
              <label className={labelClass} htmlFor="rider-contact">
                Contact number
              </label>
              <input
                id="rider-contact"
                className={inputClass}
                {...registerProfile("contactNumber")}
              />
              {profileErrors.contactNumber && (
                <p className="mt-1 text-[11px] text-red-600">
                  {profileErrors.contactNumber.message}
                </p>
              )}
            </div>
            <div>
              <label className={labelClass} htmlFor="rider-email">
                Email
              </label>
              <input
                id="rider-email"
                value={profile?.email || user?.email || ""}
                readOnly
                className={`${inputClass} bg-zinc-50 text-zinc-500`}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={updating || loading}
              className="h-9 rounded bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {updating ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <div className="pb-2 border-b border-zinc-900">
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight">
            Change password
          </h2>
        </div>

        <form
          onSubmit={handlePasswordSubmit(onSavePassword)}
          className="rounded-lg border border-zinc-200 bg-white p-4 sm:p-5 space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="current-password">
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                className={inputClass}
                {...registerPassword("currentPassword")}
              />
              {passwordErrors.currentPassword && (
                <p className="mt-1 text-[11px] text-red-600">
                  {passwordErrors.currentPassword.message}
                </p>
              )}
            </div>
            <div>
              <label className={labelClass} htmlFor="new-password">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                className={inputClass}
                {...registerPassword("newPassword")}
              />
              {passwordErrors.newPassword && (
                <p className="mt-1 text-[11px] text-red-600">
                  {passwordErrors.newPassword.message}
                </p>
              )}
              <PasswordStrengthChecklist password={watchPassword("newPassword")} />
            </div>
            <div>
              <label className={labelClass} htmlFor="confirm-password">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                className={inputClass}
                {...registerPassword("confirmPassword")}
              />
              {passwordErrors.confirmPassword && (
                <p className="mt-1 text-[11px] text-red-600">
                  {passwordErrors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={passwordUpdating}
              className="h-9 rounded bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {passwordUpdating ? "Updating..." : "Update password"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Rider Documents &amp; Vehicle</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Verified registration details submitted with your rider application (read-only).
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
            Verified
          </span>
        </div>

        <div className="mt-4 grid gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 sm:grid-cols-3 text-xs">
          <div>
            <span className="text-zinc-500">Vehicle type:</span>{" "}
            <span className="font-semibold capitalize text-zinc-900">
              {riderApp.vehicleType || "—"}
            </span>
          </div>
          <div>
            <span className="text-zinc-500">Plate number:</span>{" "}
            <span className="font-mono font-semibold text-zinc-900">
              {riderApp.plateNumber || "N/A"}
            </span>
          </div>
          <div>
            <span className="text-zinc-500">Driver&apos;s license:</span>{" "}
            <span className="font-mono font-semibold text-zinc-900">
              {riderApp.licenseNumber || "N/A"}
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { label: "Selfie / Valid ID", url: riderApp.verificationImage?.url },
            { label: "Driver's License", url: riderApp.licenseImage?.url },
            { label: "Vehicle OR/CR", url: riderApp.orcrImage?.url },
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
                    className="h-32 w-full object-cover transition-transform hover:scale-105"
                  />
                </button>
              ) : (
                <div className="flex h-32 items-center justify-center text-[11px] text-zinc-400">
                  Not provided
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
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
