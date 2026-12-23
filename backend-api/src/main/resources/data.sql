INSERT INTO stores (id, owner_id, name, category, capacity_per_slot, auto_block_on_confirm, created_at)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '예약톡 데모 스튜디오',
  '뷰티/스튜디오',
  1,
  true,
  NOW()
)
ON CONFLICT (id) DO NOTHING;
