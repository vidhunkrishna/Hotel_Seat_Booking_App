import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Armchair, CircleCheck, Users } from "lucide-react";
import { toast } from "sonner";
import StatCard from "@/components/analytics/Statcard.jsx";
import ManagedHotelSelect from "@/components/hotel/ManagedHotelSelect.jsx";
import TableForm from "@/components/hotel/TableForm.jsx";
import { managedTables, addTable, updateTable, deleteTable } from "@/services/hotelservice.js";

function TableList({ hotelId }) {
  const [tables, setTables] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    managedTables(hotelId).then(list => { if (active) setTables(list); })
      .catch(err => { if (active) setError(err.response?.data?.message || err.message); });
    return () => { active = false; };
  }, [hotelId]);

  async function save(table, fields) {
    if (busy) return;
    setBusy(true);
    try {
      const saved = table ? await updateTable(table._id, fields) : await addTable(hotelId, fields);
      setTables(list => [...list.filter(item => item._id !== saved._id), saved].sort((a,b) => a.tableNumber - b.tableNumber));
      setEditing(undefined);
      toast.success("Table saved");
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }
  async function remove(table) {
    if (!window.confirm(`Delete table ${table.tableNumber}?`)) return;
    setBusy(true);
    try {
      await deleteTable(table._id);
      setTables(list => list.filter(item => item._id !== table._id));
      toast.success("Table deleted");
    } catch (err) { toast.error(err.response?.data?.message || err.message); }
    finally { setBusy(false); }
  }
  if (error) return <p role="alert">{error}</p>;
  if (!tables) return <p>Loading tables…</p>;
  return <>
    <div className="grid sm:grid-cols-3 gap-4">
      <StatCard title="Total tables" value={tables.length} icon={Armchair} delay={0} />
      <StatCard title="Active tables" value={tables.filter(t => t.status === "Active").length} icon={CircleCheck} delay={0.1} />
      <StatCard title="Total seats" value={tables.reduce((sum,t) => sum + t.capacity, 0)} icon={Users} delay={0.2} />
    </div>
    <button className="my-4 rounded-lg bg-[#C89B5A] px-4 py-2 text-white" onClick={() => setEditing(null)}>+ Add Table</button>
    {!tables.length && <p>No tables at this hotel yet.</p>}
    {tables.map(table => <article key={table._id} className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E1D8] bg-white p-4">
      <div><h2 className="font-semibold">Table {table.tableNumber} · {table.location}</h2>
        <p>{table.capacity} seats · ₹{table.price} · {table.status === "Active" ? "Active" : "Inactive"}</p></div>
      <div className="flex flex-wrap gap-4">
        <button disabled={busy} onClick={() => setEditing(table)}>Edit</button>
        <button disabled={busy} onClick={() => {
          if (window.confirm(`Change the status of table ${table.tableNumber}? Existing bookings will be kept.`)) {
            save(table, { status: table.status === "Active" ? "InActive" : "Active" });
          }
        }}>{table.status === "Active" ? "Deactivate" : "Activate"}</button>
        <button className="text-red-700" disabled={busy} onClick={() => remove(table)}>Delete</button>
      </div>
    </article>)}
    {editing !== undefined && <TableForm table={editing} busy={busy} onClose={() => setEditing(undefined)} onSubmit={fields => save(editing, fields)} />}
  </>;
}

export default function ManageTables() {
  const [hotel, setHotel] = useState("");
  return <main className="min-h-screen bg-[#F7F5F0] p-5 font-ui">
    <Link to="/dashboard" className="text-[#6B6B6B]">← Back to Dashboard</Link>
    <h1 className="mt-4 font-display text-3xl font-bold">Manage Tables</h1>
    <ManagedHotelSelect value={hotel} onChange={setHotel} />
    {hotel && <TableList key={hotel} hotelId={hotel} />}
  </main>;
}
