import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { getRiderOrders } from "../../../actions/riderActions";

export const RiderOverview = () => {
  const dispatch = useDispatch();
  const { orders = [], loading, error } = useSelector(
    (state) => state.riderOrders,
  );

  useEffect(() => {
    dispatch(getRiderOrders());
  }, [dispatch]);

  const rejectedProofs = orders.filter(
    (order) => order.shipmentProof?.status === "rejected",
  ).length;

  const cards = [
    {
      label: "Assigned orders",
      value: orders.length,
    },
    {
      label: "To pick up",
      value: orders.filter((order) =>
        ["processing", "ready_for_pickup"].includes(order.orderStatus),
      ).length,
    },
    {
      label: "On the way",
      value: orders.filter((order) => order.orderStatus === "shipped").length,
    },
    {
      label: "Delivered",
      value: orders.filter((order) => order.orderStatus === "completed").length,
    },
    {
      label: "Pickup proof rejected",
      value: rejectedProofs,
      alert: true,
    },
  ];

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 text-balance">
            Dashboard
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            A quick view of the deliveries assigned to you.
          </p>
        </div>

        <button
          type="button"
          onClick={() => dispatch(getRiderOrders())}
          className="inline-flex items-center gap-1.5 !h-8 px-3 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          title="Refresh dashboard"
        >
          <svg
            className="w-3.5 h-3.5 text-zinc-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Refresh
        </button>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 text-red-700 text-xs p-3 rounded flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => dispatch(getRiderOrders())}
            className="underline font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <section className="space-y-3">
        <div className="pb-2 border-b border-zinc-900">
          <span className="text-[11px] font-medium text-emerald-700 block">
            At a glance
          </span>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight">
            Your deliveries
          </h2>
        </div>

        <div className="grid grid-cols-2 border border-zinc-200 bg-white divide-y sm:divide-y-0 sm:grid-cols-3 sm:divide-x divide-zinc-200 lg:grid-cols-5">
          {cards.map((card) => (
            <div key={card.label} className="px-4 py-3">
              <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                {card.label}
              </span>
              <span
                className={`mt-1 block text-xl font-bold ${
                  card.alert && card.value ? "text-red-700" : "text-zinc-900"
                }`}
              >
                {loading ? "—" : card.value}
              </span>
            </div>
          ))}
        </div>
      </section>

      {!loading && rejectedProofs > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-200 bg-amber-50 p-3 rounded">
          <div>
            <p className="text-xs font-semibold text-amber-900">
              {rejectedProofs} pickup proof
              {rejectedProofs === 1 ? "" : "s"} need a new photo.
            </p>
            <p className="mt-1 text-[11px] text-amber-800">
              Open All deliveries to upload a clearer image.
            </p>
          </div>
          <Link
            to="/rider/deliveries"
            className="inline-flex h-8 items-center rounded bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Review deliveries
          </Link>
        </div>
      )}
    </div>
  );
};
