import { useState, useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { restoreSession } from "@/utils/auth.js";

function ProtectedRoutes({ allowedRoles }) {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    let latestCheck = 0;
    const checkAuth = async () => {
      const check = ++latestCheck;
      try {
        setError("");

        const session = await restoreSession();

        if (active && check === latestCheck) {
          setAuth(session);
        }
      } catch {
        if (active && check === latestCheck) {
          setError("Unable to verify your session. Please try again.");
        }
      } finally {
        if (active && check === latestCheck) {
          setLoading(false);
        }
      }
    };

    checkAuth();

    window.addEventListener("authChanged", checkAuth);

    const storageChanged = event => { if (["sessionId", "role"].includes(event.key)) checkAuth(); };
    window.addEventListener("storage", storageChanged);
    return () => {
      active = false;
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("authChanged", checkAuth);
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#E5E1D8] border-t-[#C89B5A] rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] flex flex-col items-center justify-center gap-4">
        <p className="text-red-500">{error}</p>

        <button
          onClick={() => window.location.reload()}
          className="bg-[#C89B5A] text-white px-5 py-2 rounded-lg cursor-pointer"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!auth?.isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(auth.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoutes;
