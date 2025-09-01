// src/lib/sanity.ts
import { createClient } from "@sanity/client";

export const sanityClient = createClient({
  projectId: "b1kkamxd",
  dataset: "production",
  apiVersion: "2023-08-31",
  useCdn: false,
  token: "skftsAhfweU4QzKKtuSjPI3XYeWokDzjQNB5dqRXBvH3sLPBIMiUegoJ6l2VeNwRLxrmkgjki2l45qFqziflgp8oNNXbmXk4BJlIcJLjqzMeGfCwfIIB0QsnsZEokbruHonstYEf2JbSLSLlKykHYiMd4kVrEbR9xfebeRLivbyV4pdLojJ4"
});
