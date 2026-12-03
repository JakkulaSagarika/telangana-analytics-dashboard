import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  ClipboardList,
  ChartNoAxesCombined,
  FileBarChart,
} from "lucide-react";

function Sidebar() {
  const menuItems = [
    { name: "Dashboard", path: ".", icon: LayoutDashboard },
    { name: "Schemes", path: "schemes", icon: FileText },
    { name: "Applications", path: "applications", icon: ClipboardList },
    { name: "Analytics", path: "analytics", icon: ChartNoAxesCombined },
    { name: "Reports", path: "reports", icon: FileBarChart },
  ];

  return (
    <aside className="sidebar">
      <h3>MAIN MENU</h3>

      <nav aria-label="Main navigation">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.name}
              to={item.path}
              end={item.path === "."}
              className={({ isActive }) =>
                isActive ? "sidebar-link active" : "sidebar-link"
              }
            >
              <Icon size={19} aria-hidden="true" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}

export default Sidebar;
