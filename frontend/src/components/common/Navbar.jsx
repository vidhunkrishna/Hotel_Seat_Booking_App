import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import NotificationBell from "../ui/NotificationBell.jsx";
import { logout, restoreSession } from "@/utils/auth.js";
import { toast } from "sonner";
function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    const checkAuth = async () => {
      if (loggingOut) return;

      try {
        setError("");

        const session = await restoreSession();

        if (active) {
          setAuth(session);
        }
      } catch {
        if (active) {
          setError("Unable to verify session");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    checkAuth();

    window.addEventListener("authChanged", checkAuth);

    return () => {
      active = false;
      window.removeEventListener("authChanged", checkAuth);
    };
  }, [location.pathname, loggingOut]);

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await logout();
      toast.success("Logged out successfully");

      setAuth(null);

      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error("Unable to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const isAdmin = auth?.role === "hotel_admin" || auth?.role === "super_admin";

  return (
    <nav className="bg-[#171717] text-white w-full min-h-[54px] flex flex-row items-center flex-wrap">
      <button
        type="button"
        onClick={() => navigate("/")}
        className="text-white m-4 font-display cursor-pointer"
      >
        Hotel Seat Booking System
      </button>

      <div className="flex flex-wrap items-center ml-auto mr-4 text-white font-ui">
        {loading ? (
          <div className="w-5 h-5 border-2 border-white/20 border-t-[#C89B5A] rounded-full animate-spin" />
        ) : error ? (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-sm text-red-400 cursor-pointer"
          >
            Retry Connection
          </button>
        ) : auth?.isAuthenticated ? (
          <>
            <button
              type="button"
              onClick={() => navigate("/hotels")}
              className="mr-4 cursor-pointer hover:text-[#C89B5A] transition-colors"
            >
              Hotels
            </button>

            <button
              type="button"
              onClick={() => navigate("/bookings")}
              className="mr-4 cursor-pointer hover:text-[#C89B5A] transition-colors"
            >
              My Bookings
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/scan-qr")}
                  className="mr-4 cursor-pointer hover:text-[#C89B5A] transition-colors"
                >
                  Scan QR
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/analytics")}
                  className="mr-4 cursor-pointer hover:text-[#C89B5A] transition-colors"
                >
                  Analytics
                </button>
              </>
            )}

            <NotificationBell />

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="cursor-pointer hover:text-yellow-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="mr-4 cursor-pointer hover:text-yellow-600 transition-colors"
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => navigate("/register")}
              className="cursor-pointer hover:text-yellow-600 transition-colors"
            >
              Register
            </button>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
