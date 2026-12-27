-- ============================================================
-- 002_seed.sql — Neutral placeholders (admin-editable)
-- ============================================================

INSERT OR IGNORE INTO charity_programs (id, name, description, is_active)
VALUES (1, 'General Assistance', 'General charitable assistance program. The administrator can edit or replace this program.', 1);

INSERT OR IGNORE INTO loan_products
  (id, name, description, min_amount, max_amount, interest_rate_note, repayment_terms, fees_note, eligibility_note, is_active)
VALUES
  (1, 'Standard Loan — Terms to be configured',
      'Placeholder loan product. The administrator must configure real terms, eligibility requirements, interest rates and fees before accepting applications.',
      NULL, NULL,
      'Interest rate: to be configured by the administrator.',
      'Repayment terms: to be configured by the administrator.',
      'Fees: to be configured by the administrator.',
      'Eligibility: to be configured by the administrator.',
      0);

INSERT OR IGNORE INTO contact_info (id, email, phone, address)
VALUES (1, 'tylerperrystudioff@gmail.com', '7788638262', '1 Tyler Perry Studio Way, Atlanta, GA 30310');