import { useEffect, useState } from "react";
import { managedHotels } from "@/services/hotelservice.js";

export default function ManagedHotelSelect({ value, onChange }) {
  const [hotels, setHotels] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    managedHotels().then(list => {
      if (!active) return;
      setHotels(list);
      onChange(list[0]?._id || "");
    }).catch(err => { if (active) setError(err.response?.data?.message || err.message); });
    return () => { active = false; };
  }, [onChange]);

  if (error) return <p role="alert">{error}</p>;
  if (!hotels) return <p role="status">Loading hotels…</p>;
  if (!hotels.length) return <p>No hotels assigned.</p>;
  return <label className="block my-4">Managed hotel
    <select className="block w-full sm:max-w-sm border border-[#E5E1D8] rounded-lg p-2 bg-white"
      value={value} onChange={event => onChange(event.target.value)}>
      {hotels.map(hotel => <option key={hotel._id} value={hotel._id}>{hotel.name}</option>)}
    </select>
  </label>;
}
