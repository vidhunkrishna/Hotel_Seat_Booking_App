import Footer from "./components/common/Footer.jsx";
import Navbar from "./components/common/Navbar.jsx";
import Home from "./pages/Home.jsx";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Tables from "./pages/Tables.jsx";
import Pagetransition from "./components/layout/Pagetransition.jsx";
import ProtectedRoutes from "./components/security/ProtectedRoutes.jsx";
import Hotel from "./pages/Hotel.jsx";
import HotelDetails from "./pages/HotelDetails.jsx";
import Booking from "./pages/Booking.jsx";
import MyBookings from "./pages/MyBookings.jsx";
import ScanQR from "./pages/ScanQR.jsx";
import Analytics from "./pages/Analytics.jsx";
import ManageHotels from "./pages/Admin/ManageHotels.jsx";
import { Toaster } from "sonner";
import Profile from "./pages/Profile.jsx";
import ManageUsers from "./pages/Admin/ManageUsers.jsx";
import ManageReservations from "./pages/Admin/ManageReservations.jsx";
import ManageTables from "./pages/Admin/ManageTables.jsx";
function App() {
  return (
    <>
      <BrowserRouter>
        <Toaster position="top-right" richColors closeButton duration={4000} />
        <Routes>
          <Route
            path="/"
            element={
              <Pagetransition>
                <Navbar />
                <Home />
                <Footer />
              </Pagetransition>
            }
          />
          <Route
            path="/login"
            element={
              <Pagetransition>
                <Login />
              </Pagetransition>
            }
          />
          <Route
            path="/register"
            element={
              <Pagetransition>
                <Register />
              </Pagetransition>
            }
          />
          <Route element={<ProtectedRoutes />}>
            <Route
              path="/dashboard"
              element={
                <Pagetransition>
                  <Dashboard />
                </Pagetransition>
              }
            />
            <Route
              path="/hotels"
              element={
                <Pagetransition>
                  <Hotel />
                </Pagetransition>
              }
            />
            <Route
              path="/notifications"
              element={<Navigate to="/dashboard" state={{ openNotifications: true }} replace />}
            />
            <Route
              path="/bookings"
              element={
                <Pagetransition>
                  <MyBookings />
                </Pagetransition>
              }
            />
            <Route
              path="/profile"
              element={
                <Pagetransition>
                  <Profile />
                </Pagetransition>
              }
            />
            <Route
              path="/hotels/:id"
              element={
                <Pagetransition>
                  <HotelDetails />
                </Pagetransition>
              }
            />
            <Route
              path="/hotels/:id/tables"
              element={
                <Pagetransition>
                  <Tables />
                </Pagetransition>
              }
            />
            <Route
              path="/hotels/booking"
              element={
                <Pagetransition>
                  <Booking />
                </Pagetransition>
              }
            />
            <Route
              path="/hotels/myBookings"
              element={
                <Pagetransition>
                  <MyBookings />
                </Pagetransition>
              }
            />
            <Route element={<ProtectedRoutes allowedRoles={["super_admin"]} />}>
              <Route path="/manageusers" element={<Pagetransition><ManageUsers /></Pagetransition>} />
            </Route>
            <Route
              element={
                <ProtectedRoutes
                  allowedRoles={["hotel_admin", "super_admin"]}
                />
              }
            >
              <Route
                path="/scan-qr"
                element={
                  <Pagetransition>
                    <ScanQR />
                  </Pagetransition>
                }
              />
              <Route
                path="/analytics"
                element={
                  <Pagetransition>
                    <Analytics />
                  </Pagetransition>
                }
              />
              <Route
                path="/managehotels"
                element={
                  <Pagetransition>
                    <ManageHotels />
                  </Pagetransition>
                }
              />
              <Route path="/hotelform" element={<Navigate to="/managehotels" replace />} />
              <Route path="/reservations" element={<Pagetransition><ManageReservations /></Pagetransition>} />
              <Route
                path="/managetables"
                element={
                  <Pagetransition>
                    <ManageTables />
                  </Pagetransition>
                }
              />
            </Route>
          </Route>
          <Route path="*" element={<h1>404 - Page Not Found</h1>} />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;
