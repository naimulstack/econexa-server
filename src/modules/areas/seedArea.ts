import { Area } from "./area.model.js";

const DEFAULT_AREAS = [
  {
    name: "Dhanmondi",
    city: "Dhaka",
    description: "Residential and commercial pickup area in Dhaka",
  },
  {
    name: "Gulshan",
    city: "Dhaka",
    description: "Gulshan, Banani and Baridhara pickup area",
  },
  {
    name: "Mirpur",
    city: "Dhaka",
    description: "Mirpur residential pickup area",
  },
  {
    name: "Uttara",
    city: "Dhaka",
    description: "Uttara residential pickup area",
  },
  {
    name: "Mohammadpur",
    city: "Dhaka",
    description: "Mohammadpur residential pickup area",
  },
  {
    name: "Agrabad",
    city: "Chattogram",
    description: "Agrabad commercial and residential area",
  },
  {
    name: "Khulshi",
    city: "Chattogram",
    description: "Khulshi residential pickup area",
  },
  {
    name: "Nasirabad",
    city: "Chattogram",
    description: "Nasirabad residential pickup area",
  },
  {
    name: "Zindabazar",
    city: "Sylhet",
    description: "Zindabazar commercial and residential area",
  },
  {
    name: "Sonadanga",
    city: "Khulna",
    description: "Sonadanga residential pickup area",
  },
  {
    name: "Boalia",
    city: "Rajshahi",
    description: "Boalia residential pickup area",
  },
  {
    name: "Kotwali",
    city: "Cumilla",
    description: "Kotwali residential pickup area",
  },
];

export const seedAreas = async (): Promise<void> => {
  const existingCount = await Area.estimatedDocumentCount();

  if (existingCount > 0) {
    return;
  }

  await Area.insertMany(DEFAULT_AREAS);
  console.log("Default service areas seeded");
};
