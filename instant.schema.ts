import { i } from "@instantdb/react";

const _schema = i.schema({
  entities: {
    // Built-in auth users. `email` ships by default; `nickname` is custom.
    $users: i.entity({
      email: i.string().unique().indexed(),
      nickname: i.string().optional(),
    }),
    // Built-in storage files.
    $files: i.entity({
      path: i.string().unique().indexed(),
      url: i.string().optional(),
    }),
    memes: i.entity({
      caption: i.string().optional(),
      createdAt: i.date().indexed(),
      width: i.number(),
      height: i.number(),
      // Composited meme image stored inline as a JPEG data URL.
      imageData: i.string().optional(),
    }),
    textLayers: i.entity({
      text: i.string(),
      x: i.number(),
      y: i.number(),
      width: i.number(),
      fontSize: i.number(),
      color: i.string(),
      fontFamily: i.string().optional(),
      order: i.number(),
    }),
    votes: i.entity({
      createdAt: i.date(),
      // `${userId}:${memeId}` — unique so a user can only vote once per meme.
      key: i.string().unique().indexed(),
    }),
  },
  links: {
    memeImage: {
      forward: { on: "memes", has: "one", label: "image" },
      reverse: { on: "$files", has: "one", label: "meme" },
    },
    memeAuthor: {
      forward: { on: "memes", has: "one", label: "author" },
      reverse: { on: "$users", has: "many", label: "memes" },
    },
    memeLayers: {
      forward: { on: "textLayers", has: "one", label: "meme" },
      reverse: { on: "memes", has: "many", label: "textLayers" },
    },
    voteMeme: {
      forward: { on: "votes", has: "one", label: "meme" },
      reverse: { on: "memes", has: "many", label: "votes" },
    },
    voteUser: {
      forward: { on: "votes", has: "one", label: "voter" },
      reverse: { on: "$users", has: "many", label: "votes" },
    },
  },
  rooms: {},
});

type _AppSchema = typeof _schema;
interface AppSchema extends _AppSchema {}
const schema: AppSchema = _schema;

export type { AppSchema };
export default schema;
