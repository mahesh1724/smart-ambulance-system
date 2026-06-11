import { useState } from "react";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  return (
    <div className="layout-shell">
      <Navbar onMenuClick={() => setSidebarOpen(true)} />

      <div className="app-body">
        <div
          className={
            sidebarOpen
              ? "mobile-sidebar-overlay active"
              : "mobile-sidebar-overlay"
          }
          onClick={closeSidebar}
        />

        <aside
          className={
            sidebarOpen
              ? "sidebar mobile-sidebar-open"
              : "sidebar"
          }
        >
          <div className="mobile-sidebar-header">
            <h3>Menu</h3>

            <button
              type="button"
              className="mobile-sidebar-close"
              onClick={closeSidebar}
              aria-label="Close menu"
            >
              ×
            </button>
          </div>

          <Sidebar onNavigate={closeSidebar} />
        </aside>

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}

export default Layout;