import { urlFor } from "./test-db";

process.env.DATABASE_URL = urlFor("lowkie_integration");
process.env.BETTER_AUTH_SECRET = "integration-secret-integration-secret-0123";
process.env.HASH_SECRET = "integration-hash-secret";
process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3747";
delete process.env.GROQ_API_KEY;
