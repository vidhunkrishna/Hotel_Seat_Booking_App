import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import ManagedHotelSelect from "@/components/hotel/ManagedHotelSelect.jsx";
import { hotelBookings, updateBookingStatus } from "@/services/bookingservice.js";

function ReservationList({ hotelId }) {
  const [bookings, setBookings] = useState(null);
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    hotelBookings(hotelId).then(list => { if (active) setBookings(list); })
      .catch(err => { if (active) setError(err.response?.data?.message || err.message); });
    return () => { active = false; };
  }, [hotelId]);

  async function change(booking, next) {
    if (!window.confirm(`Mark this reservation as ${next.toLowerCase()}?`)) return;
    setBusy(true);
    try {
      const updated = await updateBookingStatus(booking._id, next);
      setBookings(list => list.map(item => item._id === booking._id ? { ...item, status: updated.status } : item));
      toast.success("Reservation updated");
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }
  if (error) return <p role="alert">{error}</p>;
  if (!bookings) return <p>Loading reservations…</p>;
  const visible = bookings.filter(item => (!status || status === item.status) && (!date || date === item.date));
  return <>
    <div className="flex flex-wrap items-center gap-4 mb-4">
      <label>Status <select className="rounded border bg-white p-2" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        {["Pending", "Confirmed", "Completed", "Cancelled"].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Date <input type="date" value={date} className="rounded border bg-white p-2" onChange={e => setDate(e.target.value)} /></label>
      {(status || date) && <button onClick={() => { setDate(""); setStatus(""); }}>Clear filters</button>}
    </div>
    {!visible.length && <p>No matching reservations.</p>}
    {visible.map(booking => <article key={booking._id} className="mb-3 rounded-xl border border-[#E5E1D8] bg-white p-4">
      <h2 className="font-semibold">{booking.user?.name || "Customer"} · {booking.status}</h2>
      <p>{booking.date} · {booking.startTime} – {booking.endTime} IST · {booking.guests} guests</p>
      <p>Tables {booking.tables.map(t => t.tableNumber).join(", ")} · ₹{booking.amount} {booking.qrVerified && "· Checked in"}</p>
      <div className="mt-2 flex gap-4">
        {!booking.qrVerified && ["Pending", "Confirmed"].includes(booking.status) &&
          <button disabled={busy} className="text-red-700" onClick={() => change(booking, "Cancelled")}>Cancel reservation</button>}
        {booking.status === "Confirmed" && (booking.qrVerified
          ? <button disabled={busy} onClick={() => change(booking, "Completed")}>Complete visit</button>
          : <Link className="underline" to="/scan-qr">Scan QR for check-in</Link>)}
      </div>
    </article>)}
  </>;
}

export default function ManageReservations() {
  const [hotel, setHotel] = useState("");
  return <main className="min-h-screen bg-[#F7F5F0] p-5 font-ui">
    <Link to="/dashboard" className="text-[#6B6B6B]">← Back to Dashboard</Link>
    <h1 className="mt-4 font-display text-3xl font-bold">Manage Reservations</h1>
    <ManagedHotelSelect value={hotel} onChange={setHotel} />
    {hotel && <ReservationList key={hotel} hotelId={hotel} />}
  </main>;
}
