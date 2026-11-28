import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { DataGrid } from "@mui/x-data-grid";
import { getRiderOrders } from "../../../actions/riderActions";
import { adminDataGridSx } from "../../../utils/adminDataGridTheme";

const money = (value) =>
  `₱${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

const isPickupPhase = (order) =>
  ["processing", "ready_for_pickup"].includes(order?.orderStatus);

const isCodUnpaid = (order) =>
  ["cod", "cash_on_delivery", "cash_on_releasing"].includes(
    String(order?.paymentMethod || "").toLowerCase(),
  ) && order?.paymentStatus !== "paid";

const addressOf = (shipping) =>
  [shipping?.address, shipping?.barangay, shipping?.city, shipping?.province]
    .filter(Boolean)
    .join(", ") || "Address not provided";

const nextStepOf = (order) => {
  if (isPickupPhase(order)) {
    const status = order.shipmentProof?.status || "not_uploaded";
    if (status === "rejected") {
      return {
        label: "Re-upload pickup photo",
        className: "border-rose-200 bg-rose-50 text-rose-700",
      };
    }
    if (status === "pending_review") {
      return {
        label: "Awaiting admin approval",
        className: "border-amber-200 bg-amber-50 text-amber-800",
      };
    }
    return {
      label: "Upload pickup photo",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }
  if (order.orderStatus === "shipped") {
    return {
      label: "Deliver & upload POD",
      className: "border-sky-200 bg-sky-50 text-sky-700",
    };
  }
  return {
    label: "Completed",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600",
  };
};

const overviewGridSx = {
  ...adminDataGridSx,
  "& .MuiDataGrid-cell": {
    ...adminDataGridSx["& .MuiDataGrid-cell"],
    py: 1.5,
    alignItems: "center",
  },
};

export const RiderOverview = () => {
  const dispatch = useDispatch();
  const { orders = [], loading, error } = useSelector(
    (state) => state.riderOrders,
  );

  useEffect(() => {
    dispatch(getRiderOrders());
  }, [dispatch]);

  const rejectedProofs = orders.filter(
    (order) =>
      isPickupPhase(order) && order.shipmentProof?.status === "rejected",
  ).length;

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (order) => isPickupPhase(order) || order.orderStatus === "shipped",
      ),
    [orders],
  );

  const cards = [
    {
      label: "Assigned orders",
      value: orders.length,
    },
    {
      label: "To pick up",
      value: orders.filter(
        (order) =>
          isPickupPhase(order) &&
          order.shipmentProof?.status !== "pending_review",
      ).length,
    },
    {
      label: "Pending review",
      value: orders.filter(
        (order) =>
          isPickupPhase(order) &&
          order.shipmentProof?.status === "pending_review",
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
  ];

  const columns = useMemo(
    () => [
      {
        field: "orderNumber",
        headerName: "Order",
        minWidth: 150,
        flex: 0.8,
        renderCell: (params) => (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-bold text-zinc-900">
              {params.row.orderNumber}
            </span>
            <span className="text-[11px] text-zinc-500">
              {params.row.orderItems?.reduce(
                (sum, item) => sum + (item.quantity || 0),
                0,
              ) || 0}{" "}
              item(s)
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
        renderCell: (params) => (
          <div className="flex min-w-0 flex-col gap-0.5 leading-snug">
            <span className="truncate text-xs font-semibold text-zinc-900">
              {params.row.shippingInfo?.recipientName ||
                [params.row.user?.firstName, params.row.user?.lastName]
                  .filter(Boolean)
                  .join(" ") ||
                "Customer"}
            </span>
            <span className="line-clamp-2 text-[11px] text-zinc-600">
              {addressOf(params.row.shippingInfo)}
            </span>
          </div>
        ),
      },
      {
        field: "payment",
        headerName: "Collection",
        minWidth: 150,
        flex: 0.8,
        renderCell: (params) =>
          isCodUnpaid(params.row) ? (
            <span className="admin-table-badge border border-amber-200 bg-amber-50 text-[11px] font-semibold text-amber-800">
              COD · {money(params.row.totalPrice)}
            </span>
          ) : (
            <span className="admin-table-badge border border-zinc-200 bg-zinc-100 text-[11px] font-medium text-zinc-600">
              Paid
            </span>
          ),
      },
      {
        field: "nextStep",
        headerName: "Next Step",
        minWidth: 185,
        flex: 0.95,
        renderCell: (params) => {
          const step = nextStepOf(params.row);
          return (
            <span
              className={`admin-table-badge border text-[11px] font-semibold ${step.className}`}
            >
              {step.label}
            </span>
          );
        },
      },
      {
        field: "action",
        headerName: "Action",
        width: 110,
        align: "right",
        headerAlign: "right",
        sortable: false,
        filterable: false,
        disableColumnMenu: true,
        renderCell: (params) => (
          <Link
            to={`/rider/deliveries?order=${encodeURIComponent(params.row.orderNumber)}`}
            className="inline-flex h-8 items-center rounded bg-emerald-700 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            Open
          </Link>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            Rider Operations
          </p>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl">
            Dashboard
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            A live overview of the deliveries assigned to you and what needs action next.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch(getRiderOrders())}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
            title="Refresh dashboard"
          >
            Refresh
          </button>
          <Link
            to="/rider/deliveries"
            className="inline-flex h-9 items-center rounded-md bg-emerald-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
          >
            All deliveries
          </Link>
        </div>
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

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="bg-white px-4 py-3.5">
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              {card.label}
            </span>
            <span className="mt-1 block text-xl font-bold text-zinc-900">
              {loading ? "—" : card.value}
            </span>
          </div>
        ))}
      </div>

      {!loading && rejectedProofs > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5">
          <div>
            <p className="text-xs font-semibold text-rose-900">
              {rejectedProofs} pickup proof
              {rejectedProofs === 1 ? "" : "s"} need a clearer photo.
            </p>
            <p className="mt-0.5 text-[11px] text-rose-700">
              Open All deliveries to re-upload your pickup evidence.
            </p>
          </div>
          <Link
            to="/rider/deliveries"
            className="inline-flex h-8 items-center rounded-md bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800"
          >
            Fix now
          </Link>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-zinc-900">
              Active delivery queue
            </h2>
            <p className="text-xs text-zinc-500">
              Orders currently in pickup or out for delivery.
            </p>
          </div>
          <span className="font-mono text-[11px] text-zinc-500">
            {activeOrders.length} active
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
          <DataGrid
            rows={activeOrders}
            columns={columns}
            getRowId={(row) => row._id}
            loading={loading}
            getRowHeight={() => "auto"}
            autoHeight
            disableRowSelectionOnClick
            pageSizeOptions={[5, 10, 25]}
            initialState={{ pagination: { paginationModel: { pageSize: 5 } } }}
            localeText={{
              noRowsLabel: "No active deliveries right now.",
            }}
            sx={overviewGridSx}
          />
        </div>
      </section>
    </div>
  );
};
