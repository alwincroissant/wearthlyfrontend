import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import axios from "axios";
import { toast } from "react-toastify";
import registerSchema from "../schema/registerSchema.js";
import { LOGIN_SUCCESS } from "../../constants/userConstants";

const API = import.meta.env.VITE_API;

export const Register = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [submitError, setSubmitError] = useState("");
  const [applyAsRider, setApplyAsRider] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [visiblePasswords, setVisiblePasswords] = useState({
    password: false,
    confirmPassword: false,
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: yupResolver(registerSchema), mode: "onTouched" });

  const onSubmit = async (data) => {
    setSubmitError("");
    setIsSubmitting(true);
    try {
      const payload = {
        ...data,
        fullName: `${data.firstName.trim()} ${data.lastName.trim()}`.trim(),
      };
      const { data: response } = await axios.post(`${API}/register`, payload, {
        withCredentials: true,
        headers: { "Content-Type": "application/json" },
      });
      dispatch({ type: LOGIN_SUCCESS, payload: { ...response.user, address: response.address } });
      toast.success("Account created successfully.");
      navigate(applyAsRider ? "/apply-rider" : "/");
    } catch (error) {
      setSubmitError(error?.response?.data?.message || "Unable to create your account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = (name, label, type = "text") => (
    <div>
      <label className="block text-xs font-medium text-zinc-700 mb-1">{label}</label>
      <div className="relative">
        <input
          type={
            type === "password" && visiblePasswords[name] ? "text" : type
          }
          {...register(name)}
          className={`w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-1 ${
            type === "password" ? "pr-10" : ""
          } ${
            errors[name]
              ? "border-red-500 focus:ring-red-500"
              : "border-zinc-300 focus:border-zinc-900 focus:ring-zinc-900"
          }`}
        />
        {type === "password" && (
          <button
            type="button"
            onClick={() =>
              setVisiblePasswords((current) => ({
                ...current,
                [name]: !current[name],
              }))
            }
            aria-label={visiblePasswords[name] ? `Hide ${label}` : `Show ${label}`}
            className="absolute inset-y-0 right-0 px-3 text-zinc-500 hover:text-zinc-900"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="w-4 h-4 fill-none stroke-current"
              strokeWidth="1.8"
            >
              {visiblePasswords[name] ? (
                <>
                  <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
                  <circle cx="12" cy="12" r="2.5" />
                </>
              ) : (
                <>
                  <path d="m3 3 18 18" />
                  <path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.4 6.5C3.9 8.2 2.5 12 2.5 12s3.5 6 9.5 6c1.1 0 2.1-.2 3-.5" />
                  <path d="M9.9 9.9a2.5 2.5 0 0 0 3.5 3.5" />
                </>
              )}
            </svg>
          </button>
        )}
      </div>
      {errors[name] && <p className="text-[11px] text-red-600 mt-1">{errors[name].message}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-50/60 text-zinc-900 flex justify-center px-4 py-8">
      <div className="w-full max-w-lg">
        <div className="mb-5 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logowearthly.png" alt="Wearthly" className="h-7 w-auto object-contain" />
            <span className="text-sm font-bold tracking-wider uppercase">Wearthly</span>
          </Link>
          <Link to="/login" className="text-xs text-emerald-700 hover:underline">Sign in</Link>
        </div>
        <div className="bg-white border border-zinc-200 rounded-lg p-5 sm:p-6">
          <h1 className="text-xl font-semibold tracking-tight">Create your Wearthly account</h1>
          <p className="text-xs text-zinc-500 mt-1">Create a simple account to manage your orders and delivery details.</p>
          {submitError && <p className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">{submitError}</p>}
          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("firstName", "First name")}
              {field("lastName", "Last name")}
            </div>
            {field("contactNumber", "Mobile number", "tel")}
            {field("email", "Email address", "email")}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {field("password", "Password", "password")}
              {field("confirmPassword", "Confirm password", "password")}
            </div>
            <div>
              <label className="flex items-start gap-2 text-xs text-zinc-600 cursor-pointer">
                <input
                  type="checkbox"
                  {...register("dataConsent")}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
                />
                <span>
                  I agree that Wearthly may collect and use my personal data to
                  create and manage my account, process orders, and provide
                  delivery services.
                </span>
              </label>
              {errors.dataConsent && (
                <p className="text-[11px] text-red-600 mt-1">
                  {errors.dataConsent.message}
                </p>
              )}
            </div>
            <label className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={applyAsRider}
                onChange={(event) => setApplyAsRider(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
              />
              <span>
                <span className="font-semibold text-emerald-900">Apply as a rider</span>
                <span className="block mt-0.5 text-zinc-600">
                  After signing up, upload a verification photo for admin review. Your account
                  stays a customer until approved.
                </span>
              </span>
            </label>
            <button type="submit" disabled={isSubmitting} className="w-full h-10 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60">
              {isSubmitting ? "Creating account..." : "Create account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
