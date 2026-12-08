import { useState } from "react";

export default function TableForm({ table, onSubmit, onClose, busy }) {
  const [form, setForm] = useState({
    tableNumber: table?.tableNumber ?? "", capacity: table?.capacity ?? "",
    location: table?.location || "", price: table?.price ?? "", status: table?.status || "Active",
  });
  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }
  return <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4">
    <form role="dialog" aria-modal="true" aria-label="Table details" className="grid gap-3 bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-auto"
      onSubmit={event => { event.preventDefault(); onSubmit(form); }}>
      <h2 className="font-display text-2xl">{table ? "Edit table" : "Add table"}</h2>
      {Object.entries({ tableNumber: "Table number", capacity: "Seats", location: "Location", price: "Price (₹)" }).map(([key, label]) =>
        <label key={key}>{label}
          <input className="block border border-[#E5E1D8] rounded p-2 w-full" required name={key}
            type={key === "location" ? "text" : "number"} min={key === "price" ? 0 : 1}
            step={key === "price" ? "0.01" : "1"} value={form[key]} onChange={change} />
        </label>)}
      <label>Status <select name="status" value={form.status} onChange={change} className="border rounded p-2">
        <option>Active</option><option value="InActive">Inactive</option>
      </select></label>
      <div className="flex justify-end gap-4">
        <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button disabled={busy} className="rounded-lg px-4 py-2 bg-[#171717] text-white">{busy ? "Saving…" : "Save table"}</button>
      </div>
    </form>
  </div>;
}
