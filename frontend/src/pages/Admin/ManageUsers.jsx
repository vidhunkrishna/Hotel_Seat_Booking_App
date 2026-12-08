import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { getUsers, updateRole, deleteUser } from "@/services/authservice.js";
import { managedHotels, assignHotel } from "@/services/hotelservice.js";
import { decodeToken } from "@/utils/auth.js";

export default function ManageUsers() {
  const [users, setUsers] = useState(null);
  const [hotels, setHotels] = useState([]);
  const [search, setSearch] = useState("");
  const [hotelId, setHotelId] = useState("");
  const [managerId, setManagerId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const currentId = decodeToken(localStorage.getItem("token"))?.userId;
  useEffect(() => {
    let active = true;
    Promise.all([getUsers(), managedHotels()]).then(([people, properties]) => {
      if (active) { setUsers(people); setHotels(properties); }
    }).catch(err => { if (active) setError(err.response?.data?.message || err.message); });
    return () => { active = false; };
  }, []);
  async function changeUser(user, role) {
    const message = role ? `Change ${user.name}'s role to ${role}?` : `Remove access for ${user.name}?`;
    if (!window.confirm(message)) return;
    setBusy(true);
    try {
      if (role) {
        const updated = await updateRole(user._id, role);
        setUsers(list => list.map(item => item._id === user._id ? updated : item));
      } else {
        await deleteUser(user._id);
        setUsers(list => list.filter(item => item._id !== user._id));
      }
      setManagerId("");
      toast.success(role ? "Role updated" : "User removed");
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }
  async function assign(event) {
    event.preventDefault();
    if (!window.confirm("Transfer management of this hotel?")) return;
    setBusy(true);
    try {
      const updated = await assignHotel(hotelId, managerId);
      setHotels(list => list.map(h => h._id === hotelId ? updated : h));
      toast.success("Hotel administrator assigned");
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }
  const selected = hotels.find(h => h._id === hotelId);
  const visible = (users || []).filter(user => (user.name + " " + user.email).toLowerCase().includes(search.trim().toLowerCase()));
  return <main className="min-h-screen bg-[#F7F5F0] p-5 font-ui">
    <Link className="text-[#6B6B6B]" to="/dashboard">← Back to Dashboard</Link>
    <h1 className="mt-4 mb-3 font-display text-3xl font-bold">Manage Users</h1>
    {error ? <p role="alert">{error}</p> : !users ? <p>Loading users…</p> : <>
      <form onSubmit={assign} className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border border-[#E5E1D8] bg-white p-4">
        <label className="min-w-0 max-w-full">Hotel<select className="block max-w-full border rounded p-2" required value={hotelId} onChange={e => setHotelId(e.target.value)}>
          <option value="">Select a hotel</option>{hotels.map(h => <option key={h._id} value={h._id}>{h.name}</option>)}
        </select></label>
        <label className="min-w-0 max-w-full">New administrator<select className="block max-w-full border rounded p-2" required value={managerId} onChange={e => setManagerId(e.target.value)}>
          <option value="">Select an administrator</option>{users.filter(u => u.role === "hotel_admin").map(u => <option key={u._id} value={u._id}>{u.name} ({u.email})</option>)}
        </select></label>
        <button disabled={busy || !hotelId || !managerId} className="bg-[#171717] text-white rounded-lg px-4 py-2 disabled:opacity-50">Assign hotel</button>
        {selected && <p>Current administrator · {users.find(u => u._id === selected.admin)?.name || "Unavailable"}</p>}
      </form>
      <label>Search users<input type="search" className="block w-full max-w-md rounded-lg border bg-white p-2 my-2"
        placeholder="Name or email" value={search} onChange={e => setSearch(e.target.value)} /></label>
      {!visible.length && <p>No matching users.</p>}
      {visible.map(user => <article key={user._id} className="my-3 flex flex-wrap items-center gap-4 rounded-xl border border-[#E5E1D8] bg-white p-4">
        <div className="w-full sm:flex-1 min-w-0 break-words"><strong>{user.name}</strong><p>{user.email}</p></div>
        <select aria-label={`Role for ${user.name}`} value={user.role} disabled={busy || user._id === currentId}
          onChange={e => changeUser(user, e.target.value)} className="rounded border p-2">
          <option value="user">Customer</option><option value="hotel_admin">Hotel administrator</option><option value="super_admin">Super administrator</option>
        </select>
        <button className="text-red-700" disabled={busy || user._id === currentId} onClick={() => changeUser(user, null)}>Remove user</button>
      </article>)}
    </>}
  </main>;
}
