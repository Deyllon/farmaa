export type AuthFormMode = "login" | "register";

export type RegisterFormState = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  accountType: "customer" | "pharmacy";
  pharmacyName: string;
  pharmacyCnpj: string;
  pharmacyWhatsappDdd: string;
  pharmacyWhatsappNumber: string;
};

export type RegisterAddressState = {
  label: string;
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  latitude: string;
  longitude: string;
};
