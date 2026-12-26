# vampyr

A blood test for your GitHub. Enter a username, and a vampire drinks a year of your work, makes a face, and writes a lab report with a diagnosis. The normal ranges are made up.

**[ananjaemin.github.io/vampyr](https://ananjaemin.github.io/vampyr/)**

Written in [Blood](https://github.com/anomalyco/blood). Reading GitHub's answers, the counts, the diagnosis, the pages, the picture to share and even the favicon are Blood code, compiled to WebAssembly and run in the visitor's browser. JavaScript only fetches and moves things around the page.

There is no server. The browser asks GitHub's public search itself, without signing in, so every visitor has their own limit of 10 searches a minute. GitHub lets no other site read the contribution graph, so that comes from [github-contributions-api](https://github.com/grubersjoe/github-contributions-api), a public service. When it is away, the test works from public commits alone.

| Folder | What it does |
|---|---|
| `core` | What to ask GitHub, counts, diagnosis, pages, what the vampire says |
| `card` | The 1200×630 pictures that links show and people post, with the vampire and the person's photo, and the icons |
| `wasm` | The functions a browser can call |
| `cli` | Draws the icons |
| `web` | The page's script and styles, and the build |

## Run it

Needs Blood 0.0.23 and Node 24, and on macOS `brew install llvm lld`.

```sh
blood pkg fetch
./build.sh
node web/serve.mjs
```

`blood test` runs the tests. `./build.sh --test-people` also tests the people on the front page again, which needs `gh auth login` or a `GITHUB_TOKEN` without any permissions.

If linking fails on macOS with "unknown architecture", your command line tools are older than their SDK. Point `SDKROOT` at the one in Xcode.

## Put it online

Push to `main`, and in the repository's settings set the source of Pages to "GitHub Actions". `.github/workflows/pages.yml` does the rest, and repeats it every day.

## What it counts

Streaks, gaps, days off, weekends and the busiest day come from the contribution graph. It has private work in it if the person shows that on their profile: a vampire can't enter uninvited. The graph also counts issues, pull requests and reviews, so reports say "contributions".

Times, messages, merges and languages come from public commits on default branches over the past year, at the committer's local time. It looks in the person's own repositories, those of their public organizations, and those that merged their pull requests. When there are more than 800, only the newest 800 count, and the report says so. The people on the front page are tested during the build with a token, which reaches further back.

A shared link looks like `/is/vampire/?u=name`. There is a page for each diagnosis, because a site without a server can't make a preview for everybody. The picture with the photo and the numbers goes along with the post: a phone passes it to the app, and a computer copies it to be pasted.

Results stay in the visitor's browser for a day. Pictures of people come from GitHub.

The picture uses letter shapes from [Arimo](https://github.com/googlefonts/Arimo) (SIL Open Font License, `card/ARIMO-LICENSE.txt`).

## License

[MIT](LICENSE)
