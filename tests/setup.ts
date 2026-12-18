process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  "postgresql://tourify@localhost:5433/tourify_test?host=/home/nasim/.local/share/tourify-pg/run";
process.env.DIRECT_URL = process.env.DATABASE_URL;
process.env.JWT_SECRET = "test_jwt_secret_key_min_32_characters_long";
process.env.REFRESH_TOKEN_SECRET = "test_refresh_secret_key_min_32_chars_long";
process.env.RESET_PASS_SECRET = "test_reset_secret_key_min_32_chars_long";
process.env.CLIENT_URL = "http://localhost:3000";
process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_mock_secret";
