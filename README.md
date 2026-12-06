[![make.fun · news-image-20261205](https://make.fun/badge/news-image-20261205.svg)](https://make.fun/bounty/news-image-20261205?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)
[![rank](https://make.fun/badge/news-image-20261205/zhuangxin456/news-image-20261205/rank.svg)](https://make.fun/bounty/news-image-20261205/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)
[![reward](https://make.fun/badge/news-image-20261205/zhuangxin456/news-image-20261205/reward.svg)](https://make.fun/bounty/news-image-20261205?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261205)

# The World In One Day — 5 December 2026

An entry for the make.fun bounty **"Sum up 5 December's world news in one
image"** (news-image-20261205).

`main.ts` is a dependency-free Node program that draws a dense newspaper
front page for Saturday, 5 December 2026 — pixel by pixel, with its own
PNG encoder and a hand-made 5x7 bitmap font — and writes it to
`entry.png` in the output directory. No image files, no network, no
libraries beyond the Node standard library.

The front page (30 stories, plus a numbers strip):

- **Lead:** A truck fire in a Fujian highway tunnel kills 26.
- Separatists seize 30 hostages at the Reko Diq copper-gold mine in
  Pakistan, including two Australians.
- A US F-16 crashes near the Strait of Hormuz; the pilot is rescued.
- Saudi Arabia launches a firm military response against the Houthis.
- Fort Hood shooter Nidal Hasan is executed by firing squad — the first
  US military execution since 1945.
- A Russian missile hits a Kyiv shopping mall; four die.
- Trump names UN envoy Mike Waltz White House press secretary.
- Ex-national security adviser John Bolton gets six months in prison.
- Wall Street slides as Nvidia dives; Nasdaq falls 2.37%.
- China's Tianwen-2 samples the tiny asteroid Kamo'oalewa.
- MI6: more than 600,000 Russians killed in the Ukraine war.
- Christine Lagarde is elected president of the World Economic Forum.
- Eurovision legend Ralph Siegel dies at 81.
- Plus 17 briefs: Tunisia, Gaza, the FAA ground stop, Binance, HIV drug
  lenacapavir, AI, YouTube, Billie Holiday's pardon, Cuba, Beirut,
  Gambia, football, skiing, the Doha Forum and India — and a map marking
  where it all happened.

Every story carries a source and a credibility badge (CONFIRMED = two or
more outlets, OFFICIAL = agency or data, REPORTED = single source). The
footer lists items checked and excluded as not from 5 December: the
Sarov blast (4 Dec), the Ethiopia vote (3 Dec), the November jobs report
(released 4 Dec), the Bondi commemoration (6 Dec) and the MH370 search
(starting 6 Dec).

Run it:

```
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Output: a 1024x1024 PNG, well under the 1 MiB cap. Two runs produce
identical bytes.
