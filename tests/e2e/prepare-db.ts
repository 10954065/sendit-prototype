import { resetDatabase } from "../support/test-db";

resetDatabase("lowkie_e2e")
  .then(() => process.stdout.write("E2E database ready\n"))
  .catch((e: unknown) => {
    process.stderr.write(`${String(e)}\n`);
    process.exit(1);
  });
