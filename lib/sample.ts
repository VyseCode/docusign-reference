export const SAMPLE_AGREEMENT = `MASTER SERVICES AGREEMENT

This Master Services Agreement (the "Agreement") is entered into between the parties identified below.

1. SERVICES. The Provider shall deliver the services described in the applicable statement of work and shall use reasonable care and skill in doing so.

2. FEES. The Client shall pay the fees set out in the statement of work within thirty (30) days of receipt of a valid invoice.

3. CONFIDENTIALITY. Each party shall keep confidential all non-public information received from the other party and shall use it only for the purposes of this Agreement.

4. TERM. This Agreement begins on the Effective Date and continues until terminated in writing by either party with thirty (30) days notice.

5. LIABILITY. Neither party shall be liable for indirect or consequential losses. Each party's aggregate liability is limited to the fees paid in the twelve months preceding the claim.

6. GOVERNING LAW. This Agreement is governed by the laws of the jurisdiction stated in the statement of work.

By signing below, each party confirms that they have read and agree to be bound by this Agreement.
`;

export const SAMPLE_TEMPLATE_FIELDS = [
  {
    key: "provider_signature",
    type: "signature",
    label: "Provider signature",
    page: 1,
    x: 8,
    y: 78,
    width: 32,
    height: 10,
    required: true,
  },
  {
    key: "provider_name",
    type: "text",
    label: "Provider name",
    page: 1,
    x: 8,
    y: 70,
    width: 30,
    height: 7,
    required: true,
  },
  {
    key: "provider_date",
    type: "date",
    label: "Date",
    page: 1,
    x: 42,
    y: 70,
    width: 18,
    height: 7,
    required: true,
  },
  {
    key: "client_signature",
    type: "signature",
    label: "Client signature",
    page: 1,
    x: 55,
    y: 78,
    width: 32,
    height: 10,
    required: true,
  },
  {
    key: "client_initials",
    type: "initials",
    label: "Client initials",
    page: 1,
    x: 88,
    y: 88,
    width: 8,
    height: 7,
    required: false,
  },
] as const;
