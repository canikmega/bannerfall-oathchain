# bannerfall-oathchain

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/canikmega/bannerfall-oathchain/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/canikmega/bannerfall-oathchain/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

**Bannerfall — The Oathchain**: a complete, original turn-based tactics game for make.fun's `best-turn-based-tactics-game-20261213-1600` bounty, built on [make.fun](https://make.fun).

**Signature mechanic — THE OATHCHAIN.** Allied units standing side by side link into a glowing chain: +1 damage per link (max +3), damage taken is split across the whole chain, and a chain of three or more holds a member at 1 HP instead of letting them fall. Rivers break the chain, so where you stand is the whole game.

- **3 missions**: rout at the Broken Ford, seize the Banner in the ruined fort, defeat the Ash Warlord
- **6 classes**, each with a named ability: Oathblade, Lancer (Charge), Longbow (High Ground), Embermage (Emberburst splash), Mender (heal), Warden (Bulwark)
- **6 enemy kinds** with visible intent — dashed lines telegraph who each enemy will strike
- **7 terrains**: forest cover, hills that extend range, rivers that break chains, forts that heal, walls, the Banner
- Damage forecast before you commit (hit %, crit, counter, chain bonus), undo a move, threat overlay, XP and level-ups, synthesized horns and steel — no audio files
- Mouse + keyboard (Tab cycles units, E ends turn, T toggles danger, Esc cancels/undoes)

Play it: `node serve.ts`, then open http://localhost:8080. Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

All art is drawn in code and all sounds are synthesized; no external assets, no network.
