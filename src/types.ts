// What the API sends back.

export type User = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
};

export type Session = {
  accessToken: string;
  expiresIn: number; // seconds
  user: User;
};

// An error that belongs on a specific input, e.g. { password: "Too weak." }
export type FieldErrors = {
  [field: string]: string;
};

// Every error response looks like this.
export type ErrorBody = {
  code: string;
  requestId?: string;
  fieldErrors?: FieldErrors;
};
