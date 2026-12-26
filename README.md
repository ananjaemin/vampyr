<div align="center">

<a href="https://ananjaemin.github.io/vampyr/"><img src="docs/next.gif" width="380" alt="A vampire looks over a white disc that says @you, ducks, and pounces. You're next."></a>

# vampyr

**A vampire drinks your GitHub and tells you what's wrong with you.**

[**Get bitten**](https://ananjaemin.github.io/vampyr/) · [Diagnoses](#diagnoses) · [How it works](#how-it-works) · [Run it](#run-it) · [한국어](https://ananjaemin.github.io/vampyr/ko/)

</div>

Enter a username. The vampire drinks a year of commits, makes a face, and writes a lab report: a diagnosis, the numbers behind it, and a prescription. It takes about ten seconds, and nobody signs in.

The site is written in [Blood](https://github.com/anomalyco/blood). So is [the video](#the-video).

<a href="https://ananjaemin.github.io/vampyr/report/?u=ananjaemin"><img src="docs/report.png" alt="A report. The label of a blood tube says: Vampire, 37 commits after midnight. Below it are a picture to share and the results."></a>

## Diagnoses

There are twelve. Whichever rule is furthest over its line wins, and a line has to be crossed, not just reached. The lines are made up, and so are the normal ranges.

<table>
<tr>
<td width="33%"><img src="https://ananjaemin.github.io/vampyr/is/vampire.png" alt="Vampire"><br>20% of commits between midnight and 6 am</td>
<td width="33%"><img src="https://ananjaemin.github.io/vampyr/is/cyborg.png" alt="Cyborg"><br>A racing pulse of 60 or more on an average working day</td>
<td width="33%"><img src="https://ananjaemin.github.io/vampyr/is/open-wound.png" alt="Open wound"><br>A third of commits fix something</td>
</tr>
<tr>
<td><img src="https://ananjaemin.github.io/vampyr/is/racing-pulse.png" alt="Racing pulse"><br>36 on an average working day, or 500 on one day</td>
<td><img src="https://ananjaemin.github.io/vampyr/is/wont-clot.png" alt="Won't clot"><br>80 days in a row</td>
<td><img src="https://ananjaemin.github.io/vampyr/is/moonlighter.png" alt="Moonlighter"><br>31% on weekends</td>
</tr>
<tr>
<td><img src="https://ananjaemin.github.io/vampyr/is/universal-recipient.png" alt="Universal recipient"><br>40% of commits are merges</td>
<td><img src="https://ananjaemin.github.io/vampyr/is/speechless.png" alt="Speechless"><br>20% of messages are one word</td>
<td><img src="https://ananjaemin.github.io/vampyr/is/echo-syndrome.png" alt="Echo syndrome"><br>8% of commits have the same message, ten at least</td>
</tr>
<tr>
<td><img src="https://ananjaemin.github.io/vampyr/is/undead.png" alt="Undead"><br>Nothing for 70 days, and then back</td>
<td><img src="https://ananjaemin.github.io/vampyr/is/anemic.png" alt="Anemic"><br>Fewer than 25 contributions in a year</td>
<td><img src="https://ananjaemin.github.io/vampyr/is/healthy.png" alt="Healthy"><br>None of the above. We checked twice</td>
</tr>
</table>

## How it works

There is no server. A visitor's browser asks for everything, and Blood compiled to WebAssembly does the rest.

```mermaid
flowchart LR
    you(["@you"]) --> js["Browser<br>fetches and animates"]
    js <-->|answers in, pages out| blood["vampyr.wasm<br>written in Blood"]
    js <-->|commits, languages| gh["GitHub's public search"]
    js <-->|contribution graph| days["github-contributions-api"]
    blood --> out["The report, and<br>the picture to post"]
```

Blood decides what to ask GitHub, reads the answers, counts, diagnoses, writes the HTML and draws the picture, down to decoding the profile photo and encoding the PNG. JavaScript only fetches and moves things around the page.

**What it counts**

- **By day:** streaks, gaps, days off, weekends and the busiest day come from the contribution graph. Private work is in there only if the profile shows it: a vampire can't enter uninvited. The graph also counts issues, pull requests and reviews, so reports say "contributions".
- **By commit:** hours, messages, merges and languages come from public commits on default branches over the past year, at the committer's local time. It looks in the person's own repositories, those of their public organizations, and those that merged their pull requests.

**What it can't do**

- GitHub allows each visitor 10 searches a minute. After that the vampire waits.
- Above 800 commits, hours and messages come from the newest 800. The people on the front page are tested during the build with a token. That reaches all of the year, but only in the 14 repositories they commit to most, so some of their counts are too low.
- When [github-contributions-api](https://github.com/grubersjoe/github-contributions-api) is away, everything comes from public commits, and the lines for days are lower. GitHub lets no other site read the graph itself.
- A shared link shows the diagnosis but not the person, since without a server there is one page for each diagnosis. The picture with the photo and the numbers goes along with the post instead.

The username goes to GitHub and to github-contributions-api. Results stay in the visitor's browser, and the first visit after a day throws them away.

## Run it

Needs [Blood](https://github.com/anomalyco/blood) 0.0.23 on the `PATH` (it installs to `~/.blood/bin`), Node 24, and LLVM: `brew install llvm lld` on macOS, `apt install clang lld` on Linux.

```sh
blood pkg fetch
./build.sh
node web/serve.mjs   # http://localhost:8080/vampyr/
```

`blood test` runs the tests.

| Folder | What's in it |
|---|---|
| [`core`](core) | What to ask GitHub, the counts, the diagnoses, the pages, and the vampire |
| [`card`](card) | The pictures that links show and people post, and the icons |
| [`wasm`](wasm) | The functions a browser can call |
| [`cli`](cli) | Draws the icons |
| [`web`](web) | The page's script and styles, and the build |
| [`film`](film) | The video |

<details>
<summary><b>Linking fails on macOS with "unknown architecture"</b></summary><br>

Your command line tools are older than their SDK. Use the one in Xcode:

```sh
export SDKROOT="$(DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun --sdk macosx --show-sdk-path)"
```

</details>

<details>
<summary><b>Test the people on the front page again</b></summary><br>

`./build.sh --test-people` needs `gh auth login`, or a `GITHUB_TOKEN` without any permissions. The list is in [`web/patients.mjs`](web/patients.mjs).

</details>

<details>
<summary><b>Put your own online</b></summary><br>

Push to `main`, and in the repository's settings set the source of Pages to "GitHub Actions". [`pages.yml`](.github/workflows/pages.yml) does the rest, and repeats it every day.

</details>

## The video

[`film/youre_next.blood`](film/youre_next.blood) is a film for [Bloodshot](https://github.com/anomalyco/bloodshot): 20 seconds of picture and sound, all of it code. The GIF at the top is its ending.

<details>
<summary><b>Render it</b></summary><br>

Needs Bloodshot 0.1.1 next to this folder. Put a `name.jpg` for everybody in it into `photos`, and two screenshots of a report, `report.png` and `report-empty.png`, into `web/build/cels`.

```sh
blood build vampyr_film.main -o web/build/vampyr_film
web/build/vampyr_film photos web/build/cels
cp film/youre_next.blood ../bloodshot/src/examples/flagship/
cd ../bloodshot && ./scripts/bloodshot build youre_next
VAMPYR_CELS=../vampyr/web/build/cels ./target/youre_next -o youre_next.mp4 --no-verify
```

Bloodshot's verifier objects to a cape that leaves the frame and to type that slams, hence `--no-verify`. Its check for flashes passes.

</details>

## License

[MIT](LICENSE). The pictures use letter shapes from [Arimo](https://github.com/googlefonts/Arimo), under the [SIL Open Font License](card/ARIMO-LICENSE.txt). Photos come from GitHub and belong to the people in them.

This is a joke, not medical advice.
