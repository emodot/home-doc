// Validation for the care-request form. Each check returns a user-facing
// message for the first invalid field, or null when everything is valid.
// The email rule matches Paystack's own check, so anything that passes here
// will also be accepted by the payment popup.

const EMAIL =
  /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,})$/;
// 080..., 80..., or +234 80...
const PHONE = /^(0\d{10}|[1-9]\d{9}|\+?234\d{10})$/;
const NAME = /^[a-zA-Z][a-zA-Z' -]*[a-zA-Z]$/;
const LETTERS_AND_SPACES = /^[a-zA-Z][a-zA-Z\s]*$/;

const clean = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v));

const rules = {
  firstName: (v) => (NAME.test(v) ? null : "first name"),
  lastName: (v) => (NAME.test(v) ? null : "last name"),
  email: (v) => (EMAIL.test(v) ? null : "email address"),
  phoneNumber: (v) =>
    PHONE.test(v.replace(/[\s-]/g, "")) ? null : "phone number (e.g. 08012345678)",
  age: (v) => {
    if (!/^\d{1,3}$/.test(v)) return "age (whole number)";
    const n = Number(v);
    return n >= 1 && n <= 120 ? null : "age (whole number)";
  },
  gender: (v) => (v ? null : "gender"),
  relationship: (v) =>
    LETTERS_AND_SPACES.test(v) ? null : "relationship (letters only)",
  address: (v) => (v.length >= 3 ? null : "address"),
  state: (v) => (v ? null : "state"),
  lga: (v) => (v ? null : "LGA"),
};

function firstInvalid(data, fields, prefix) {
  for (const field of fields) {
    const problem = rules[field](clean(data?.[field]));
    if (problem) return `Please enter a valid ${prefix}${problem}.`;
  }
  return null;
}

const PERSONAL_INFO = ["firstName", "lastName", "phoneNumber", "email"];
const PERSONAL_DETAILS = [
  "firstName",
  "lastName",
  "email",
  "phoneNumber",
  "age",
  "gender",
  "address",
  "state",
  "lga",
];
const BENEFICIARY = [
  "firstName",
  "lastName",
  "phoneNumber",
  "age",
  "gender",
  "relationship",
  "address",
  "state",
  "lga",
];

// "Request for myself" form.
export const validatePersonalDetails = (data) =>
  firstInvalid(data, PERSONAL_DETAILS, "");

// Requester's own details on the "elderly one" form.
export const validatePersonalInfo = (data) =>
  firstInvalid(data, PERSONAL_INFO, "");

// A single beneficiary.
export const validateBeneficiary = (data) =>
  firstInvalid(data, BENEFICIARY, "beneficiary ");

// The full saved request, checked again before payment.
export function validateRequest(request) {
  if (!request) return "Your request details are missing. Please start again.";
  if (request.requestFor === "For myself") {
    return validatePersonalDetails(request.personalDetails);
  }
  const personal = validatePersonalInfo(request.personalInfo);
  if (personal) return personal;
  const beneficiaries = request.beneficiaryInfo || [];
  if (beneficiaries.length === 0) return "Please add at least one beneficiary.";
  for (let i = 0; i < beneficiaries.length; i++) {
    const msg = validateBeneficiary(beneficiaries[i]);
    if (msg) {
      return beneficiaries.length > 1
        ? msg.replace("beneficiary ", `beneficiary ${i + 1} `)
        : msg;
    }
  }
  return null;
}
