import type { InstantRules } from "@instantdb/react";

const rules = {
  $files: {
    allow: {
      view: "true",
      create: "isLoggedIn",
      delete: "isLoggedIn",
    },
    bind: ["isLoggedIn", "auth.id != null"],
  },
  memes: {
    allow: {
      view: "true",
      create: "isLoggedIn",
      update: "isAuthor",
      delete: "isAuthor",
    },
    bind: [
      "isLoggedIn",
      "auth.id != null",
      "isAuthor",
      "auth.id in data.ref('author.id')",
    ],
  },
  textLayers: {
    allow: {
      view: "true",
      create: "isLoggedIn",
      update: "isAuthor",
      delete: "isAuthor",
    },
    bind: [
      "isLoggedIn",
      "auth.id != null",
      "isAuthor",
      "auth.id in data.ref('meme.author.id')",
    ],
  },
  votes: {
    allow: {
      view: "true",
      create: "isLoggedIn",
      update: "isVoter",
      delete: "isVoter",
    },
    bind: [
      "isLoggedIn",
      "auth.id != null",
      "isVoter",
      "auth.id in data.ref('voter.id')",
    ],
  },
} satisfies InstantRules;

export default rules;
