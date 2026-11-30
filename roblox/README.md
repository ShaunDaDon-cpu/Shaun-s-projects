# Winter Sleep in Roblox Studio

These two scripts rebuild "In my town" #4, *Winter Sleep*, as a playable cutscene: 36 shots, about 86 seconds, plus a 3-second black pre-roll and an end card.

| File | Where it goes in Studio | What it does |
|---|---|---|
| `WinterSleepServer.server.lua` | **ServerScriptService** → Script | Sets up lighting, builds every set from Parts, spawns the R6 cast and runs the blocking, poses, props and face changes for each shot |
| `WinterSleepCamera.client.lua` | **StarterPlayer → StarterPlayerScripts** → LocalScript | Runs the 3 s black pre-roll, every camera move, impact shake, captions with speaker tags, and the end card |

## Setup (5 minutes)
1. Create a new **Baseplate** place, then delete the Baseplate and SpawnLocation. The script builds its own ground.
2. **Lighting → Technology → Future.** The script also tries to set this, but Studio may only accept it from the Properties panel.
3. Paste the server script into a new Script in ServerScriptService.
4. Paste the camera script into a new LocalScript in StarterPlayer → StarterPlayerScripts.
5. Press **Play** (not Run). The server takes a few seconds to load catalog items. Then the screen stays black for 3 s and shot 1 begins.

Record with your screen recorder of choice. For vertical video, crop the window to 9:16. The framing was designed for portrait and keeps faces centered.

## How it stays in sync
The server publishes `ReplicatedStorage:GetAttribute("WS_Start")`, which is the server time when shot 1 begins (3 s after it publishes it). Both scripts compute `T = workspace:GetServerTimeNow() - WS_Start` every frame and look up the shot from the same `DUR` table. **If you change a shot's length, change `DUR` in both scripts.**

## Cast and catalog items
Every catalog ID is a **free item created by Roblox** (price 0, checked in the Roblox catalog on 30 Nov 2026).

| Character | Shirt | Pants | Accessories | Built-in costume parts |
|---|---|---|---|---|
| Narrator (mayor) | ROBLOX Jacket `607785314` | Black Jeans `382537569` | | spiky hair, red scarf, tie |
| Narrator (swim) | My Favorite Pizza Shirt `4047884939` | Jean Shorts `382537806` | Orange Shades `376527500` | spiky hair |
| June (fire chief) | Guitar Tee with Black Jacket `4047884046` | Black Jeans with Sneakers `382538503` | | fire coat with reflective stripes, helmet, pigtails |
| June (swim) | Pastel Starburst Top `398634295` | Jean Shorts with White Shoes `382537950` | Orange Shades `376527500` | pigtails |
| Zeke (police chief) | Blue and Black Motorcycle Shirt `144076358` | Black Jeans `382537569` | | police vest, cap with badge |
| Priya (surgeon) | Teal Shirt `382537702` | Dark Green Jeans `144076760` | | scrubs, surgical cap, mask |
| Teen | Denim Jacket with White Hoodie `398633584` | Ripped Skater Pants `398635338` | Down to Earth Hair `1772336109` | |
| Shopkeeper | I <3 Pizza Shirt `382537085` | Jean Shorts `382537806` | Red Roblox Cap `48474313` | |
| Mom (pajamas / resort / bank) | Purple and Teal Top `4047886060` / Pastel Starburst `398634295` / Grey Striped w/ Denim Jacket `144076436` | Beautiful You Jeans `398634487` / Jean Shorts w/ White Shoes `382537950` / Black Jeans w/ White Shoes `398633812` | Stylish Aviators `376526673` (resort) | long hair, sun hat |
| Dad (pajamas / resort / crossing guard) | Blue Plaid Shirt `398635081` / Pizza Shirt `4047884939` / Motorcycle Shirt `144076358` | Dark Green Jeans `144076760` / Jean Shorts `382537806` / Black Jeans `382537569` | Stylish Aviators `376526673` (resort) | safety vest, beanie, STOP sign |
| Grandma / Grandma (swim) | Purple and Teal Top `4047886060` / Teal Shirt `382537702` | Beautiful You Jeans `398634487` / Jean Shorts `382537806` | Jade Necklace `376527115` / Stylish Aviators `376526673` | grey bun, round glasses, crowbar |
| Chef, patient, customer, kids, pool crowd | Roblox Shirt (Simple Pattern) `3670737444`, Green Jersey `382538059`, and the shirts above | jeans/shorts above | Roblox Baseball Cap `607702162`, Roblox Visor `2646473721`, ROBLOX 'R' Baseball Cap `417457461` | chef hat, vests, hair |

**Why some costume pieces are built from parts:** Roblox's free catalog has no free official police, fire or surgeon hats, uniforms, or matching hair. So these pieces are welded Parts in the same blocky style. To swap in your own items, change the `CAT` table or a character's `CAST` entry; any accessory ID can go in `hat`, `faceAcc` or `neck`.

**Faces:** each character gets a GUI face with 14 expressions: neutral, happy, grin, shocked, smug, angry, sad, sleep, determined, squint, worried, joy, deadpan and fierce. It also has blinking and a talking mouth. Expressions change on cue inside each shot, for example Grandma goes from `sleep` to `fierce` at 0.3 s and the parents go from `sleep` to `neutral` + blinks to `shocked`. No face catalog IDs are needed.

## Impacts with camera shake
Gavel slam 15.15 s · button 43.75 s · elevator DING 44.6 s · Grandma's eye snap 64.3 s · crowbar pry 69.95 s · parents bolt upright 76.8 s · doors thunk shut 83.65 s. There's also continuous rumble under the alarm clock, the sparks and the blizzard. Edit `IMPACTS` / `RUMBLES` in the camera script.

## Notes
- Sound isn't included. Upload the film's score (`winter-sleep/build/score.wav`, or export it from `winter-sleep/winter-sleep.mp4`) as an audio asset. Then add a `Sound` whose `TimePosition` follows `T`, or play it when `T` crosses 0.
- `Players.CharacterAutoLoads` is turned off, so no avatar appears in the scene. Captions can be hidden with `CAPTIONS = false`.
- These scripts were syntax-checked but not run inside Studio from here. Treat the first Play as a test pass and nudge any pose or camera number that looks off.
