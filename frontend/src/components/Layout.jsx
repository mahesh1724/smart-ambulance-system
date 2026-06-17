import { useState } from "react";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

function Layout({ children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const closeDrawer = () => {
    setDrawerOpen(false);
  };

  return (
    <div className="rr-layout">
      <Navbar onMenuClick={() => setDrawerOpen(true)} />

      <div className="rr-body">
        <aside className="rr-desktop-sidebar">
          <Sidebar onNavigate={closeDrawer} />
        </aside>

        <div
          className={
            drawerOpen
              ? "rr-mobile-drawer-backdrop rr-open"
              : "rr-mobile-drawer-backdrop"
          }
          onClick={closeDrawer}
        />

        <aside
          className={
            drawerOpen
              ? "rr-mobile-drawer rr-open"
              : "rr-mobile-drawer"
          }
        >
          <div className="rr-drawer-header">
            <div>
              <h3>Praana Rakshak</h3>
              <p>Menu</p>
            </div>

            <button
              type="button"
              className="rr-drawer-close"
              onClick={closeDrawer}
            >
              ×
            </button>
          </div>

          <Sidebar onNavigate={closeDrawer} />
        </aside>

        <main className="main-content rr-main-content">
          {children}
        </main>
      </div>
    </div>
  );
}

export default Layout;