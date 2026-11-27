import { AdminLayout } from "./AdminLayout";

const iconClass = "w-4 h-4 shrink-0";

const gridIcon = (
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

const truckIcon = (
  <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="1" y="5" width="15" height="12" rx="1" />
    <path d="M16 8h4l3 3v5h-7z" />
    <circle cx="5.5" cy="18" r="2" />
    <circle cx="18.5" cy="18" r="2" />
  </svg>
);

const checkIcon = (
  <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

const userIcon = (
  <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const clipboardIcon = (
  <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <rect x="8" y="2" width="8" height="4" rx="1" />
    <path d="M9 14l2 2 4-4" />
  </svg>
);

const navItems = [
  { id: "dashboard", group: "Deliveries", label: "All deliveries", to: "/rider/dashboard", icon: gridIcon },
  {
    id: "processing",
    group: "Deliveries",
    label: "To pick up",
    to: "/rider/dashboard?view=processing",
    icon: packageIcon,
  },
  {
    id: "shipped",
    group: "Deliveries",
    label: "On the way",
    to: "/rider/dashboard?view=shipped",
    icon: truckIcon,
  },
  {
    id: "completed",
    group: "Deliveries",
    label: "Delivered",
    to: "/rider/dashboard?view=completed",
    icon: checkIcon,
  },
  { id: "profile", group: "Account", label: "Personal profile", to: "/rider/profile", icon: userIcon },
  {
    id: "application",
    group: "Account",
    label: "Application status",
    to: "/apply-rider",
    icon: clipboardIcon,
  },
];

export const RiderLayout = () => (
  <AdminLayout
    basePath="/rider"
    brandLabel="Rider Operations"
    storeLabel="Wearthly Rider"
    navItems={navItems}
    notifications={[]}
    notificationsTitle="Rider Alerts"
    notificationsSubtitle="Delivery updates"
    headerLink={{ to: "/apply-rider", label: "Application" }}
    footerLink={{
      to: "/apply-rider",
      label: "Application status",
      title: "View your rider application",
    }}
  />
);
