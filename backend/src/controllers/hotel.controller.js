import {
  AddHotel,
  AssignHotel,
  GetHotels,
  GetHotelById,
  PatchHotelById,
  DeleteHotel,
  GetManagedHotel,
} from "../services/hotel.service.js";

export async function assignHotel(req, res) {
  res.json(await AssignHotel(req.user.userId, req.params.id, req.body.admin));
}
export const addHotel = async (req, res) => {
  const data = await AddHotel(req.user.userId, req.body);

  res.status(201).json(data);
};

export const getHotels = async (req, res) => {
  const data = await GetHotels();

  res.status(200).json(data);
};

export const getHotelbyId = async (req, res) => {
  const data = await GetHotelById(req.params.id);
  if (!data) return res.status(404).json({ message: "Hotel not found" });

  res.status(200).json(data);
};

export const patchHotelById = async (req, res) => {
  const data = await PatchHotelById(
    req.user.userId,
    req.user.role,
    req.params.id,
    req.body,
  );

  res.status(200).json(data);
};

export const deleteHotel = async (req, res) => {
  const data = await DeleteHotel(
    req.user.userId,
    req.user.role,
    req.params.id,
  );

  res.status(200).json(data);
};
export const getManagedHotel = async (req, res) => {
  const data = await GetManagedHotel(req.user.userId, req.user.role);

  res.status(200).json(data);
};
