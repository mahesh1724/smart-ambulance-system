import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

function Layout({ children }) {
  return (
    <div>
      <Navbar />

      <div className="app-body">
        <Sidebar />

        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}

export default Layout;