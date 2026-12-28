import type { schema } from "./db/client";

export type User = typeof schema.users.$inferSelect;
export type PartnerRow = typeof schema.partners.$inferSelect;
export type PartnerMember = typeof schema.partnerMembers.$inferSelect;

export type AppEnv = {
  Variables: {
    user: User;
    /** Set by requirePartner on /partner routes. */
    partner: PartnerRow;
    member: PartnerMember;
  };
};
