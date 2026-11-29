type FieldSource =
  | { type: "text" }
  | { type: "email" }
  | { type: "password" }
  | { type: "tel" }
  | { type: "number" }
  | { type: "date"; data: { minAge?: number } }
  | { type: "array"; data: { label: string; value: string }[] }
  | { type: "file"; data: { accept: string; fileType: string[] } }
  | { type: "boolean"; data: { label: string; value: boolean }[] };

interface FormFieldSchema {
  type: string;
  "x-label": string;
  "x-order": number;
  /**
   * Optional group key that labels which form section this field belongs to.
   * Forms that want grouped sections (e.g. create event) read it to split a
   * long flat list of fields into labelled sections; forms without groups
   * ignore it and render flat.
   */
  "x-group"?: string;
  "x-source": FieldSource;
  "x-description"?: string;
  minLength?: number;
  pattern?: string;
  errorMessage?: Record<string, string>;
  "x-required_if"?: {
    field: string;
    value: string | boolean;
    operator?: "eq" | "neq";
  };
}

interface FormSchemaGroup {
  type: "object";
  required: string[];
  properties: Record<string, FormFieldSchema>;
}

export type { FormFieldSchema, FormSchemaGroup, FieldSource };

export const LoginFormSchema: FormSchemaGroup = {
  type: "object",
  required: ["email", "password"],
  properties: {
    email: {
      type: "string",
      "x-label": "Email Address",
      "x-order": 0,
      "x-source": { type: "email" },
      "x-description": "your@email.com",
      errorMessage: {
        type: "Enter a valid email address",
      },
    },
    password: {
      type: "string",
      "x-label": "Password",
      "x-order": 1,
      "x-source": { type: "password" },
      "x-description": "Enter your password",
      minLength: 1,
      errorMessage: {
        minLength: "Enter your password",
      },
    },
  },
};

export const RegisterFormSchema: FormSchemaGroup = {
  type: "object",
  required: ["organizationName", "firstName", "lastName", "email", "password"],
  properties: {
    organizationName: {
      type: "string",
      "x-label": "Organization Name",
      "x-order": 0,
      "x-source": { type: "text" },
      "x-description": "Enter your organization name",
      minLength: 2,
      errorMessage: {
        minLength: "Organization name must be at least 2 characters",
      },
    },
    firstName: {
      type: "string",
      "x-label": "First Name",
      "x-order": 1,
      "x-source": { type: "text" },
      "x-description": "Enter first name",
      minLength: 1,
      errorMessage: {
        minLength: "Enter your first name",
      },
    },
    lastName: {
      type: "string",
      "x-label": "Last Name",
      "x-order": 2,
      "x-source": { type: "text" },
      "x-description": "Enter last name",
      minLength: 1,
      errorMessage: {
        minLength: "Enter your last name",
      },
    },
    email: {
      type: "string",
      "x-label": "Email Address",
      "x-order": 3,
      "x-source": { type: "email" },
      "x-description": "your@email.com",
      errorMessage: {
        type: "Enter a valid email address",
      },
    },
    password: {
      type: "string",
      "x-label": "Password",
      "x-order": 4,
      "x-source": { type: "password" },
      "x-description": "Minimum 8 characters",
      minLength: 8,
      errorMessage: {
        minLength: "Password must be at least 8 characters",
      },
    },
  },
};

/** Field metadata for the "forgot password" form (rendered through FormField). */
export const ForgotPasswordFormSchema: FormSchemaGroup = {
  type: "object",
  required: ["email"],
  properties: {
    email: {
      type: "string",
      "x-label": "Email Address",
      "x-order": 0,
      "x-source": { type: "email" },
      "x-description": "your@email.com",
      errorMessage: {
        type: "Enter a valid email address",
      },
    },
  },
};

/** Field metadata for the "choose a new password" form (rendered through FormField). */
export const ResetPasswordFormSchema: FormSchemaGroup = {
  type: "object",
  required: ["newPassword", "confirmPassword"],
  properties: {
    newPassword: {
      type: "string",
      "x-label": "New Password",
      "x-order": 0,
      "x-source": { type: "password" },
      "x-description": "Minimum 8 characters",
      minLength: 8,
      errorMessage: {
        minLength: "Password must be at least 8 characters",
      },
    },
    confirmPassword: {
      type: "string",
      "x-label": "Confirm New Password",
      "x-order": 1,
      "x-source": { type: "password" },
      "x-description": "Re-enter your new password",
      minLength: 1,
      errorMessage: {
        minLength: "Confirm your new password",
      },
    },
  },
};
