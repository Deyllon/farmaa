export type AddressUpsertInput = {
  label?: string | null;
  street: string;
  number?: string | null;
  complement?: string | null;
  district?: string | null;
  city: string;
  state: string;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export type AddressOwnerInput = {
  userId?: string;
  pharmacyId?: string;
};

export type AddressUpdateInput = AddressUpsertInput;

export type AddressView = {
  id: string;
  label: string | null;
  street: string;
  number: string | null;
  complement: string | null;
  city: string;
  state: string;
  hasCoordinates: boolean;
  latitude: number | null;
  longitude: number | null;
};
