import { useMemo } from "react";
import { useSelector } from "react-redux";
import { AdminLayout } from "./AdminLayout";

const iconClass = "w-4 h-4 shrink-0";

const dashboardIcon = (
  <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="7" height="7" />
    <rect x="14" y="3" width="7" height="7" />
    <rect x="14" y="14" width="7" height="7" />
    <rect x="3" y="14" width="7" height="7" />
  </svg>
);

const packageIcon = (
  <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
    <line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);

const userIcon = (
  <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const navItems = [
  { id: "dashboard", group: "Operations", label: "Dashboard", to: "/rider/dashboard", icon: dashboardIcon },
  { id: "deliveries", group: "Operations", label: "All deliveries", to: "/rider/deliveries", icon: packageIcon },
  { id: "profile", group: "Account", label: "Personal profile", to: "/rider/profile", icon: userIcon },
];

export const RiderLayout = () => {
  const { orders = [] } = useSelector((state) => state.riderOrders);

  const riderNotifications = useMemo(() => {
    const items = [];
    orders.forEach((order) => {
      if (
        ["processing", "ready_for_pickup"].includes(order.orderStatus) &&
        order.shipmentProof?.status === "rejected"
      ) {
        items.push({
          id: `rej-${order._id}`,
          title: `Pickup photo rejected · ${order.orderNumber}`,
          detail: order.shipmentProof?.note || "Please upload a clearer pickup evidence photo.",
          time: "Action needed",
          unread: true,
        });
      } else if (
        ["processing", "ready_for_pickup"].includes(order.orderStatus) &&
        (!order.shipmentProof?.status || order.shipmentProof?.status === "not_uploaded")
      ) {
        items.push({
          id: `pickup-${order._id}`,
          title: `Pickup assigned · ${order.orderNumber}`,
          detail: "Pick up the parcel and upload pickup evidence.",
          time: "Pending pickup",
          unread: true,
        });
      } else if (order.orderStatus === "shipped") {
        items.push({
          id: `ship-${order._id}`,
          title: `Out for delivery · ${order.orderNumber}`,
          detail: "Deliver to customer and upload proof of delivery.",
          time: "In transit",
          unread: true,
        });
      }
    });
    return items.slice(0, 8);
  }, [orders]);

  return (
    <AdminLayout
      basePath="/rider"
      brandLabel="Rider Operations"
      storeLabel="Wearthly Rider"
      navItems={navItems}
      notifications={riderNotifications}
      notificationsTitle="Rider Alerts"
      notificationsSubtitle="Active delivery tasks"
      headerLink={{ to: "/rider/profile", label: "Profile" }}
      footerLink={{
        to: "/rider/profile",
        label: "Personal profile",
        title: "Edit your personal details",
      }}
    />
  );
};
