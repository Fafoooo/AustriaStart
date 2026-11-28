// DEMO DATA — fictional people. Emails use the reserved ".invalid" TLD so they
// can never belong to a real person or receive mail.
export const DEMO_ACCOUNTS = {
  student: { email: "sofia.demo@demo.austriastart.invalid", name: "Sofia (demo student)" },
  ukraine: { email: "olena.demo@demo.austriastart.invalid", name: "Olena (demo student)" },
  admin: { email: "admin@demo.austriastart.invalid", name: "Demo administrator" },
} as const;
