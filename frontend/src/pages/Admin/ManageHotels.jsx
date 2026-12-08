import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import HotelForm from "@/components/hotel/HotelForm.jsx";
import { toast } from "sonner";
import {
  ArrowLeft,
  Building2,
  CircleCheck,
  CircleOff,
  Edit,
  EllipsisVertical,
} from "lucide-react";
import {
  managedHotels,
  addHotel,
  updateHotel,
  deleteHotel,
} from "@/services/hotelservice.js";
import StatCard from "@/components/analytics/Statcard.jsx";

function ManageHotels() {
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingHotel, setEditingHotel] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const navigate = useNavigate();
  const handleStatus = async (hotel) => {
    if (!window.confirm(`Change the status of ${hotel.name}? Existing reservations will be kept.`)) return;
    const newStatus = hotel.status === "Active" ? "inActive" : "Active";

    try {
      await updateHotel(hotel._id, {
        status: newStatus,
      });

      toast.success(
        newStatus === "Active"
          ? "Hotel activated successfully"
          : "Hotel deactivated successfully",
      );

      setOpenMenu(null);
      await fetchHotels();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };
  const handleDelete = async (hotel) => {
    if (!window.confirm(`Delete ${hotel.name}? This action is permanent.`)) return;
    try {
      await deleteHotel(hotel._id);
      toast.success("Hotel deleted");
      setOpenMenu(null);
      await fetchHotels();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };
  const handleAdd = () => {
    setEditingHotel(null);
    setShowForm(true);
  };
  const handleSubmit = async (formData) => {
    if (submitting) return;

    setSubmitting(true);

    try {
      if (editingHotel) {
        await updateHotel(editingHotel._id, formData);
        toast.success("Hotel updated successfully");
      } else {
        await addHotel(formData);
        toast.success("Hotel added successfully");
      }

      handleClose();
      await fetchHotels();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setSubmitting(false);
    }
  };
  const handleEdit = (hotel) => {
    setEditingHotel(hotel);
    setShowForm(true);
  };
  const handleClose = () => {
    setShowForm(false);
    setEditingHotel(null);
  };
  const fetchHotels = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await managedHotels();
      setHotels(data);
    } catch (error) {
      setError(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchHotels();
  }, []);
  const totalHotels = hotels.length;
  const activeHotels = hotels.filter(
    (hotel) => hotel.status === "Active",
  ).length;
  const inactiveHotels = hotels.filter(
    (hotel) => hotel.status === "inActive",
  ).length;
  return (
    <div className="min-h-screen bg-[#F7F5F0] m-4">
      <motion.button
        initial={{ opacity: 0, x: -15 }}
        animate={{ opacity: 1, x: 0 }}
        whileHover={{ x: -4 }}
        onClick={() => navigate("/dashboard")}
        className="flex items-center gap-2 text-[#6B6B6B] hover:text-[#C89B5A] font-ui text-sm cursor-pointer mb-5 transition-colors"
      >
        <ArrowLeft size={18} />
        Back to Dashboard
      </motion.button>
      <div className="flex flex-row">
        <div className="font-display mx-3 text-3xl font-bold">
          Manage Hotels
        </div>
        <div className="ml-auto">
          <button
            onClick={handleAdd}
            className="bg-[#C89B5A] text-white px-4 py-2 rounded-lg cursor-pointer hover:bg-[#B48748]"
          >
            + Add Hotel
          </button>
        </div>
      </div>
      <div className="text-[#6B6B6B] mx-3 mb-3">
        Manage and monitor your hotel properties.
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Hotels"
          value={totalHotels}
          icon={Building2}
          delay={0}
        />

        <StatCard
          title="Active Hotels"
          value={activeHotels}
          icon={CircleCheck}
          delay={0.1}
        />

        <StatCard
          title="Inactive Hotels"
          value={inactiveHotels}
          icon={CircleOff}
          delay={0.2}
        />
      </div>
      <div className="font-display font-bold text-2xl mt-2">Your Hotels</div>
      {loading && <p role="status">Loading hotels…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && !hotels.length && <p>No managed hotels yet.</p>}
      {hotels.map((hotel) => (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ y: -2 }}
          className="bg-white border border-[#E5E1D8] my-3 p-4 rounded-xl flex items-center gap-3"
          key={hotel._id}
        >
          <Building2 color="#C89B5A" size={22} />

          <div className="flex flex-col flex-1">
            <div className="font-ui font-semibold text-[#171717]">
              {hotel.name}
            </div>

            <div
              className={`text-sm mt-1 ${
                hotel.status === "Active" ? "text-[#4F8469]" : "text-[#C77670]"
              }`}
            >
              {hotel.status === "Active" ? "Active" : "Inactive"}
            </div>
          </div>

          <div className="flex items-center gap-3 text-[#6B6B6B]">
            <Edit
              size={18}
              onClick={() => handleEdit(hotel)}
              className="cursor-pointer hover:text-[#C89B5A] transition-colors"
            />

            <div className="relative">
              <EllipsisVertical
                size={18}
                onClick={() =>
                  setOpenMenu(openMenu === hotel._id ? null : hotel._id)
                }
                className="cursor-pointer hover:text-[#C89B5A]"
              />

              {openMenu === hotel._id && (
                <div className="absolute right-0 top-7 z-20 bg-white border border-[#E5E1D8] rounded-lg shadow-lg w-48 p-2">
                  <button
                    onClick={() => handleStatus(hotel)}
                    className={`flex items-center gap-2 w-full p-2 rounded-md hover:bg-[#F7F5F0] cursor-pointer ${
                      hotel.status === "Active"
                        ? "text-red-500"
                        : "text-green-600"
                    }`}
                  >
                    {hotel.status === "Active" ? (
                      <CircleOff size={16} />
                    ) : (
                      <CircleCheck size={16} />
                    )}

                    {hotel.status === "Active"
                      ? "Deactivate Hotel"
                      : "Activate Hotel"}
                  </button>
                  <button onClick={() => handleDelete(hotel)} className="w-full rounded-md p-2 text-left text-red-600 hover:bg-[#F7F5F0]">Delete Hotel</button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      ))}
      {showForm && (
        <HotelForm
          key={editingHotel?._id || "new"}
          hotel={editingHotel}
          onClose={handleClose}
          onSubmit={handleSubmit}
          submitting={submitting}
        />
      )}
    </div>
  );
}

export default ManageHotels;
