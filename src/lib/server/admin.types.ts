export type BootstrapAdminInput = {
  email: string;
  name?: string;
  phone?: string;
  password?: string;
};

export type BootstrapAdminResult =
  | {
      mode: "created";
      user: {
        id: string;
        role: string;
        createdAt: Date;
      };
    }
  | {
      mode: "promoted";
      user: {
        id: string;
        role: string;
        createdAt: Date;
      };
    };
