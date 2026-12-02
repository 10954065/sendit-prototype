import { resetDatabase } from "./test-db";

export default async function setup(): Promise<void> {
  await resetDatabase("lowkie_integration");
}
