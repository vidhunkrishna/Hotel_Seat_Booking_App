import { useState } from "react";
import { X } from "lucide-react";

function HotelForm({ hotel, onClose, onSubmit, submitting }) {
  const [formData, setFormData] = useState({
    name: hotel?.name || "",
    imageurl: hotel?.imageurl || "",
    description: hotel?.description || "",
    address: {
      street: hotel?.address?.street || "",
      city: hotel?.address?.city || "",
      state: hotel?.address?.state || "",
      pincode: hotel?.address?.pincode || "",
    },
    contact: hotel?.contact || "",
    openingTime: hotel?.openingTime || "",
    closingTime: hotel?.closingTime || "",
    status: hotel?.status || "Active",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleAddressChange = (e) => {
    setFormData({
      ...formData,
      address: {
        ...formData.address,
        [e.target.name]: e.target.value,
      },
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!submitting) onSubmit(formData);
  };

  const inputStyle =
    "w-full p-2 mb-3 rounded-sm border border-[#E5E1D8] outline-none focus:ring-1 focus:ring-[#C89B5A]";

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white p-6 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center">
          <div className="font-display text-2xl font-bold">
            {hotel ? "Edit Hotel" : "Add New Hotel"}
          </div>

          <X
            className="ml-auto cursor-pointer"
            onClick={() => !submitting && onClose()}
          />
        </div>

        <div className="text-[#6B6B6B] text-sm mb-3">
          Enter your hotel details
        </div>

        <hr className="border-[#E5E1D8]" />

        <form onSubmit={handleSubmit} className="mt-4 font-display">
          <label>Hotel Name</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={inputStyle}
            placeholder="Enter Hotel Name"
            required
          />

          <label>Image URL</label>
          <input
            type="url"
            name="imageurl"
            value={formData.imageurl}
            onChange={handleChange}
            className={inputStyle}
            placeholder="Image Url"
          />

          <label>Description</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            className={inputStyle}
            placeholder="Hotel Description"
          />

          <div className="font-bold text-lg mb-2">Address</div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            {["street", "city", "state", "pincode"].map((field) => (
              <div key={field}>
                <label className="capitalize">{field}</label>
                <input
                  type="text"
                  name={field}
                  value={formData.address[field]}
                  onChange={handleAddressChange}
                  className={inputStyle}
                  pattern={field === "pincode" ? "[0-9]{6}" : undefined}
                  required
                />
              </div>
            ))}

            <div>
              <label>Contact Number</label>
              <input
                type="tel"
                name="contact"
                value={formData.contact}
                onChange={handleChange}
                className={inputStyle}
                pattern="[0-9]{10}"
                required
              />
            </div>

            <div>
              <label>Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className={inputStyle}
              >
                <option value="Active">Active</option>
                <option value="inActive">Inactive</option>
              </select>
            </div>

            <div>
              <label>Opening Time</label>
              <input
                type="time"
                name="openingTime"
                value={formData.openingTime}
                onChange={handleChange}
                className={inputStyle}
                required
              />
            </div>

            <div>
              <label>Closing Time</label>
              <input
                type="time"
                name="closingTime"
                value={formData.closingTime}
                onChange={handleChange}
                className={inputStyle}
                required
              />
            </div>
          </div>

          <hr className="border-[#E5E1D8] mb-3" />

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="border rounded-md px-4 py-2 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="bg-[#C89B5A] text-white rounded-md px-4 py-2 cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : hotel
                  ? "Save Changes"
                  : "Create Hotel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default HotelForm;
